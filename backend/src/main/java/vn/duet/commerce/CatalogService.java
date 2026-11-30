package vn.duet.commerce;

import java.io.IOException;
import java.sql.Types;
import java.util.List;
import java.util.UUID;
import org.springframework.http.HttpStatus;
import org.springframework.jdbc.core.simple.JdbcClient;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.web.multipart.MultipartFile;
import org.springframework.web.server.ResponseStatusException;
import vn.duet.media.MediaStorage;

@Service
class CatalogService {
    record Product(UUID id, String name, long price, int stock, String imageKey, String description,
                   String kioskName, UUID ownerId) {}
    private final JdbcClient db;
    private final MediaStorage media;

    CatalogService(JdbcClient db, MediaStorage media) {
        this.db = db;
        this.media = media;
    }

    List<Product> products(String search) {
        var term = search == null ? "" : search.strip().toLowerCase(java.util.Locale.ROOT);
        return db.sql("""
            SELECT p.id,p.name,p.price,p.stock,p.image_key,p.description,k.name AS kiosk_name,k.owner_id
            FROM products p JOIN kiosks k ON k.id=p.kiosk_id
            WHERE position(:term in lower(p.name)) > 0 OR position(:term in lower(k.name)) > 0
            ORDER BY p.name,p.id LIMIT 250
            """).param("term", term).query(Product.class).list();
    }

    UUID createKiosk(UUID owner, String name) {
        var id = UUID.randomUUID();
        db.sql("INSERT INTO kiosks VALUES (?,?,?)").params(id, owner, name.strip()).update();
        return id;
    }

    @Transactional(rollbackFor = IOException.class)
    UUID createProduct(UUID owner, String name, long price, int stock, String description, MultipartFile image) throws IOException {
        var kiosk = db.sql("SELECT id FROM kiosks WHERE owner_id=?").param(owner).query(UUID.class).optional()
            .orElseThrow(() -> new ResponseStatusException(HttpStatus.CONFLICT, "Hãy mở Kiot trước."));
        var id = UUID.randomUUID();
        var key = image == null || image.isEmpty() ? null : media.save(image, false);
        db.sql("INSERT INTO products (id,kiosk_id,name,price,stock,image_key,description) VALUES (?,?,?,?,?,?,?)")
            .param(1,id).param(2,kiosk).param(3,name.strip()).param(4,price).param(5,stock)
            .param(6,key,Types.VARCHAR).param(7,description.strip()).update();
        return id;
    }
}
