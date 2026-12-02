package vn.duet.media;

import jakarta.servlet.http.HttpServletRequest;
import jakarta.validation.Valid;
import java.util.List;
import java.util.UUID;
import java.time.OffsetDateTime;
import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.*;
import vn.duet.identity.AccountSession;

@RestController
@RequestMapping("/api/posts/{postId}")
class PostInteractionController {
    record CommentBody(String body) {}
    private final PostInteractionService service;
    PostInteractionController(PostInteractionService service) { this.service = service; }
    private UUID account(HttpServletRequest request) { return AccountSession.require(request); }
    private UUID expectedAccount(HttpServletRequest request) {
        var principal = account(request);
        var raw = request.getHeader("X-Duet-Expected-Account-Id");
        if (raw == null || raw.isBlank()) throw new org.springframework.web.server.ResponseStatusException(org.springframework.http.HttpStatus.BAD_REQUEST, "Thiếu X-Duet-Expected-Account-Id.");
        final UUID expected;
        try { expected = UUID.fromString(raw); } catch (IllegalArgumentException e) { throw new org.springframework.web.server.ResponseStatusException(org.springframework.http.HttpStatus.BAD_REQUEST, "Expected account không hợp lệ."); }
        if (!principal.equals(expected)) throw new org.springframework.web.server.ResponseStatusException(org.springframework.http.HttpStatus.CONFLICT, "Session không khớp account yêu cầu.");
        return principal;
    }
    private UUID idempotencyKey(HttpServletRequest request) {
        var raw = request.getHeader("Idempotency-Key");
        if (raw == null || raw.isBlank()) throw new org.springframework.web.server.ResponseStatusException(org.springframework.http.HttpStatus.BAD_REQUEST, "Thiếu Idempotency-Key.");
        try { return UUID.fromString(raw); } catch (IllegalArgumentException e) { throw new org.springframework.web.server.ResponseStatusException(org.springframework.http.HttpStatus.BAD_REQUEST, "Idempotency-Key không hợp lệ."); }
    }

    @GetMapping("/interactions") PostInteractionService.State state(@PathVariable UUID postId, HttpServletRequest request) { return service.state(postId, account(request)); }
    @PutMapping("/like") PostInteractionService.State like(@PathVariable UUID postId, HttpServletRequest request) { return service.like(postId, expectedAccount(request), true); }
    @DeleteMapping("/like") PostInteractionService.State unlike(@PathVariable UUID postId, HttpServletRequest request) { return service.like(postId, expectedAccount(request), false); }
    @PutMapping("/bookmark") PostInteractionService.State bookmark(@PathVariable UUID postId, HttpServletRequest request) { return service.bookmark(postId, expectedAccount(request), true); }
    @DeleteMapping("/bookmark") PostInteractionService.State unbookmark(@PathVariable UUID postId, HttpServletRequest request) { return service.bookmark(postId, expectedAccount(request), false); }
    @GetMapping("/comments") PostInteractionService.CommentPage comments(@PathVariable UUID postId, @RequestParam(required=false) OffsetDateTime before, @RequestParam(required=false) UUID beforeId, @RequestParam(defaultValue="20") int limit) { return service.comments(postId, before, beforeId, limit); }
    @PostMapping("/comments") ResponseEntity<PostInteractionService.Comment> comment(@PathVariable UUID postId, @Valid @RequestBody CommentBody body, HttpServletRequest request) {
        var result = service.comment(postId, expectedAccount(request), body.body(), idempotencyKey(request));
        return ResponseEntity.status(result.created() ? 201 : 200).body(result.comment());
    }
}
