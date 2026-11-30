package vn.duet.media;

import java.nio.file.Files;
import java.util.regex.Pattern;
import org.springframework.core.io.FileSystemResource;
import org.springframework.http.*;
import org.springframework.web.bind.annotation.*;
import org.springframework.web.server.ResponseStatusException;

@RestController
class MediaController {
    private static final Pattern KEY = Pattern.compile(
        "(?:[0-9a-f-]{36}\\.(?:mp4|png|jpg)|demo\\.mp4)");
    private final LocalMediaStorage storage;

    MediaController(LocalMediaStorage storage) {
        this.storage = storage;
    }

    @GetMapping("/media/{key}")
    ResponseEntity<FileSystemResource> media(@PathVariable String key) {
        if (!KEY.matcher(key).matches() || !Files.isRegularFile(storage.root().resolve(key))) {
            throw new ResponseStatusException(HttpStatus.NOT_FOUND);
        }
        var type = key.endsWith(".mp4") ? MediaType.valueOf("video/mp4")
            : key.endsWith(".png") ? MediaType.IMAGE_PNG : MediaType.IMAGE_JPEG;
        return ResponseEntity.ok().contentType(type).body(new FileSystemResource(storage.root().resolve(key)));
    }
}
