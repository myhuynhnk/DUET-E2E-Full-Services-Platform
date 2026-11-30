package vn.duet.media;

import java.io.IOException;
import java.nio.file.Files;
import java.nio.file.Path;
import java.nio.charset.StandardCharsets;
import java.util.UUID;
import org.slf4j.LoggerFactory;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.http.HttpStatus;
import org.springframework.stereotype.Component;
import org.springframework.transaction.support.TransactionSynchronization;
import org.springframework.transaction.support.TransactionSynchronizationManager;
import org.springframework.web.multipart.MultipartFile;
import org.springframework.web.server.ResponseStatusException;

@Component
class LocalMediaStorage implements MediaStorage {
    private final Path root;

    LocalMediaStorage(@Value("${app.media-root}") String root) throws IOException {
        this.root = Files.createDirectories(Path.of(root).toAbsolutePath().normalize());
    }

    Path root() {
        return root;
    }

    @Override
    public String save(MultipartFile file, boolean video) throws IOException {
        if (!TransactionSynchronizationManager.isActualTransactionActive()) {
            throw new IllegalStateException("Media write requires a database transaction");
        }
        try (var input = file.getInputStream()) {
            var magic = input.readNBytes(16);
            var suffix = extension(magic, video);
            var key = UUID.randomUUID() + suffix;
            var target = root.resolve(key);
            var staging = Files.createTempFile(root, ".upload-", ".tmp");
            try {
                try (var out = Files.newOutputStream(staging)) {
                    out.write(magic);
                    input.transferTo(out);
                }
                Files.move(staging, target);
            } finally {
                Files.deleteIfExists(staging);
            }
            TransactionSynchronizationManager.registerSynchronization(new TransactionSynchronization() {
                @Override
                public void afterCompletion(int status) {
                    if (status == STATUS_ROLLED_BACK) {
                        try {
                            Files.deleteIfExists(target);
                        } catch (IOException exception) {
                            LoggerFactory.getLogger(LocalMediaStorage.class)
                                .warn("Unable to remove rolled back media {}", key, exception);
                        }
                    }
                }
            });
            return key;
        }
    }

    private String extension(byte[] bytes, boolean video) {
        if (video && bytes.length >= 12
                && "ftyp".equals(new String(bytes, 4, 4, StandardCharsets.US_ASCII))) {
            return ".mp4";
        }
        if (!video && bytes.length >= 8 && (bytes[0] & 255) == 137
                && bytes[1] == 'P' && bytes[2] == 'N' && bytes[3] == 'G') {
            return ".png";
        }
        if (!video && bytes.length >= 3 && (bytes[0] & 255) == 255
                && (bytes[1] & 255) == 216 && (bytes[2] & 255) == 255) {
            return ".jpg";
        }
        throw new ResponseStatusException(HttpStatus.UNSUPPORTED_MEDIA_TYPE,
            video ? "Chọn video MP4." : "Chọn ảnh PNG hoặc JPEG.");
    }
}
