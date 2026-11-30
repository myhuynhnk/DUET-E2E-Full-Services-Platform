package vn.duet.media;

import java.io.IOException;
import org.springframework.web.multipart.MultipartFile;

public interface MediaStorage {
    String save(MultipartFile file, boolean video) throws IOException;
}
