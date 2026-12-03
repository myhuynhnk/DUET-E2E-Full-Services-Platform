package vn.duet.live;

import java.nio.charset.StandardCharsets;
import java.security.MessageDigest;
import java.security.SecureRandom;
import java.time.OffsetDateTime;
import java.util.Base64;
import java.util.HexFormat;
import java.util.Map;
import java.util.UUID;
import java.util.concurrent.ConcurrentHashMap;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.http.HttpStatus;
import org.springframework.jdbc.core.simple.JdbcClient;
import org.springframework.scheduling.annotation.Scheduled;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.web.server.ResponseStatusException;

@Service
class LiveSessionService {
    record View(UUID sessionId, String state, String whipEndpoint, String playbackPath) {}
    private static final class Runtime {
        final UUID owner; final String mediaPath; final String credential; volatile String location; volatile String handle;
        Runtime(UUID owner, String mediaPath, String credential) { this.owner = owner; this.mediaPath = mediaPath; this.credential = credential; }
    }
    private record Row(UUID owner, String mediaPath, String state, OffsetDateTime expiresAt) {}
    private final JdbcClient db;
    private final LiveGateway gateway;
    private final SecureRandom random = new SecureRandom();
    private final Map<UUID, Runtime> runtime = new ConcurrentHashMap<>();
    private final long ttlSeconds;

    LiveSessionService(JdbcClient db, LiveGateway gateway, @Value("${app.live.session-ttl-seconds:300}") long ttlSeconds) {
        this.db = db; this.gateway = gateway; this.ttlSeconds = Math.max(30, ttlSeconds);
    }

    @Transactional
    View create(UUID owner, UUID requestId) {
        var existing = db.sql("SELECT id FROM live_sessions WHERE owner_id=? AND request_id=?").params(owner, requestId).query(UUID.class).optional();
        if (existing.isPresent()) return view(existing.get());
        var id = UUID.randomUUID();
        var mediaPath = "duet-" + token(12);
        var credential = token(32);
        db.sql("INSERT INTO live_sessions(id,owner_id,request_id,media_path,credential_hash,state,expires_at) VALUES (?,?,?,?,?,?,?)")
            .params(id, owner, requestId, mediaPath, hash(credential), "CREATED", OffsetDateTime.now().plusSeconds(ttlSeconds)).update();
        runtime.put(id, new Runtime(owner, mediaPath, credential));
        return view(id);
    }

    View view(UUID id) {
        var row = row(id);
        return new View(id, row.state, "/api/live/sessions/" + id + "/whip", "LIVE".equals(row.state) ? "/live/" + row.mediaPath + "/index.m3u8" : null);
    }

    @Transactional
    LiveGateway.Negotiated publish(UUID id, UUID owner, String offer) {
        var row = ownerRow(id, owner);
        if (!(row.state.equals("CREATED") || row.state.equals("CONNECTING"))) throw new ResponseStatusException(HttpStatus.CONFLICT, "LIVE session khong san sang publish.");
        var current = runtime.get(id);
        if (current == null) throw new ResponseStatusException(HttpStatus.SERVICE_UNAVAILABLE, "LIVE credential runtime khong con.");
        db.sql("UPDATE live_sessions SET state='CONNECTING',updated_at=now() WHERE id=?").param(id).update();
        try {
            var negotiated = gateway.publish(id, current.mediaPath, current.credential, offer);
            current.location = negotiated.location();
            return negotiated;
        } catch (RuntimeException error) {
            db.sql("UPDATE live_sessions SET state='FAILED',updated_at=now() WHERE id=?").param(id).update();
            throw error;
        }
    }

    String registerLocation(UUID id, UUID owner, String location) { ownerRow(id, owner); var current = runtime.get(id); if (current == null) throw new ResponseStatusException(HttpStatus.CONFLICT, "WHIP runtime khong con."); current.location = location; current.handle = token(12); return current.handle; }
    void validateHandle(UUID id, UUID owner, String handle) { ownerRow(id, owner); var current = runtime.get(id); if (current == null || current.handle == null || !current.handle.equals(handle)) throw new ResponseStatusException(HttpStatus.NOT_FOUND, "WHIP session khong ton tai."); }

