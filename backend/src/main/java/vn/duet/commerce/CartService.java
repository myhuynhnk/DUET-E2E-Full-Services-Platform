package vn.duet.commerce;

import java.util.List;
import java.util.UUID;
import org.springframework.http.HttpStatus;
import org.springframework.jdbc.core.simple.JdbcClient;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.web.server.ResponseStatusException;

@Service
class CartService {
    record Item(UUID productId, int quantity, long unitPrice) {}
    private final JdbcClient db;
    CartService(JdbcClient db) { this.db = db; }
    List<Item> list(UUID account) {
        return db.sql("SELECT product_id, quantity, unit_price FROM cart_items WHERE account_id=? ORDER BY product_id")
            .param(account).query(Item.class).list();
    }
    @Transactional
    List<Item> set(UUID account, UUID product, int quantity, boolean acceptCurrentPrice) {
        if (quantity == 0) {
            db.sql("DELETE FROM cart_items WHERE account_id=? AND product_id=?").params(account,product).update();
        } else {
            var row = db.sql("SELECT price,stock FROM products WHERE id=?").param(product).query(Stock.class).optional()
                .orElseThrow(() -> new ResponseStatusException(HttpStatus.NOT_FOUND,"Không tìm thấy sản phẩm."));
            if (quantity > row.stock()) throw new ResponseStatusException(HttpStatus.CONFLICT,"Số lượng vượt quá tồn kho.");
            db.sql("""
                INSERT INTO cart_items (account_id,product_id,quantity,unit_price) VALUES (?,?,?,?)
                ON CONFLICT (account_id,product_id) DO UPDATE SET quantity=EXCLUDED.quantity,
                unit_price=CASE WHEN ? THEN EXCLUDED.unit_price ELSE cart_items.unit_price END
                """).params(account,product,quantity,row.price(),acceptCurrentPrice).update();
        }
        return list(account);
    }
    record Stock(long price, int stock) {}
}
