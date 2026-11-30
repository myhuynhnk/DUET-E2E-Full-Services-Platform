package vn.duet.commerce;

import java.util.List;
import java.util.TreeMap;
import java.util.UUID;
import jakarta.validation.Valid;
import jakarta.validation.constraints.*;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.http.HttpStatus;
import org.springframework.jdbc.core.simple.JdbcClient;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.scheduling.annotation.Scheduled;
import org.springframework.web.server.ResponseStatusException;

@Service
class OrderService {
    enum Method { QR, MOMO }
    record Line(@NotNull UUID productId, @Min(1) @Max(99) int quantity, @Min(1) Long expectedPrice) {}
    record Checkout(@NotNull UUID requestId, @NotNull Method paymentMethod,
                    @NotEmpty @Size(max=20) List<@NotNull @Valid Line> lines) {}
    record Order(UUID id, long total, String paymentMethod, String status) {}
    record Item(String productName, long unitPrice, int quantity) {}
    record Detail(Order order, List<Item> items) {}
    record Stock(String name, long price, int stock) {}

    private final JdbcClient db;
    private final boolean demo;
    private final int holdSeconds;

    OrderService(JdbcClient db, @Value("${app.demo-payments}") boolean demo, @Value("${app.order-hold-seconds:900}") int holdSeconds) {
        this.db = db;
        this.demo = demo;
        if (holdSeconds < 1) throw new IllegalArgumentException("order hold must be positive");
        this.holdSeconds = holdSeconds;
    }

