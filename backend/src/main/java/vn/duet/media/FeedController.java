package vn.duet.media;

import jakarta.servlet.http.HttpServletRequest;
import jakarta.validation.constraints.*;
import java.io.IOException;
import java.time.OffsetDateTime;
import java.util.Map;
import java.util.UUID;
import org.springframework.format.annotation.DateTimeFormat;
import org.springframework.web.bind.annotation.*;
import org.springframework.web.multipart.MultipartFile;
import vn.duet.identity.AccountSession;

@RestController
@RequestMapping("/api/posts")
class FeedController {
    private final FeedService feed;

    FeedController(FeedService feed) {
        this.feed = feed;
    }

    @GetMapping
    FeedService.Page list(@RequestParam(required=false) @DateTimeFormat(iso=DateTimeFormat.ISO.DATE_TIME) OffsetDateTime before,
                          @RequestParam(required=false) UUID beforeId) {
        return feed.list(before, beforeId);
    }

    @GetMapping("/{postId}")
    FeedService.Post detail(@PathVariable UUID postId) {
        return feed.detail(postId);
    }

    @PostMapping
    Map<String, UUID> publish(@RequestParam @NotBlank @Size(max=500) String caption,
                              @RequestParam MultipartFile video,
                              @RequestParam(required=false) UUID product,
                              HttpServletRequest request) throws IOException {
        return Map.of("id", feed.publish(AccountSession.require(request), caption, video, product));
    }
}
