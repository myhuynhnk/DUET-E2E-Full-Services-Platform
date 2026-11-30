package vn.duet.identity;

import com.fasterxml.jackson.databind.JsonNode;
import java.net.URI;
import java.net.http.HttpClient;
import java.time.Duration;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.http.HttpStatus;
import org.springframework.http.MediaType;
import org.springframework.http.client.JdkClientHttpRequestFactory;
import org.springframework.stereotype.Component;
import org.springframework.util.LinkedMultiValueMap;
import org.springframework.web.client.RestClient;
import org.springframework.web.client.RestClientException;
import org.springframework.web.server.ResponseStatusException;
import org.springframework.web.util.UriComponentsBuilder;

@Component
class ZaloClient {
    record Profile(String id, String name) {}

    private final String appId;
    private final String secret;
    private final String callback;
    private final RestClient client;

    ZaloClient(@Value("${ZALO_APP_ID:}") String appId,
               @Value("${ZALO_APP_SECRET:}") String secret,
               @Value("${ZALO_CALLBACK:}") String callback) {
        this.appId = appId;
        this.secret = secret;
        this.callback = callback;
        var factory = new JdkClientHttpRequestFactory(HttpClient.newBuilder()
            .connectTimeout(Duration.ofSeconds(5)).build());
        factory.setReadTimeout(Duration.ofSeconds(10));
        this.client = RestClient.builder().requestFactory(factory).build();
    }

    boolean enabled() {
        return !appId.isBlank() && !secret.isBlank() && !callback.isBlank();
    }

    URI authorize(String state, String challenge) {
        return UriComponentsBuilder.fromUriString("https://oauth.zaloapp.com/v4/permission")
            .queryParam("app_id", "{appId}").queryParam("redirect_uri", "{callback}")
            .queryParam("state", "{state}").queryParam("code_challenge", "{challenge}")
            .encode().buildAndExpand(appId, callback, state, challenge).toUri();
    }

    Profile profile(String code, String verifier) {
        var form = new LinkedMultiValueMap<String,String>();
        form.add("app_id", appId);
        form.add("code", code);
        form.add("code_verifier", verifier);
        form.add("grant_type", "authorization_code");
        try {
            var payload = client.post().uri("https://oauth.zaloapp.com/v4/access_token")
                .header("secret_key", secret).contentType(MediaType.APPLICATION_FORM_URLENCODED)
                .body(form).retrieve().body(JsonNode.class);
            var token = requiredField(payload, "access_token");
            var profile = client.get().uri("https://graph.zalo.me/v2.0/me?fields=id,name")
                .header("access_token", token).retrieve().body(JsonNode.class);
            return new Profile(requiredField(profile, "id"), profile.path("name").asText(""));
        } catch (RestClientException exception) {
            throw unavailable();
        }
    }

    private String requiredField(JsonNode payload, String field) {
        if (payload == null || payload.path(field).asText("").isBlank()) {
            throw unavailable();
        }
        return payload.path(field).asText();
    }

    private ResponseStatusException unavailable() {
        return new ResponseStatusException(HttpStatus.BAD_GATEWAY, "Không lấy được thông tin đăng nhập từ Zalo.");
    }
}
