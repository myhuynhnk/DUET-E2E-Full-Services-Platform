package vn.duet.identity;

import jakarta.servlet.http.HttpServletRequest;
import java.net.URI;
import java.nio.charset.StandardCharsets;
import java.security.MessageDigest;
import java.security.NoSuchAlgorithmException;
import java.security.SecureRandom;
import java.time.Instant;
import java.util.Base64;
import org.springframework.http.HttpStatus;
import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.*;
import org.springframework.web.server.ResponseStatusException;

@RestController
@RequestMapping("/api/auth/zalo")
class ZaloController {
    private static final String PENDING = "zaloAuthorization";
    private static final String ALPHABET = "ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789";
    private static final SecureRandom RANDOM = new SecureRandom();
    record Authorization(String state, String verifier, Instant expiresAt) {}

    private final ZaloClient zalo;
    private final IdentityService identities;

    ZaloController(ZaloClient zalo, IdentityService identities) {
        this.zalo = zalo;
        this.identities = identities;
    }

    @ExceptionHandler(ResponseStatusException.class)
    ResponseEntity<Void> authenticationError(ResponseStatusException exception) {
        return ResponseEntity.status(HttpStatus.FOUND).location(URI.create("/?auth_error=zalo")).build();
    }

    @GetMapping("/start")
    ResponseEntity<Void> start(HttpServletRequest request) throws NoSuchAlgorithmException {
        requireEnabled();
        var verifier = randomString();
        var challenge = Base64.getUrlEncoder().withoutPadding().encodeToString(
            MessageDigest.getInstance("SHA-256").digest(verifier.getBytes(StandardCharsets.US_ASCII)));
        var state = randomString();
        request.getSession().setAttribute(PENDING, new Authorization(state, verifier, Instant.now().plusSeconds(600)));
        return ResponseEntity.status(HttpStatus.FOUND).location(zalo.authorize(state, challenge)).build();
    }

    @GetMapping("/callback")
    ResponseEntity<Void> callback(@RequestParam(required=false) String code,
                                  @RequestParam(required=false) String state, HttpServletRequest request) {
        requireEnabled();
        var session = request.getSession(false);
        if (session == null || !(session.getAttribute(PENDING) instanceof Authorization pending)
                || !pending.state().equals(state) || Instant.now().isAfter(pending.expiresAt())
                || code == null || code.isBlank()) {
            throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "Phiên xác thực Zalo không hợp lệ.");
        }
        session.removeAttribute(PENDING);
        var profile = zalo.profile(code, pending.verifier());
        var account = identities.social("zalo", profile.id(), profile.name());
        request.changeSessionId();
        session.setAttribute(AccountSession.KEY, account.id());
        return ResponseEntity.status(HttpStatus.FOUND).location(URI.create("/")).build();
    }

    private void requireEnabled() {
        if (!zalo.enabled()) throw new ResponseStatusException(HttpStatus.NOT_FOUND);
    }

    private String randomString() {
        var result = new StringBuilder(43);
        for (int i = 0; i < 43; i++) result.append(ALPHABET.charAt(RANDOM.nextInt(ALPHABET.length())));
        return result.toString();
    }
}
