# TSD — Thiết kế kỹ thuật DUET, release development

Trạng thái: bản làm việc 30/11/2026; cần developer xác nhận lại theo SHA bàn giao. Nguồn: [kiến trúc hiện có](ARCHITECTURE.md), [FSD](FSD-DUET.md), báo cáo QA và tiến độ developer. Các đề xuất tương lai không mặc nhiên là code đã triển khai.

## Kiến trúc và lưu trữ hiện tại

```mermaid
flowchart LR
  UI[React + TypeScript] --> N[Nginx]
  N --> API[Spring Boot REST]
  API --> DB[(PostgreSQL / Flyway)]
  API --> FS[(Media volume)]
  N --> M[MediaMTX HLS local]
  OBS[OBS] --> M
```

Compose chạy web, API, DB và media server. Backend là modular monolith theo identity, media, commerce; SQL dùng JdbcClient. PostgreSQL lưu dữ liệu nghiệp vụ và khóa tệp; ảnh/video lưu filesystem volume. Backup/khôi phục cần cả DB và media volume. Xem [ARCHITECTURE.md](ARCHITECTURE.md); một số mô tả cũ về giỏ và hủy đơn cần đối chiếu code đang phát triển.

## Thiết kế theo chức năng

| FSD | Thành phần / hợp đồng hiện có | Cần xác nhận hoặc phát triển |
| --- | --- | --- |
| F01–F02 | Identity controller/service; session cookie, BCrypt, CSRF; đăng ký/login và provider OAuth. | Xác minh trạng thái từng provider, callback và lỗi; secrets qua cấu hình, không commit credential; kiểm thử authorization và session. |
| F03–F05 | Feed/controller/service; `GET/POST /api/posts`, media storage và HTTP Range; metadata DB, file volume. | Làm rõ API/schema like, comment, bookmark, deep link; xác thực, giới hạn đầu vào, ownership và hồi quy. Video giữ codec gốc; chưa có pipeline transcode. |
| F06–F07 | Catalog và `POST /api/kiosks`, `GET/POST /api/products`; Flyway quản lý schema. | Đặc tả API chỉnh sửa, ảnh, danh mục/lọc, chi tiết, biến thể và tồn theo biến thể trước khi khẳng định đã hỗ trợ. |
| F08 | Giỏ trước đó trong tab; developer báo bản đang sửa lưu trình duyệt và badge theo tổng đơn vị. | Lưu theo tài khoản/đồng bộ thiết bị và gộp giỏ khách chưa được xác nhận; server phải kiểm tra giá/tồn. Tránh lộ giỏ giữa tài khoản. |
| F09–F10 | `POST /api/orders`, `GET /api/orders/{id}`, demo confirm; snapshot giá và transaction, khóa tồn theo thứ tự ID và idempotency theo người mua. | Developer đang bổ sung hủy/hết hạn; xác nhận migration, API, scheduler và trạng thái theo SHA. Test cạnh tranh, rollback, trùng request, thanh toán sau hết hạn. Thanh toán thật chưa tích hợp. |
| F11 | MediaMTX, OBS RTMP local và HLS; một kênh. | Thiết kế session, xác thực/ủy quyền và vận hành trước mở rộng. |

## Luồng và đảm bảo dữ liệu

- Upload: kiểm tra loại/dung lượng theo code, lưu file với storage key và metadata DB; xử lý lỗi và rollback; cần cơ chế xử lý file mồ côi khi tiến trình dừng đột ngột.
- Đặt đơn: server lấy giá và tồn hiện hành, giao dịch khóa bản ghi nhất quán, tạo snapshot và điều chỉnh tồn nguyên tử. Hủy/hết hạn/thanh toán phải loại trừ trạng thái không hợp lệ và hoàn tồn tối đa một lần. Chi tiết thuật toán và thời hạn phải được xác nhận theo bản triển khai.
- Trình duyệt có thể chặn autoplay có tiếng; cần tương tác người dùng rõ ràng và kiểm tra video thật có audio thay vì dựa vào nút hay trạng thái `muted` đơn thuần.
- Cấu hình OAuth phụ thuộc ứng dụng provider và callback. Log không chứa token, mật khẩu hoặc thông tin nhạy cảm. Quyền owner phải được thực thi ở server.

## Kiểm thử, vận hành và tồn đọng

Build frontend/backend qua Compose; chạy smoke API và kiểm thử có ý nghĩa theo FSD. QA test bản commit đã push với môi trường/dữ liệu riêng, ghi SHA và bằng chứng. Cần kiểm thử upload, audio thực, OAuth, phân quyền, social persistence, giỏ hai tài khoản, cạnh tranh tồn và rollback. Rà soát backup/restore, secret, TLS, logging, monitoring, migration/rollback và object storage trước production; hiện chưa có cơ sở xác nhận sẵn sàng production.

## Thông tin developer cần bàn giao

SHA, danh sách endpoint và schema/migration mới, dữ liệu đầu vào/đầu ra và mã lỗi, transaction/khóa, biến cấu hình và giá trị mặc định, dependency, test đã chạy, hướng dẫn tái hiện, hạn chế và phương án rollback. PM sẽ cập nhật TSD theo bằng chứng của bản được bàn giao.
