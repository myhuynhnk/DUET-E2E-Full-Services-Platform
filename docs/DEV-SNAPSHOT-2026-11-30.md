# Snapshot development — 30/11/2026

Snapshot đang phát triển, chưa QA pass và chưa đủ điều kiện release. AUDIO-01 là P0: QA đã xác nhận nút đổi trạng thái, media phát và unmute nhưng chưa nghe được âm thanh đầu ra; trình duyệt tích hợp Electron tại local không báo hỗ trợ AAC (`canPlayType` cho `mp4a.40.2` rỗng), phép đo đầu ra Web Audio tại môi trường đó bằng 0. Cần kiểm tra codec, giải pháp tương thích và xác nhận nghe trên thiết bị thật. Video thử Sintel CC BY 3.0 được nêu trong SAMPLE-DATA.md. Video Pexels mẫu cũ không có audio track.

## Thay đổi và hợp đồng

- Huy hiệu giỏ là tổng số lượng; giỏ và giá tham chiếu lưu localStorage, không đồng bộ server hoặc cách ly theo tài khoản. Checkout kiểm tra lại catalog, số lượng và giá, gửi `expectedPrice` tùy chọn trong từng dòng tới `POST /api/orders`. Server khóa tồn, so giá khi có và trả 409 nếu thay đổi. Các client cũ không gửi giá vẫn được chấp nhận. Mã request giữ trong sessionStorage để gửi lại sau lỗi mạng; chưa kiểm thử hết kịch bản đa tab và đăng nhập đổi tài khoản.
- Migration V4 thêm `orders.expires_at` và trạng thái `CANCELLED`, `EXPIRED`. Đơn mới giữ tồn mặc định 900 giây (`ORDER_HOLD_SECONDS`); scheduler kiểm tra mặc định 30000 ms (`ORDER_EXPIRY_SCAN_MS`). Đơn cũ giữ nguyên deadline null và không tự hết hạn. `POST /api/orders/{id}/cancel` chỉ cho chủ đơn hủy pending, gọi lại trả trạng thái đã hủy/hết hạn; xác nhận demo không chấp nhận đơn hủy/hết hạn. Thanh toán vẫn mô phỏng.
- Smoke test trước snapshot đạt; `node scripts/order-regression.mjs` đạt cạnh tranh hàng cuối, replay, hủy, hết hạn, hoàn tồn và kiểm tra trạng thái. Script tạo tài khoản/đơn riêng và đổi deadline chỉ của đơn test trong DB local. Kiểm thử UI trên trình duyệt: hai đơn vị một sản phẩm cộng một sản phẩm khác hiện 3, reload vẫn 3. Chưa kiểm thử đầy đủ thay đổi giá, đa tab hoặc phân quyền giỏ.
- Like, bình luận, bookmark, liên kết video riêng, danh mục/lọc thực, chi tiết Kiot/sản phẩm đầy đủ, biến thể và giỏ theo tài khoản chưa triển khai. OAuth Google/Zalo/Facebook giữ code hiện có, chưa test với credentials và callback thực. Không tự khẳng định nghiệp vụ nội bộ của 9MUA.
- Frontend và backend đã build qua Docker trước khi cập nhật nguồn video cấp phép trong Dockerfile; cần build lại chính xác commit và chạy regression trước QA. Không có kiểm thử nghe qua loa hoặc thiết bị di động thật; không gọi kết quả này là QA pass.

## Dữ liệu và rủi ro

Không xóa hoặc reset DB/volume. PostgreSQL và media volume không tự di chuyển theo image; backup/restore hai volume chưa được kiểm thử. `scripts/sample-media/`, `.env`, `.git-bootstrap/`, build output và `backend/src/main/resources/demo.mp4` không rõ nguồn được loại khỏi Git. Script import Pexels cần người vận hành cung cấp media được phép. Các tài khoản QA do test tạo vẫn tồn tại trong DB local.

Giả định giữ tồn và việc cho phép hủy pending cần Product xác nhận; cần kiểm thử rollback nhiều dòng, giá đổi, các cuộc đua thanh toán/hủy/hết hạn, bảo mật, accessibility và mobile. Sản phẩm chưa hỗ trợ biến thể; cần quyết định SKU, giá và tồn theo biến thể. Social có thể triển khai bằng bảng quan hệ/tương tác theo account và phân quyền, nhưng chưa có API hoặc kiểm thử. Giỏ server cần thiết kế ghép giỏ khách, đồng bộ và chính sách xung đột, không coi localStorage là giỏ tài khoản.
