# OAuth local — chuẩn bị cho QA

Không đưa credential vào Git. Cấu hình trong `.env` local, sau đó `docker compose up -d --build` và mở `/api/auth/config` để xem các cờ provider; `true` chỉ xác nhận có cấu hình, không chứng minh thông tin hợp lệ hay provider đã phê duyệt.

- Google: `SPRING_PROFILES_ACTIVE=google`, `GOOGLE_CLIENT_ID`, `GOOGLE_CLIENT_SECRET`, tùy chọn `GOOGLE_CALLBACK` (mặc định `http://localhost:8080/login/oauth2/code/google`). Đăng ký chính xác callback ở Google Cloud; [Google yêu cầu khớp redirect URI](https://developers.google.com/identity/openid-connect/reference).
- Facebook: `SPRING_PROFILES_ACTIVE=facebook`, `FACEBOOK_CLIENT_ID`, `FACEBOOK_CLIENT_SECRET`, `FACEBOOK_CALLBACK` (mặc định `http://localhost:8080/login/oauth2/code/facebook`); cần cấu hình app, callback và tài khoản tester tương ứng tại Meta.
- Bật cả hai bằng `SPRING_PROFILES_ACTIVE=google,facebook`. Không bật profile khi thiếu ID/secret vì ứng dụng có thể không khởi động.
- Zalo: `ZALO_APP_ID`, `ZALO_APP_SECRET`, `ZALO_CALLBACK`; cấu hình callback chính xác, ví dụ `http://localhost:8080/api/auth/zalo/callback` nếu provider cho phép. Có thể cần domain HTTPS công khai và tài khoản test/app được duyệt; xác minh tại cổng Zalo trước khi test.

Đường đi: nút FE chỉ hoạt động khi API config báo provider đã cấu hình; Google/Facebook đi qua `/oauth2/authorization/{provider}` và callback Spring; Zalo dùng `/api/auth/zalo/start` và callback riêng với state/PKCE. Thành công tạo hoặc tìm identity theo provider + subject, không tự liên kết các tài khoản có cùng email; cần quyết định sản phẩm và quy trình an toàn nếu muốn liên kết. OAuth thất bại/hủy quay về ứng dụng với thông báo chung, không hiển thị secret. Khi không có cấu hình, FE ghi rõ chưa cấu hình.

Chưa test chuyển hướng/token/callback thực tế với credentials, thu hồi quyền, hết phiên, lỗi provider, liên kết tài khoản hoặc trên domain triển khai. Chỉ bật trong môi trường được cấp phép; QA cần credential test và callback hợp lệ từ chủ app. Không xem tài liệu này là xác nhận tích hợp hoạt động với provider.
