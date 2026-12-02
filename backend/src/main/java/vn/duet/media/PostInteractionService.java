package vn.duet.media;

import java.time.OffsetDateTime;
import java.util.List;
import java.util.Map;
import java.util.UUID;
import java.nio.charset.StandardCharsets;
import java.security.MessageDigest;
import org.springframework.http.HttpStatus;
import org.springframework.jdbc.core.simple.JdbcClient;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.web.server.ResponseStatusException;

@Service
class PostInteractionService {
    record State(long likeCount, long commentCount, boolean likedByMe, boolean bookmarkedByMe) {}
    record Comment(UUID id, String author, String body, OffsetDateTime createdAt) {}
    record CommentPage(List<Comment> items, OffsetDateTime nextAfter, UUID nextAfterId) {}
    record CommentResult(Comment comment, boolean created) {}
    private final JdbcClient db;

    PostInteractionService(JdbcClient db) { this.db = db; }

    private void ensurePost(UUID postId) {
        if (db.sql("SELECT id FROM posts WHERE id=?").param(postId).query(UUID.class).optional().isEmpty())
            throw new ResponseStatusException(HttpStatus.NOT_FOUND, "Video không tồn tại.");
    }

    State state(UUID postId, UUID account) {
        ensurePost(postId);
        return db.sql("""
            SELECT (SELECT count(*) FROM post_likes WHERE post_id=?) like_count,
                   (SELECT count(*) FROM post_comments WHERE post_id=?) comment_count,
                   EXISTS(SELECT 1 FROM post_likes WHERE post_id=? AND account_id=?) liked,
                   EXISTS(SELECT 1 FROM post_bookmarks WHERE post_id=? AND account_id=?) bookmarked
            """).params(postId, postId, postId, account, postId, account)
            .query((rs, n) -> new State(rs.getLong("like_count"), rs.getLong("comment_count"), rs.getBoolean("liked"), rs.getBoolean("bookmarked"))).single();
    }

    @Transactional
    State like(UUID postId, UUID account, boolean enabled) {
        ensurePost(postId);
        if (enabled) db.sql("INSERT INTO post_likes(account_id,post_id) VALUES (?,?) ON CONFLICT DO NOTHING").params(account, postId).update();
        else db.sql("DELETE FROM post_likes WHERE account_id=? AND post_id=?").params(account, postId).update();
        return state(postId, account);
    }

    @Transactional
    State bookmark(UUID postId, UUID account, boolean enabled) {
        ensurePost(postId);
        if (enabled) db.sql("INSERT INTO post_bookmarks(account_id,post_id) VALUES (?,?) ON CONFLICT DO NOTHING").params(account, postId).update();
        else db.sql("DELETE FROM post_bookmarks WHERE account_id=? AND post_id=?").params(account, postId).update();
        return state(postId, account);
    }

    CommentPage comments(UUID postId, OffsetDateTime after, UUID afterId, int requestedLimit) {
        ensurePost(postId);
        if ((after == null) != (afterId == null)) throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "Cursor comments phai co ca after va afterId.");
        int limit = Math.max(1, Math.min(50, requestedLimit));
        var sql = """
            SELECT c.id, a.display_name author, c.body, c.created_at
            FROM post_comments c JOIN accounts a ON a.id=c.author_id
            WHERE c.post_id=?
            """ + (after == null ? "" : " AND (c.created_at,c.id) > (?,?)") + " ORDER BY c.created_at ASC, c.id ASC LIMIT " + limit;
        var query = db.sql(sql).param(postId);
        if (after != null) query.params(after, afterId);
        var items = query.query(Comment.class).list();
        if (items.size() < limit) return new CommentPage(items, null, null);
        var last = items.get(items.size() - 1);
        return new CommentPage(items, last.createdAt(), last.id());
    }

    @Transactional
    CommentResult comment(UUID postId, UUID account, String raw, UUID key) {
        ensurePost(postId);
        var body = normalize(raw);
        var version = "v1";
        var fingerprint = fingerprint(version, body);
        var id = UUID.randomUUID();
        var inserted = db.sql("""
            INSERT INTO post_comments(id,post_id,author_id,body,idempotency_key,idempotency_version,body_fingerprint) VALUES (?,?,?,?,?,?,?)
            ON CONFLICT (author_id,post_id,idempotency_key) DO NOTHING RETURNING id
            """).params(id, postId, account, body, key, version, fingerprint).query(UUID.class).optional();
        if (inserted.isEmpty()) {
            var existing = db.sql("SELECT c.id,a.display_name author,c.body,c.created_at,c.idempotency_version,c.body_fingerprint FROM post_comments c JOIN accounts a ON a.id=c.author_id WHERE c.author_id=? AND c.post_id=? AND c.idempotency_key=?")
                .params(account, postId, key).query((rs, n) -> Map.entry(new Comment(rs.getObject("id", UUID.class), rs.getString("author"), rs.getString("body"), rs.getObject("created_at", OffsetDateTime.class)), Map.entry(rs.getString("idempotency_version"), rs.getString("body_fingerprint")))).single();
            if (!version.equals(existing.getValue().getKey()) || !fingerprint.equals(existing.getValue().getValue())) throw new ResponseStatusException(HttpStatus.CONFLICT, "Idempotency key đã dùng cho nội dung khác.");
            return new CommentResult(existing.getKey(), false);
        }
        return new CommentResult(db.sql("SELECT c.id,a.display_name author,c.body,c.created_at FROM post_comments c JOIN accounts a ON a.id=c.author_id WHERE c.id=?")
            .param(id).query(Comment.class).single(), true);
    }

    private String normalize(String raw) {
        var body = (raw == null ? "" : raw).replace("\r\n", "\n").replace('\r', '\n');
        for (int i = 0; i < body.length(); i++) {
            char current = body.charAt(i);
            if (Character.isHighSurrogate(current)) {
                if (i + 1 >= body.length() || !Character.isLowSurrogate(body.charAt(++i))) throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "Bình luận chứa surrogate không hợp lệ.");
            } else if (Character.isLowSurrogate(current)) {
                throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "Bình luận chứa surrogate không hợp lệ.");
            }
        }
        body.codePoints().forEach(cp -> { if ((cp < 0x20 && cp != 0x09 && cp != 0x0A) || (cp >= 0x7f && cp <= 0x9f)) throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "Bình luận chứa ký tự điều khiển không được phép."); });
        int start = 0, end = body.length();
        while (start < end && isTrimChar(body.charAt(start))) start++;
        while (end > start && isTrimChar(body.charAt(end - 1))) end--;
        body = body.substring(start, end);
        int count = body.codePointCount(0, body.length());
        if (body.isEmpty() || count > 500) throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "Bình luận dài 1–500 code point.");
        return body;
    }

    private boolean isTrimChar(char c) { return c == 0x20 || c == 0x09 || c == 0x0A; }

    private String fingerprint(String version, String body) {
        try { return java.util.HexFormat.of().formatHex(MessageDigest.getInstance("SHA-256").digest((version + "\0" + body).getBytes(StandardCharsets.UTF_8))); }
        catch (Exception e) { throw new IllegalStateException(e); }
    }
}
