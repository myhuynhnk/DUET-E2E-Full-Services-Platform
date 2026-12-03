package vn.duet.live;

import java.util.UUID;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.http.HttpHeaders;
import org.springframework.http.HttpStatus;
import org.springframework.http.MediaType;
import org.springframework.stereotype.Component;
import org.springframework.web.client.RestClient;
import org.springframework.web.server.ResponseStatusException;

@Component
class MediaMtxGateway implements LiveGateway {
    private final boolean enabled;
    private final String upstream;
    private final String authMode;
    private final RestClient client = RestClient.builder().build();

    MediaMtxGateway(@Value("${app.live.gateway-enabled:false}") boolean enabled,
                    @Value("${app.live.upstream:http://stream:8889}") String upstream,
                    @Value("${app.live.upstream-auth-mode:none}") String authMode) {
        this.enabled = enabled;
        this.upstream = upstream.replaceAll("/$", "");
        this.authMode = authMode;
    }

    private void requireEnabled() {
        if (!enabled || !"bearer".equalsIgnoreCase(authMode)) throw new ResponseStatusException(HttpStatus.SERVICE_UNAVAILABLE, "LIVE gateway chua duoc phe duyet/cau hinh.");
    }

    private void auth(HttpHeaders headers, String credential) { headers.setBearerAuth(credential); }

    @Override public Negotiated publish(UUID sessionId, String mediaPath, String credential, String offer) {
        requireEnabled();
        var response = client.post().uri(upstream + "/" + mediaPath + "/whip")
            .contentType(MediaType.parseMediaType("application/sdp"))
            .headers(headers -> auth(headers, credential)).body(offer).retrieve().toEntity(String.class);
        var location = response.getHeaders().getFirst("Location");
        if (location == null || response.getBody() == null) throw new ResponseStatusException(HttpStatus.BAD_GATEWAY, "WHIP upstream response thieu SDP/Location.");
        return new Negotiated(response.getBody(), location);
    }

    @Override public boolean delete(UUID sessionId, String location) {
        requireEnabled();
        try { client.delete().uri(location.startsWith("http") ? location : upstream + location).retrieve().toBodilessEntity(); return true; } catch (Exception error) { return false; }
    }

    @Override public boolean patch(UUID sessionId, String location, String fragment) {
        requireEnabled();
        try { client.patch().uri(location.startsWith("http") ? location : upstream + location).contentType(MediaType.parseMediaType("application/trickle-ice-sdpfrag")).body(fragment).retrieve().toBodilessEntity(); return true; } catch (Exception error) { return false; }
    }
}
