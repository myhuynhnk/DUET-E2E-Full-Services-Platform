# Đối chiếu sản phẩm Duet với 9MUA

Khảo sát giao diện công khai ngày 30/11/2026: trang chủ 9mua.com chuyển sang ChillChil với feed video; chợ tại https://9mua.com/cho có tìm kiếm, danh mục, lọc, Kiot mới, video và sản phẩm. Đây là quan sát giao diện, không phải đặc tả hoặc thông tin về backend của 9MUA.

## Nghiệp vụ và phạm vi

| Luồng | Quan sát / mục tiêu | Tình trạng Duet |
| --- | --- | --- |
| Khách xem nội dung | Xem feed, khám phá Kiot và sản phẩm; yêu cầu đăng nhập khi cần tương tác | Có feed và catalog; chưa có tương tác xã hội, hồ sơ hoặc trang chi tiết |
| Tìm sản phẩm | Tìm theo sản phẩm; chọn danh mục và bộ lọc | Có tìm tên sản phẩm hoặc Kiot phía server; chưa có danh mục, địa phương, loại Kiot, điểm tin cậy, sắp xếp hay phân trang |
| Mua hàng | Xem giỏ, xác thực và đặt hàng | Giỏ trong bộ nhớ tab, checkout dùng giá và tồn kho từ server; chưa có địa chỉ, giao hàng, hủy đơn hoặc hoàn tồn |
| Người bán | Mở Kiot, đăng sản phẩm và video | Có tạo Kiot, sản phẩm và video; chưa có quản lý vòng đời, kiểm duyệt hoặc trang Kiot công khai |
| Thanh toán | Thanh toán và đối soát thực tế | Chỉ mô phỏng; không dùng cho giao dịch thật |
| Live | Xem và phát theo phiên | Chỉ có một luồng local cố định; chưa có quản lý phiên và quyền phát |

## Kiến trúc và thứ tự thực hiện

Giữ stack React/TypeScript, Spring Boot, PostgreSQL, Nginx và MediaMTX. Tiếp tục modular monolith theo identity, media, commerce; cần bổ sung mô hình danh mục, địa chỉ, vận chuyển, trạng thái đơn, kiểm duyệt và tích hợp thanh toán trước khi kết nối giao dịch thật. Các quy tắc chưa quan sát được cần được chủ sản phẩm xác nhận, không suy diễn từ giao diện.

Ưu tiên tiếp theo: (1) đặc tả và tiêu chí nghiệm thu cho từng vai trò; (2) trang Kiot và sản phẩm, danh mục/lọc và phân trang server; (3) giỏ bền vững, giao hàng, hủy đơn và hoàn tồn có transaction; (4) tương tác feed và kiểm duyệt; (5) tích hợp thanh toán, đối soát, bảo mật và vận hành. Bổ sung kiểm thử hợp đồng API, đồng thời tồn kho, quyền truy cập, và E2E trên desktop/mobile cho từng luồng.

## QC và triển khai

Kiểm tra build frontend/backend và chạy `scripts/smoke.mjs` trên Compose theo hướng dẫn Windows. Kiểm tra tìm kiếm theo tên sản phẩm, tên Kiot, chuỗi rỗng và không có kết quả; kiểm tra khách xem giỏ và được yêu cầu đăng nhập trước checkout. Các bộ lọc, thanh toán thật và các luồng chưa triển khai không được đánh dấu đạt. Compose hiện phục vụ local; trước production cần cấu hình bí mật, TLS, backup/khôi phục, object storage, giám sát, bảo mật stream, di chuyển dữ liệu và quy trình phát hành/rollback.
