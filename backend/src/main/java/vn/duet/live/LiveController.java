package vn.duet.live;

import jakarta.servlet.http.HttpServletRequest;
import java.util.UUID;
import org.springframework.http.MediaType;
import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.*;
import vn.duet.identity.AccountSession;

@RestController
@RequestMapping("/api/live")
class LiveController {
    private final LiveSessionService sessions;
    LiveController(LiveSessionService sessions) { this.sessions = sessions; }

    @PostMapping("/sessions") ResponseEntity<LiveSessionService.View> create(@RequestHeader("Idempotency-Key") UUID requestId, HttpServletRequest request) { return ResponseEntity.status(201).header("Cache-Control", "no-store").body(sessions.create(AccountSession.require(request), requestId)); }
    @GetMapping("/sessions/{id}") LiveSessionService.View view(@PathVariable UUID id, HttpServletRequest request) { AccountSession.require(request); return sessions.view(id); }
    @GetMapping("/sessions/by-request/{requestId}") LiveSessionService.View byRequest(@PathVariable UUID requestId, HttpServletRequest request) { return sessions.byRequest(AccountSession.require(request), requestId); }

    @PostMapping(value="/sessions/{id}/whip", consumes="application/sdp", produces="application/sdp")
    ResponseEntity<String> whip(@PathVariable UUID id, @RequestBody String offer, HttpServletRequest request) {
        var owner = AccountSession.require(request);
        var negotiated = sessions.publish(id, owner, offer);
        var handle = sessions.registerLocation(id, owner, negotiated.location());
        return ResponseEntity.status(201).header("Location", "/api/live/sessions/" + id + "/whip/" + handle).contentType(MediaType.parseMediaType("application/sdp")).body(negotiated.sdp());
    }

    @PatchMapping(value="/sessions/{id}/whip/{handle}", consumes="application/trickle-ice-sdpfrag")
    ResponseEntity<Void> patch(@PathVariable UUID id, @PathVariable String handle, @RequestBody String fragment, HttpServletRequest request) {
        var owner = AccountSession.require(request); sessions.validateHandle(id, owner, handle); sessions.patch(id, owner, fragment); return ResponseEntity.noContent().build();
    }

    @DeleteMapping("/sessions/{id}/whip/{handle}")
    ResponseEntity<Void> delete(@PathVariable UUID id, @PathVariable String handle, HttpServletRequest request) {
        var owner = AccountSession.require(request); sessions.validateHandle(id, owner, handle); sessions.delete(id, owner); return ResponseEntity.noContent().build();
    }

    @PostMapping("/sessions/{id}/end") LiveSessionService.View end(@PathVariable UUID id, HttpServletRequest request) { return sessions.end(id, AccountSession.require(request)); }
    @PostMapping("/sessions/{id}/heartbeat") ResponseEntity<Void> heartbeat(@PathVariable UUID id, HttpServletRequest request) { sessions.heartbeat(id, AccountSession.require(request)); return ResponseEntity.noContent().build(); }
}
