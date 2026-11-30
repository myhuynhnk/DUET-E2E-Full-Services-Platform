# Kiến trúc Duet

```mermaid
flowchart TD
    Browser["React trong trình duyệt"] --> Web["Nginx"]
    Web --> Api["Spring Boot REST"]
    Api --> DB["PostgreSQL"]
    Api --> Volume["Media volume"]
    Web --> Stream["MediaMTX HLS"]
    OBS["OBS"] -->|"RTMP"| Stream
```

API là một modular monolith. Controller nhận request, kiểm tra dữ liệu đầu vào và đọc danh tính từ session. Service kiểm tra quyền, thực thi nghiệp vụ và mở transaction khi thay đổi nhiều bản ghi. SQL dùng `JdbcClient` với tham số ràng buộc để thấy rõ câu query, cursor và phạm vi khóa dòng. Các package theo nghiệp vụ và chỉ chia thêm lớp khi có một trách nhiệm riêng.

| Nghiệp vụ | Quy tắc |
| --- | --- |
| Tài khoản | Unique email được chuẩn hóa. Mật khẩu BCrypt. Session cookie HttpOnly cùng origin và CSRF token cho request thay đổi dữ liệu. ID Google/Zalo lưu theo cặp provider và subject riêng. |
| Feed | Mới nhất trước, cursor theo `created_at` và `id`. Video đính kèm sản phẩm chỉ khi tài khoản đăng bài sở hữu Kiot của sản phẩm. |
| Upload | API kiểm tra dung lượng và chữ ký đầu tệp, tạo storage key, lưu tệp trong `media_data` và ghi key vào DB. Transaction rollback kích hoạt dọn tệp. Khi tiến trình dừng đột ngột giữa ghi tệp và commit có thể còn tệp mồ côi. |
| Checkout | Client gửi ID sản phẩm và số lượng. Server đọc giá, khóa tồn kho theo thứ tự ID, lưu snapshot tên/giá, trừ tồn và lưu đơn cùng transaction. Gửi lại cùng request ID trả cùng đơn trong phạm vi người mua. |
| Thanh toán | QR demo và MoMo demo dùng cùng chuyển trạng thái `PENDING → PAID`. Endpoint demo chỉ mở khi `DEMO_PAYMENTS=true` và yêu cầu đúng tài khoản đặt đơn. |
| Livestream | Một kênh local cố định `duet`. OBS đẩy RTMP, MediaMTX tạo HLS, React phát HLS cùng origin. Cổng RTMP chỉ bind loopback trong Compose. |

## API để trace trong VS Code

| Luồng | Endpoint | Dữ liệu |
| --- | --- | --- |
| Tạo tài khoản | `POST /api/auth/register` | `accounts` |
| Đăng nhập | `POST /api/auth/login` | `accounts`, HTTP session |
| Feed | `GET /api/posts`, `POST /api/posts` | `posts`, tệp MP4 |
| Mở Kiot | `POST /api/kiosks` | `kiosks` |
| Catalog | `GET /api/products`, `POST /api/products` | `products`, ảnh tùy chọn |
| Đặt đơn | `POST /api/orders` | `orders`, `order_items`, `products.stock` |
| Xem đơn | `GET /api/orders/{id}` | Snapshot đơn của người mua |
| Xác nhận demo | `POST /api/orders/{id}/demo-confirm` | `orders.status` |

## Phạm vi bản local

- Media adapter đang dùng filesystem. Interface `MediaStorage` là điểm mở rộng cho object storage. S3 hiện chưa có adapter, và đường đọc cũng cần đổi sang URL object hoặc proxy khi triển khai.
- MP4 giữ codec gốc. Nên dùng H.264/AAC để phát trên Chrome/Edge. Upload hiện có kiểm tra container cơ bản, chưa có pipeline chuyển mã.
- Giỏ nằm trong bộ nhớ tab và được reset khi reload hoặc logout. Catalog đang giới hạn 250 sản phẩm đầu theo tên, danh sách đơn giới hạn 100 đơn gần nhất. Đơn pending vẫn giữ tồn kho, bản local chưa có hủy đơn hoặc hoàn tồn.
- Bản thanh toán demo chưa tích hợp MoMo sandbox, VietQR ngân hàng, IPN hoặc đối soát. Dữ liệu mẫu nằm trong migration cho bản local.
- Live local có một kênh OBS. LAITHUE, thiết kế nhà và AI Studio là các nhánh mở rộng ngoài scope source này.

## Tài liệu tích hợp

- [Spring Boot OAuth2](https://docs.spring.io/spring-boot/3.5/reference/web/spring-security.html)
- [Zalo User Access Token V4](https://docs.zaloplatforms.com/docs/Social/social-api/tham-khao/user-access-token-v4)
- [MediaMTX publish from OBS](https://mediamtx.org/docs/publish/obs-studio)
