# DUET — Theo dõi rủi ro và phân công

Cập nhật 30/11/2026. Mức ưu tiên phản ánh tác động với release development; trạng thái chỉ đóng khi có bằng chứng và QA xác nhận.

| ID | Rủi ro / tác động | Ưu tiên | Phụ trách và xử lý | Trạng thái |
| --- | --- | --- | --- | --- |
| R01 | Video không nghe được gây hỏng trải nghiệm chính. | P0 | Dev sửa nút/phát và chuẩn bị nguồn có audio; QA nghe thực tế trên SHA bàn giao và ghi thiết bị. | Mở; video mẫu không có track là một nguyên nhân được dev báo, chưa được QA nghiệm thu. |
| R02 | Bán quá tồn hoặc giữ hàng vô hạn. | P1 | Dev bảo đảm transaction, khóa, hủy/hết hạn và idempotency; QA test đồng thời, rollback, gọi lặp. PM xác nhận thời gian giữ. | Dev báo tự test đạt một số trường hợp; chờ QA. |
| R03 | Giỏ lẫn tài khoản hoặc mất dữ liệu. | P1 | Dev thiết kế persistence/cách ly; QA test hai tài khoản, reload và đồng bộ theo phạm vi bàn giao. | Mở; lưu trình duyệt không chứng minh đồng bộ theo tài khoản. |
| R04 | OAuth không sử dụng được do cấu hình provider, callback hoặc lỗi tích hợp. | P1 | Dev xác minh trigger/redirect và báo cấu hình thiếu; QA tách test redirect và đăng nhập thực. PM điều phối phụ thuộc. | Chưa test thực, phụ thuộc provider. |
| R05 | Nút tương tác chưa có nghiệp vụ, thiếu persistence hoặc link sai. | P1 | Dev hoàn thiện; QA test đăng nhập, undo, reload, quyền và deep link. | Baseline chưa đạt; chờ bản bàn giao. |
| R06 | QA test nhầm source/bản build hoặc dùng chung dữ liệu dev. | P1 | Dev push và bàn giao SHA; QA test SHA đó trên workspace và dữ liệu riêng, ghi evidence. | Đang chờ SHA có source. |
| R07 | Nhầm thanh toán demo với giao dịch thật. | P1 | Dev thể hiện trạng thái demo; PM giữ ngoài phạm vi production thực; QA xác nhận nhãn và trạng thái. | Mở; chưa tích hợp giao dịch thật. |
| R08 | Thất lạc dữ liệu media/DB hoặc lộ bí mật khi push. | P1 | Dev kiểm tra danh sách Git, không commit secret; chuẩn bị backup/restore cả DB và media, kiểm thử trên bản sao. | Cần xác minh trước bàn giao và trước production. |
| R09 | Yêu cầu biến thể, giỏ khách, vận chuyển chưa rõ dẫn đến code/test lệch. | P2 | PM/BA ghi giả định, làm rõ quyết định; dev và QA không tự xem giả định là đã duyệt. | Mở. |

Chi tiết yêu cầu ở [FSD](FSD-DUET.md), giải pháp và điểm cần xác minh ở [TSD](TSD-DUET.md), bằng chứng kiểm thử ở [báo cáo QA](QA-2026-11-30.md).
