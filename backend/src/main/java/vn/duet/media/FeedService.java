package vn.duet.media;

import java.io.IOException;
import java.time.OffsetDateTime;
import java.util.List;
import java.util.UUID;
import org.springframework.http.HttpStatus;
import org.springframework.jdbc.core.simple.JdbcClient;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.web.multipart.MultipartFile;
import org.springframework.web.server.ResponseStatusException;

@Service
class FeedService {
    record Post(UUID id, String caption, String author, String videoKey, UUID productId, OffsetDateTime createdAt,
                long likeCount, long commentCount) {}
    record Page(List<Post> items, boolean hasMore) {}
    private final JdbcClient db;
    private final MediaStorage storage;

    FeedService(JdbcClient db, MediaStorage storage) {
        this.db = db;
        this.storage = storage;
    }

    Page list(OffsetDateTime before, UUID beforeId) {
        if ((before == null) != (beforeId == null)) {
            throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "Cần cả thời điểm và ID phân trang.");
        }
        var select = """
            SELECT p.id, p.caption, a.display_name AS author, p.video_key, p.product_id, p.created_at,
                   (SELECT count(*) FROM post_likes l WHERE l.post_id=p.id) AS like_count,
                   (SELECT count(*) FROM post_comments c WHERE c.post_id=p.id) AS comment_count
            FROM posts p JOIN accounts a ON a.id = p.author_id
            """;
        var sort = " ORDER BY p.created_at DESC, p.id DESC LIMIT 13";
        var query = before == null ? db.sql(select + sort)
            : db.sql(select + " WHERE (p.created_at,p.id) < (?,?)" + sort).params(before, beforeId);
        var rows = query.query(Post.class).list();
        return new Page(rows.subList(0, Math.min(12, rows.size())), rows.size() > 12);
    }

    Post detail(UUID postId) {
        var row = db.sql("""
            SELECT p.id, p.caption, a.display_name AS author, p.video_key, p.product_id, p.created_at,
                   (SELECT count(*) FROM post_likes l WHERE l.post_id=p.id) AS like_count,
                   (SELECT count(*) FROM post_comments c WHERE c.post_id=p.id) AS comment_count
            FROM posts p JOIN accounts a ON a.id=p.author_id
            WHERE p.id=?
            """).param(postId).query(Post.class).optional();
        return row.orElseThrow(() -> new ResponseStatusException(HttpStatus.NOT_FOUND, "Video không tồn tại hoặc không khả dụng."));
    }

    @Transactional(rollbackFor = IOException.class)
    UUID publish(UUID author, String caption, MultipartFile video, UUID product) throws IOException {
        if (product != null && db.sql("""
            SELECT p.id FROM products p JOIN kiosks k ON p.kiosk_id=k.id
            WHERE p.id=? AND k.owner_id=?
            """).params(product, author).query(UUID.class).optional().isEmpty()) {
            throw new ResponseStatusException(HttpStatus.FORBIDDEN, "Chỉ gắn sản phẩm trong Kiot của mày.");
        }
        var id = UUID.randomUUID();
        var key = storage.save(video, true);
        db.sql("INSERT INTO posts (id,author_id,caption,video_key,product_id) VALUES (?,?,?,?,?)")
            .param(1,id).param(2,author).param(3,caption.strip()).param(4,key)
            .param(5,product,java.sql.Types.OTHER).update();
        return id;
    }
}