    @Transactional
    Order checkout(UUID buyer, Checkout form) {
        var quantities = new TreeMap<UUID,Integer>();
        for (var line : form.lines()) {
            if (quantities.putIfAbsent(line.productId(), line.quantity()) != null) {
                throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "Sản phẩm bị lặp.");
            }
        }
        var id = UUID.randomUUID();
        int inserted = db.sql("""
            INSERT INTO orders (id,buyer_id,request_id,payment_method,expires_at) VALUES (?,?,?,?,now() + (? * interval '1 second'))
            ON CONFLICT (buyer_id,request_id) DO NOTHING
            """).params(id,buyer,form.requestId(),form.paymentMethod().name(),holdSeconds).update();
        if (inserted == 0) {
            var existing = db.sql("""
                SELECT id,total,payment_method,status FROM orders WHERE buyer_id=? AND request_id=?
                """).params(buyer,form.requestId()).query(Order.class).single();
            var existingLines = db.sql("SELECT product_id,quantity,unit_price AS expected_price FROM order_items WHERE order_id=?")
                .param(existing.id()).query(Line.class).list();
            if (!existing.paymentMethod().equals(form.paymentMethod().name())
                    || existingLines.size() != quantities.size()
                    || existingLines.stream().anyMatch(line -> quantities.getOrDefault(line.productId(),0) != line.quantity())) {
                throw new ResponseStatusException(HttpStatus.CONFLICT, "Mã yêu cầu đã được dùng cho một giỏ hàng khác.");
            }
            return existing;
        }
        long total = 0;
        for (var line : quantities.entrySet()) {
            var product = db.sql("SELECT name,price,stock FROM products WHERE id=? FOR UPDATE")
                .param(line.getKey()).query(Stock.class).optional()
                .orElseThrow(() -> new ResponseStatusException(HttpStatus.NOT_FOUND,"Sản phẩm không tồn tại."));
            int quantity = line.getValue();
            var expected = form.lines().stream().filter(item -> item.productId().equals(line.getKey())).findFirst().orElseThrow().expectedPrice();
            if (expected != null && expected.longValue() != product.price()) {
                throw new ResponseStatusException(HttpStatus.CONFLICT, "Giá sản phẩm đã thay đổi. Vui lòng kiểm tra lại giỏ hàng.");
            }
            if (product.stock() < quantity) {
                throw new ResponseStatusException(HttpStatus.CONFLICT, "Không đủ tồn kho cho " + product.name());
            }
            db.sql("UPDATE products SET stock=stock-? WHERE id=?").params(quantity,line.getKey()).update();
            db.sql("INSERT INTO order_items VALUES (?,?,?,?,?)")
                .params(id,line.getKey(),product.name(),product.price(),quantity).update();
            total += product.price() * quantity;
        }
        db.sql("UPDATE orders SET total=? WHERE id=?").params(total,id).update();
        for (var line : quantities.entrySet()) {
            db.sql("DELETE FROM cart_items WHERE account_id=? AND product_id=? AND quantity=?")
                .params(buyer,line.getKey(),line.getValue()).update();
        }
        return find(buyer,id);
    }

    List<Order> list(UUID buyer) {
        return db.sql("""
            SELECT id,total,payment_method,status FROM orders
            WHERE buyer_id=? ORDER BY created_at DESC,id DESC LIMIT 100
            """).param(buyer).query(Order.class).list();
    }

    Detail detail(UUID buyer, UUID id) {
        var order = find(buyer, id);
        return new Detail(order, db.sql("""
            SELECT product_name,unit_price,quantity FROM order_items WHERE order_id=? ORDER BY product_id
            """).param(id).query(Item.class).list());
    }

    Order find(UUID buyer, UUID order) {
        return db.sql("SELECT id,total,payment_method,status FROM orders WHERE buyer_id=? AND id=?")
            .params(buyer,order).query(Order.class).optional()
            .orElseThrow(() -> new ResponseStatusException(HttpStatus.NOT_FOUND, "Không tìm thấy đơn."));
    }

    @Transactional
    Order confirmDemo(UUID buyer, UUID id) {
        requireDemo();
        int updated = db.sql("UPDATE orders SET status='PAID' WHERE buyer_id=? AND id=? AND status='PENDING' AND (expires_at IS NULL OR expires_at > now())")
            .params(buyer,id).update();
        if (updated == 0 && !find(buyer,id).status().equals("PAID")) throw new ResponseStatusException(HttpStatus.CONFLICT, "Đơn không còn chờ thanh toán hoặc đã hết hạn.");
        return find(buyer,id);
    }

    @Transactional
    Order cancel(UUID buyer, UUID id) {
        var status = db.sql("SELECT status FROM orders WHERE buyer_id=? AND id=? FOR UPDATE").params(buyer,id).query(String.class).optional()
            .orElseThrow(() -> new ResponseStatusException(HttpStatus.NOT_FOUND, "Không tìm thấy đơn."));
        if (status.equals("CANCELLED") || status.equals("EXPIRED")) return find(buyer,id);
        if (!status.equals("PENDING")) throw new ResponseStatusException(HttpStatus.CONFLICT, "Không thể hủy đơn đã thanh toán.");
        release(id, "CANCELLED");
        return find(buyer,id);
    }

    @Scheduled(fixedDelayString = "${app.order-expiry-scan-ms:30000}")
    @Transactional
    public void expireReservations() {
        var ids = db.sql("SELECT id FROM orders WHERE status='PENDING' AND expires_at <= now() ORDER BY expires_at,id FOR UPDATE SKIP LOCKED LIMIT 100").query(UUID.class).list();
        for (var id : ids) release(id, "EXPIRED");
    }

    private void release(UUID id, String status) {
        var lines = db.sql("SELECT product_id,quantity,unit_price AS expected_price FROM order_items WHERE order_id=? ORDER BY product_id").param(id).query(Line.class).list();
        for (var line : lines) db.sql("UPDATE products SET stock=stock+? WHERE id=?").params(line.quantity(),line.productId()).update();
        db.sql("UPDATE orders SET status=? WHERE id=?").params(status,id).update();
    }

    void requireDemo() {
        if (!demo) {
            throw new ResponseStatusException(HttpStatus.NOT_FOUND);
        }
    }
}
