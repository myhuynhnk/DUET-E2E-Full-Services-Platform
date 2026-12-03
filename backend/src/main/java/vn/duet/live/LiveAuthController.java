package vn.duet.live;

import org.springframework.beans.factory.annotation.Value;
import org.springframework.http.HttpStatus;
import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.*;

@RestController
@RequestMapping("/api/live/internal")
class LiveAuthController {
    record Hook(String user, String password, String token, String action, String path, String protocol) {}
    private final LiveSessionService sessions;
    private final String secret;
    LiveAuthController(LiveSessionService sessions, @Value("${app.live.auth-hook-secret:}") String secret) { this.sessions = sessions; this.secret = secret; }

    @PostMapping("/auth") ResponseEntity<Void> auth(@RequestHeader(value="X-Duet-Live-Internal-Secret", required=false) String supplied, @RequestBody Hook hook) {
        if (secret.isBlank() || supplied == null || !secret.equals(supplied) || !sessions.authorize(hook.token(), hook.path(), hook.action(), hook.protocol())) return ResponseEntity.status(HttpStatus.FORBIDDEN).build();
        return ResponseEntity.noContent().build();
    }
}
