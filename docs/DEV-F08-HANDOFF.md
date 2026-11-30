# Bàn giao developer: F08 và hồi quy đơn

Trạng thái: để QA retest, chưa xác nhận QA pass. Môi trường thử: Docker Compose local; không reset DB/volume.

## Hợp đồng F08

- Migration V5 thêm `cart_items` theo khóa `(account_id, product_id)`, lưu số lượng và giá tham chiếu. `GET /api/cart` và `POST /api/cart/item` bắt buộc session; backend lấy account ID từ session, không nhận account ID của client. POST nhận `productId`, `quantity` (0 để xóa, tối đa 99), `acceptCurrentPrice` tùy chọn.
- Khách có giỏ local riêng; khi đăng nhập tải giỏ tài khoản, không tự gộp. Logout chuyển về giỏ khách. Các khóa localStorage cũ được giữ nguyên nhưng không tự nhập vì không thể biết chủ sở hữu; QA không nên xóa dữ liệu cũ khi test.
- Checkout dùng giá tham chiếu, kiểm tra giá và tồn phía server trong transaction; xóa các dòng giỏ tài khoản tương ứng khi đặt đơn thành công. Giỏ không giữ tồn trước checkout. Hai tab cùng tài khoản tải từ server khi mở/reload, chưa có đồng bộ giao diện tức thời hoặc kiểm soát phiên bản khi sửa đồng thời (ghi sau cùng thắng). Giới hạn danh mục API 250 sản phẩm có thể làm giỏ có sản phẩm không xuất hiện; cần cải tiến endpoint chi tiết trước production.

## Tự kiểm thử developer

- `docker compose up -d --build`: frontend/backend build thành công và service khởi động với V5.
- `node scripts/cart-regression.mjs`: PASS guest 401, A/B cách ly, hai session cùng A, đổi/xóa dòng, checkout. Script tạo dữ liệu test mới, không dọn dữ liệu.
- `node scripts/order-regression.mjs`: PASS hai buyer cạnh tranh hàng cuối, replay, hủy, hết hạn, hoàn tồn và chặn trạng thái; script chỉ chỉnh deadline đơn test của chính nó.
- `node scripts/smoke.mjs`: PASS các luồng cơ bản. Script tạo dữ liệu test và một video; dữ liệu giữ lại.
- Chưa xác nhận UI đổi A/B sau reload bằng kiểm thử tự động ổn định: lần thử ban đầu đọc huy hiệu trước khi request thêm giỏ hoàn tất; QA cần retest UI, đa tab và mạng chậm. Chưa kiểm thử tranh chấp giỏ đồng thời, giá/tồn thay đổi qua UI hoặc toàn bộ rollback nhiều dòng.

## Hướng dẫn QA

Checkout đúng SHA được bàn giao, chạy `docker compose up -d --build` rồi mở `http://localhost:8080`. Dùng các tài khoản QA riêng: A thêm hai đơn vị cùng sản phẩm và một sản phẩm khác, kiểm tra badge là 3; reload, logout, đăng nhập B và kiểm tra B không thấy A; đăng nhập A lại kiểm tra giỏ khôi phục; thử hai browser/tab, xóa và checkout, gọi `/api/cart` khi guest. Không tự giả định giỏ khách được gộp. Kiểm tra cả trường hợp giá/tồn thay đổi, và xác nhận số lượng sau khi hết hạn.

AUDIO-01: boss xác nhận nghe được video MP3 thử; QA cần nghe độc lập trên thiết bị thực, thử mute/unmute, autoplay và video AAC/silent. Media upload AAC chưa chuyển mã và có thể không có âm thanh trên Electron thiếu AAC; đây vẫn là rủi ro. Đơn demo giữ hàng mặc định 900 giây, quét 30000 ms; đơn cũ deadline null không tự hết hạn. QR/MoMo không phải thanh toán thật. OAuth chưa test provider thật do thiếu cấu hình; social F05 chưa triển khai, và không nên coi release đã hoàn chỉnh.
