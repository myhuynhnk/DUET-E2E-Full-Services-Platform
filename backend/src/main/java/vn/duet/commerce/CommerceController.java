package vn.duet.commerce;

import com.google.zxing.BarcodeFormat;
import com.google.zxing.client.j2se.MatrixToImageWriter;
import com.google.zxing.qrcode.QRCodeWriter;
import jakarta.servlet.http.HttpServletRequest;
import jakarta.validation.Valid;
import jakarta.validation.constraints.*;
import java.io.ByteArrayOutputStream;
import java.io.IOException;
import java.util.List;
import java.util.Map;
import java.util.UUID;
import org.springframework.http.MediaType;
import org.springframework.web.bind.annotation.*;
import org.springframework.web.multipart.MultipartFile;
import vn.duet.identity.AccountSession;

@RestController
@RequestMapping("/api")
class CommerceController {
    record Kiosk(@NotBlank @Size(max=80) String name) {}
    record CartItem(@NotNull UUID productId, @Min(0) @Max(99) int quantity, boolean acceptCurrentPrice) {}
    private final CatalogService catalog;
    private final OrderService orders;
    private final CartService cart;

    CommerceController(CatalogService catalog, OrderService orders, CartService cart) {
        this.catalog = catalog;
        this.orders = orders;
        this.cart = cart;
    }

    @GetMapping("/cart")
    List<CartService.Item> cart(HttpServletRequest request) { return cart.list(AccountSession.require(request)); }

    @PostMapping("/cart/item")
    List<CartService.Item> cartItem(@Valid @RequestBody CartItem item, HttpServletRequest request) {
        return cart.set(AccountSession.require(request), item.productId(), item.quantity(), item.acceptCurrentPrice());
    }

    @GetMapping("/products")
    List<CatalogService.Product> products(@RequestParam(defaultValue="") @Size(max=100) String q) {
        return catalog.products(q);
    }

    @PostMapping("/kiosks")
    Map<String,UUID> kiosk(@Valid @RequestBody Kiosk form, HttpServletRequest request) {
        return Map.of("id",catalog.createKiosk(AccountSession.require(request),form.name()));
    }

    @PostMapping("/products")
    Map<String,UUID> product(@RequestParam @NotBlank @Size(max=100) String name,
                             @RequestParam @Min(1) @Max(100000000) long price,
                             @RequestParam @Min(0) @Max(1000000) int stock,
                             @RequestParam(defaultValue="") @Size(max=2000) String description,
                             @RequestParam(required=false) MultipartFile image,
                             HttpServletRequest request) throws IOException {
        return Map.of("id",catalog.createProduct(AccountSession.require(request), name, price, stock, description, image));
    }

    @GetMapping("/orders")
    List<OrderService.Order> orders(HttpServletRequest request) {
        return orders.list(AccountSession.require(request));
    }

    @GetMapping("/orders/{id}")
    OrderService.Detail details(@PathVariable UUID id, HttpServletRequest request) {
        return orders.detail(AccountSession.require(request),id);
    }

    @PostMapping("/orders")
    OrderService.Order checkout(@Valid @RequestBody OrderService.Checkout form, HttpServletRequest request) {
        return orders.checkout(AccountSession.require(request),form);
    }

    @GetMapping(value="/orders/{id}/demo-qr",produces=MediaType.IMAGE_PNG_VALUE)
    byte[] qr(@PathVariable UUID id, HttpServletRequest request) throws Exception {
        orders.requireDemo();
        var order = orders.find(AccountSession.require(request),id);
        var matrix = new QRCodeWriter().encode(
            "DUET-DEMO|" + order.paymentMethod() + "|" + order.id() + "|" + order.total() + "|VND",
            BarcodeFormat.QR_CODE,240,240);
        var png = new ByteArrayOutputStream();
        MatrixToImageWriter.writeToStream(matrix,"PNG",png);
        return png.toByteArray();
    }

    @PostMapping("/orders/{id}/demo-confirm")
    OrderService.Order confirm(@PathVariable UUID id, HttpServletRequest request) {
        return orders.confirmDemo(AccountSession.require(request),id);
    }

    @PostMapping("/orders/{id}/cancel")
    OrderService.Order cancel(@PathVariable UUID id, HttpServletRequest request) {
        return orders.cancel(AccountSession.require(request), id);
    }
}
