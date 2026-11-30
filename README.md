# Duet

Dự án vui xây một ứng dụng video, livestream và chợ Kiot. Repo chứa web React + TypeScript, REST API Java 21 + Spring Boot, Flyway/PostgreSQL, Nginx và MediaMTX trong Docker Compose.

## Step 2 · Source code

| Đường dẫn | Nội dung |
| --- | --- |
| `frontend/src` | Feed, đăng nhập, livestream, quản lý nội dung và mua hàng |
| `backend/src/main/java/vn/duet/identity` | Tài khoản, mật khẩu BCrypt, session, CSRF và đăng nhập Google/Zalo |
| `backend/src/main/java/vn/duet/media` | Feed cursor, upload, media storage và HTTP Range |
| `backend/src/main/java/vn/duet/commerce` | Kiot, catalog, checkout, chi tiết đơn và thanh toán demo |
| `backend/src/main/resources/db/migration` | Schema có version và dữ liệu mẫu |
| `docs/ARCHITECTURE.md` | Luồng request, ranh giới module và quy tắc dữ liệu |
| `docs/STEP-3-WINDOWS.md` | Tải về, mở VS Code, chạy Docker, test và kiểm tra dữ liệu |
| `scripts/smoke.mjs` | Kiểm tra API, upload, tồn kho, cách ly tài khoản và checkout lặp |

## Step 3 · Chạy nhanh

Tại thư mục chứa `compose.yaml`, chạy:

```powershell
docker compose up -d --build
docker compose ps
docker compose logs --tail 80 api
```

Mở http://localhost:8080. Feed có video test và một sản phẩm mẫu. Đăng ký bằng email và mật khẩu tự đặt. Google/Zalo cần thông tin app và callback đã đăng ký. QR/MoMo chạy chế độ mô phỏng, QR chỉ chứa mã đơn và số tiền demo.

## Tiến độ dự án

- [x] Step 1 · Docker Desktop, Docker Engine, Compose và hello-world trên Windows đã được xác nhận ở box Docker.
- [x] Step 2 · Đã tạo source, dữ liệu mẫu, Compose và tài liệu.
- [ ] Step 3 · Xác nhận khởi động Compose và chạy kịch bản mẫu trên máy Windows.

Thảo luận gốc nằm trong dự án Dự án vui, ở chat **Phân tích chiến lược ứng dụng** và **Tiếp tục triển khai Docker**. Bảng này theo dõi bản source hiện tại.
