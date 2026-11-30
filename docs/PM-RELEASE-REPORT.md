# DUET — Báo cáo quản lý release

Cập nhật: 30/11/2026. Nguồn: [báo cáo QA](QA-2026-11-30.md), [phân tích khoảng cách sản phẩm](PRODUCT-GAP-ANALYSIS.md), yêu cầu của chủ dự án và cập nhật từ phiên developer. Đây là báo cáo tiến độ, không phải chứng nhận nghiệm thu.

## Mục tiêu release

Ứng dụng mở rõ ràng, dễ sử dụng; các điều khiển hiển thị phải có hành động và phản hồi phù hợp. Người dùng có thể đăng ký, đăng nhập, đăng và xem video có âm thanh, tương tác video, mở Kiot, đăng sản phẩm và sử dụng giỏ hàng. Dữ liệu phải được lưu phù hợp ở database hoặc server. Tham khảo giao diện và luồng công khai của 9MUA, cùng nghiệp vụ thương mại điện tử phổ biến; không coi hành vi nội bộ chưa xác minh của các sản phẩm tham khảo là đặc tả.

## Tình hình theo chức năng

| Chức năng | Bằng chứng và tình trạng | Việc còn lại / tiêu chí nghiệm thu |
| --- | --- | --- |
| Tài khoản email | QA tạo được tài khoản qua giao diện. | Kiểm tra đăng nhập, đăng xuất, sai mật khẩu, email trùng, phiên và phân quyền. |
| Google, Zalo, Facebook | Có giao diện và code hỗ trợ; QA chưa cấu hình hoặc kiểm thử đăng nhập thực. | Nút gọi backend và chuyển đến nhà cung cấp khi cấu hình hợp lệ; kiểm tra callback, lỗi và đăng nhập thực. Cần cấu hình ứng dụng, credentials và callback của từng nhà cung cấp. |
| Đăng video | QA đăng được hai video mẫu. | Kiểm tra định dạng, dung lượng, chất lượng, lưu trữ, lỗi upload và phát lại. |
| Âm thanh video — AUDIO-01 | Chủ dự án phản ánh nút bật/tắt tiếng không hoạt động hoặc không nghe thấy tiếng; chưa xác định nguyên nhân. | Developer điều tra và sửa khẩn. QA dùng video xác nhận có audio để kiểm tra nghe thực tế, bật/tắt, autoplay và desktop/mobile; phân biệt lỗi nguồn video với lỗi ứng dụng. |
| Thích, bình luận, lưu, chia sẻ | QA ghi nhận thích/bình luận/lưu chưa khả dụng; chia sẻ chưa dẫn tới video cụ thể. | Developer triển khai có lưu dữ liệu, phân quyền, hủy thao tác, reload và link đúng video; QA kiểm thử người đăng nhập và khách. |
| Kiot và sản phẩm | QA tạo được Kiot và hai sản phẩm có ảnh thử; ảnh thử chưa phản ánh sản phẩm thực. | Hoàn thiện thông tin shop, ảnh và nội dung sản phẩm, kích thước/biến thể phù hợp, số lượng, listing và quản lý; kiểm thử lưu dữ liệu và quyền người bán. |
| Giỏ hàng | QA thấy hai đơn vị cùng sản phẩm nhưng huy hiệu hiển thị 1. Developer báo đã sửa đếm tổng đơn vị và lưu trên trình duyệt; chưa có kết quả QA retest. | Kiểm tra thêm/tăng/giảm/xóa, nhiều sản phẩm, reload, tổng tiền và tồn/giá thay đổi. Đảm bảo giỏ theo đúng tài khoản, không lẫn người dùng; xác minh lưu server/đồng bộ nếu triển khai. |
| Tồn kho và đơn | QA xác nhận thêm giỏ không trừ tồn; tạo đơn PENDING trừ tồn. Bản QA chưa có hủy/hết hạn hoàn tồn. Developer đang triển khai giữ tồn; đề xuất mặc định 15 phút, có cấu hình, là giả định cần kiểm chứng. | Kiểm thử hàng cuối có hai người mua, rollback, hủy/hết hạn và hoàn tồn đúng một lần, gọi lặp và chuyển trạng thái. |
| Thanh toán, giao hàng | Đơn QR hiện chỉ là demo; thiếu địa chỉ, vận chuyển và thanh toán thực. | Cần thiết kế, tích hợp và kiểm thử riêng trước giao dịch thật; không tuyên bố đã hoàn thành chỉ vì demo chạy. |
| Khám phá chợ | Có tìm kiếm sản phẩm/Kiot; QA ghi nhận danh mục, lọc và trang chi tiết chưa hoàn chỉnh. | Triển khai và kiểm thử danh mục, lọc, chi tiết sản phẩm/Kiot, responsive và các thao tác hiển thị. |

## Quản lý công việc và nghiệm thu

- **Developer:** sửa AUDIO-01 và triển khai các hạng mục theo yêu cầu; build, tự kiểm thử và báo phiên bản, kết quả, hạn chế cho PM.
- **QA/BA:** tái hiện lỗi, chuẩn bị kịch bản và tiêu chí nghiệm thu; kiểm thử độc lập trên bản build developer bàn giao, ghi bằng chứng và mở lại lỗi nếu chưa đạt.
- **PM:** đối chiếu yêu cầu với kết quả, ưu tiên và giao lại đúng nhóm; chỉ chuyển trạng thái sang hoàn thành sau khi QA xác nhận. Product Owner và BA hiện được gộp trong vai trò phối hợp; khi có điều kiện có thể tách trách nhiệm quyết định sản phẩm và phân tích nghiệp vụ.
- **Luồng xử lý:** phát hiện → ghi lỗi/ưu tiên → developer sửa và tự kiểm thử → bàn giao bản build → QA retest → PM tổng hợp. Nếu chưa đạt, trả lại developer kèm bước tái hiện.

## Điều kiện release và việc cần làm rõ

Release chức năng chỉ được đề xuất nghiệm thu khi các luồng mục tiêu chạy đầu-cuối, không còn lỗi nghiêm trọng chưa xử lý, QA có kết quả kiểm thử và các giới hạn được báo rõ. Đăng nhập OAuth thực phụ thuộc cấu hình nhà cung cấp. Giao dịch thương mại thực còn phụ thuộc quyết định nghiệp vụ, địa chỉ/giao vận, cổng thanh toán, bảo mật và vận hành; hiện chưa có căn cứ xác nhận sẵn sàng production.

Các quyết định cần được làm rõ khi thiết kế: chính sách kích thước/biến thể và tồn theo biến thể; thời hạn giữ hàng; đồng bộ và gộp giỏ khách với tài khoản; phạm vi giao hàng và thanh toán thật. Quy tắc mặc định do developer đề xuất phải được ghi rõ và kiểm thử, không tự nhận là quy tắc của 9MUA, TikTok Shop hay Shopee.

## Lịch sử cập nhật

- 30/11/2026: Giao developer xử lý các phát hiện QA và yêu cầu release; giao QA tái hiện AUDIO-01, chuẩn bị kịch bản và chờ bản build để retest. Chưa nhận kết quả nghiệm thu bản sửa.