    @Transactional
    View end(UUID id, UUID owner) {
        var row = ownerRow(id, owner);
        if (row.state.equals("ENDED")) return view(id);
        db.sql("UPDATE live_sessions SET state='ENDING',updated_at=now() WHERE id=? AND state NOT IN ('ENDED','EXPIRED')").param(id).update();
        var current = runtime.get(id);
        if (current != null && current.location != null && gateway.delete(id, current.location)) markEnded(id);
        return view(id);
    }

    void patch(UUID id, UUID owner, String fragment) { ownerRow(id, owner); var current = runtime.get(id); if (current == null || current.location == null || !gateway.patch(id, current.location, fragment)) throw new ResponseStatusException(HttpStatus.BAD_GATEWAY, "ICE PATCH chua thanh cong."); }
    void delete(UUID id, UUID owner) { ownerRow(id, owner); var current = runtime.get(id); if (current != null && current.location != null && gateway.delete(id, current.location)) markEnded(id); }
    boolean authorize(String token, String path, String action, String protocol) {
        if (!"publish".equals(action) || !"webrtc".equals(protocol) || token == null || token.isBlank()) return false;
        return runtime.values().stream().anyMatch(current -> current.mediaPath.equals(path) && sameSecret(token, current.credential) && active(current));
    }

    private void markEnded(UUID id) { db.sql("UPDATE live_sessions SET state='ENDED',updated_at=now() WHERE id=?").param(id).update(); runtime.remove(id); }
    private boolean active(Runtime current) { var row = db.sql("SELECT state,expires_at FROM live_sessions WHERE owner_id=? AND media_path=?").params(current.owner,current.mediaPath).query((rs,n) -> new Object[]{rs.getString("state"),rs.getObject("expires_at",OffsetDateTime.class)}).optional().orElse(null); return row != null && (row[0].equals("CREATED") || row[0].equals("CONNECTING") || row[0].equals("LIVE")) && ((OffsetDateTime)row[1]).isAfter(OffsetDateTime.now()); }

    @Scheduled(fixedDelayString = "${app.live.expiry-scan-ms:30000}")
    void expireDue() { db.sql("SELECT id FROM live_sessions WHERE expires_at<=now() AND state IN ('CREATED','CONNECTING','LIVE','ENDING')").query(UUID.class).list().forEach(id -> { var current=runtime.get(id); if (current != null && current.location != null && gateway.delete(id,current.location)) markEnded(id); else db.sql("UPDATE live_sessions SET state='ENDING',updated_at=now() WHERE id=?").param(id).update(); }); }

    private Row row(UUID id) { return db.sql("SELECT owner_id,media_path,state,expires_at FROM live_sessions WHERE id=?").param(id).query((rs,n) -> new Row(rs.getObject("owner_id",UUID.class),rs.getString("media_path"),rs.getString("state"),rs.getObject("expires_at",OffsetDateTime.class))).optional().orElseThrow(() -> new ResponseStatusException(HttpStatus.NOT_FOUND, "LIVE session khong ton tai.")); }
    private Row ownerRow(UUID id, UUID owner) { var row=row(id); if (!row.owner.equals(owner)) throw new ResponseStatusException(HttpStatus.FORBIDDEN, "Khong co quyen voi LIVE session."); return row; }
    private String token(int bytes) { var data=new byte[bytes]; random.nextBytes(data); return Base64.getUrlEncoder().withoutPadding().encodeToString(data); }
    private String hash(String value) { try { return HexFormat.of().formatHex(MessageDigest.getInstance("SHA-256").digest(value.getBytes(StandardCharsets.UTF_8))); } catch (Exception error) { throw new IllegalStateException(error); } }
    private boolean sameSecret(String left, String right) { try { return MessageDigest.isEqual(MessageDigest.getInstance("SHA-256").digest(left.getBytes(StandardCharsets.UTF_8)), MessageDigest.getInstance("SHA-256").digest(right.getBytes(StandardCharsets.UTF_8))); } catch (Exception error) { throw new IllegalStateException(error); } }
}
