package vn.duet.live;

import java.util.UUID;
import java.net.URI;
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
    private String upstreamLocation(String value) {
        var base = URI.create(upstream);
        var parsed = URI.create(value.startsWith("/") ? upstream + value : value);
        if (!base.getScheme().equalsIgnoreCase(parsed.getScheme()) || !base.getHost().equalsIgnoreCase(parsed.getHost()) || base.getPort() != parsed.getPort() || parsed.getQuery() != null || parsed.getFragment() != null || !parsed.getPath().contains("/whip/")) throw new ResponseStatusException(HttpStatus.BAD_GATEWAY, "WHIP Location khong hop le.");
        return parsed.toString();
    }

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
        try { client.delete().uri(upstreamLocation(location)).retrieve().toBodilessEntity(); return true; } catch (Exception error) { return false; }
    }

    @Override public boolean patch(UUID sessionId, String location, String fragment) {
        requireEnabled();
        try { client.patch().uri(upstreamLocation(location)).contentType(MediaType.parseMediaType("application/trickle-ice-sdpfrag")).body(fragment).retrieve().toBodilessEntity(); return true; } catch (Exception error) { return false; }
    }
}
