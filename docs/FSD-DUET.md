# FSD — Đặc tả chức năng DUET, release development

Trạng thái: bản làm việc PM/BA, 30/11/2026. Phạm vi và kỳ vọng dựa trên chỉ đạo chủ dự án; trạng thái thực tế lấy từ [QA](QA-2026-11-30.md) và cập nhật developer, chưa thay thế nghiệm thu. Những hành vi công khai của 9MUA là tham khảo, không phải đặc tả backend được xác nhận. Các lựa chọn chưa chốt được đánh dấu giả định hoặc cần quyết định.

## Mục tiêu, vai trò và quy tắc chung

Khách xem được nội dung/chợ; người dùng đăng nhập tương tác, đăng video, mua hàng; người bán tạo Kiot và quản lý sản phẩm của mình. Giao diện rõ ràng trên desktop/mobile; điều khiển hiển thị phải thực hiện đúng hành động hoặc thông báo trạng thái/phụ thuộc rõ ràng. Thông báo lỗi cần giúp người dùng xử lý. Không coi thanh toán demo là giao dịch thật.

## Yêu cầu và nghiệm thu

| ID | Chức năng và kỳ vọng | Tiêu chí nghiệm thu | Tình trạng có bằng chứng |
| --- | --- | --- | --- |
| F01 | Đăng ký, đăng nhập, đăng xuất bằng email/mật khẩu | Đăng ký hợp lệ tạo tài khoản; email trùng, sai mật khẩu, dữ liệu lỗi được báo; phiên và phân quyền đúng. | QA tạo được tài khoản; các trường hợp còn lại cần retest. |
| F02 | OAuth Google, Zalo, Facebook | Nút gọi backend; với provider đã cấu hình, chuyển đúng trang và callback đăng nhập hoặc báo lỗi rõ ràng. | Chưa test thực; phụ thuộc credential, callback và cấu hình nhà cung cấp. |
| F03 | Xem feed và đăng video | Người dùng đăng nhập upload thành công, video xuất hiện và phát; file/metadata được lưu; lỗi định dạng, dung lượng và mạng có phản hồi. | QA đăng hai video mẫu; chất lượng và nhiều điều kiện lỗi chưa được xác nhận. |
| F04 | Âm thanh và điều khiển video | Bật/tắt tiếng hoạt động với nguồn có audio, có phản hồi khi autoplay bị chặn; kiểm tra desktop/mobile. | AUDIO-01 mở; developer xác định một số video mẫu không có track audio, QA chưa xác nhận nghe được. |
| F05 | Thích, bình luận, lưu, chia sẻ | Like/unlike, tạo bình luận, bookmark/unbookmark lưu theo tài khoản qua reload; link chia sẻ mở đúng video; khách được hướng dẫn đăng nhập. | Baseline QA: chưa hỗ trợ hoặc link chưa đúng. Chưa nghiệm thu bản sửa. |
| F06 | Kiot và sản phẩm | Người bán mở Kiot, đăng/chỉnh thông tin sản phẩm, ảnh, giá, số lượng và kích thước/biến thể cần thiết; listing hiển thị đúng; người khác không sửa được. | QA tạo Kiot và hai sản phẩm ảnh thử. Quản lý đầy đủ, biến thể và ảnh thực cần xác minh/triển khai. |
| F07 | Khám phá chợ | Tìm kiếm, danh mục/lọc thực, trang Kiot/sản phẩm, trạng thái rỗng và điều hướng hoạt động. | Có tìm kiếm cơ bản; QA ghi nhận danh mục/lọc và trang chi tiết chưa hoàn chỉnh. |
| F08 | Giỏ hàng | Thêm/tăng/giảm/xóa; badge là tổng đơn vị; tổng tiền cập nhật; reload và chuyển tài khoản không làm lẫn giỏ; giá/tồn được kiểm tra lại khi đặt. | Baseline QA lỗi badge, giỏ chưa bền vững; dev báo đã sửa badge và lưu trình duyệt, chờ QA. Đồng bộ tài khoản chưa xác nhận. |
| F09 | Đặt đơn demo và tồn | Thêm giỏ không trừ tồn; đơn hợp lệ giữ/trừ tồn có kiểm soát; hủy/hết hạn hoàn tồn một lần; không bán quá tồn, xử lý gọi lặp và rollback. | QA baseline trừ tồn khi tạo đơn pending; dev báo kiểm thử cạnh tranh/hủy/hết hạn đạt, chờ QA trên SHA đã push. 15 phút là giả định cấu hình, chưa chốt sản phẩm. |
| F10 | Thanh toán và giao hàng | UI phân biệt demo với thanh toán thật; trạng thái đơn phản ánh kết quả thật của chế độ đang dùng. | Chỉ thanh toán demo; địa chỉ, vận chuyển, đối soát và tích hợp thực chưa hoàn tất. |
| F11 | Livestream | Phạm vi hiện tại chỉ xem/phát một kênh local; quyền và phiên đa người dùng cần đặc tả riêng. | Theo kiến trúc hiện tại là local; chưa được nghiệm thu đầy đủ trong release này. |

## Luồng chính và dữ liệu

1. Khách xem feed/chợ → đăng ký hoặc đăng nhập → upload video → xem và tương tác; nội dung và tương tác phải tồn tại qua reload theo quyền tài khoản.
2. Người bán đăng nhập → tạo Kiot → tạo sản phẩm → kiểm tra listing và tồn. Ảnh/video lưu ở server, dữ liệu nghiệp vụ và tham chiếu media lưu DB theo thiết kế được triển khai.
3. Người mua thêm sản phẩm vào giỏ → điều chỉnh số lượng → đăng nhập → kiểm tra giá/tồn ở server → đặt đơn demo → xem trạng thái. Giỏ không tự trừ tồn; đặt đơn và hoàn tồn phải nhất quán khi concurrent.

## Quyết định nghiệp vụ còn mở

Thời hạn giữ tồn; gộp giỏ khách với tài khoản và đồng bộ thiết bị; các thuộc tính/kích thước và tồn theo biến thể; phạm vi sửa/xóa bình luận; kiểm duyệt nội dung; địa chỉ, vận chuyển, thanh toán và hoàn tiền thực. PM/BA làm rõ trước khi xem các chi tiết đó là yêu cầu đã chốt. Không coi bất kỳ chức năng nào hoàn thành trước khi QA xác nhận theo SHA.
