# Dữ liệu mẫu và lưu trữ

Dữ liệu mẫu được nhập bằng `node scripts/import-samples.mjs` qua các API đăng ký, tạo Kiot, tạo sản phẩm và đăng video. Mỗi lần chạy tạo ba tài khoản mới; không chạy lại nếu không muốn thêm bản sao. Email mẫu có dạng `sample-<mã>-<số>@example.test`, mật khẩu chỉ dùng local là `sample-local-2026`. Không sử dụng các tài khoản này trên môi trường công khai.

Nguồn video: [pha cà phê](https://www.pexels.com/video/person-making-coffee-8447249/), [máy pha cà phê](https://www.pexels.com/video/a-person-is-making-coffee-in-a-coffee-machine-4796947/), [cà phê pha tay](https://www.pexels.com/video/person-making-coffee-7121116/), [ban nhạc](https://www.pexels.com/video/a-band-performing-on-the-stage-9006139/). Ảnh từ [Pexels](https://www.pexels.com/photo/coffee-beans-894695/). Kiểm tra [giấy phép Pexels](https://www.pexels.com/license/) trước khi phân phối. Các video tải về không có track âm thanh; cần thay hoặc bổ sung âm thanh có quyền sử dụng trước khi đáp ứng yêu cầu audio.

Video kiểm thử đi kèm: Sintel trailer © Blender Foundation | durian.blender.org, [CC BY 3.0](https://creativecommons.org/licenses/by/3.0/), [nguồn W3C](https://media.w3.org/2010/05/sintel/trailer.mp4), [công bố giấy phép](https://durian.blender.org/about/). Tệp không chỉnh sửa. Đăng video kiểm thử với `node scripts/import-audio-test.mjs`; mỗi lần chạy tạo một tài khoản và bài mới. Không commit tệp `demo.mp4` cũ vì chưa xác minh được nguồn.

PostgreSQL lưu tài khoản, Kiot, sản phẩm, mô tả, bài đăng và khóa media; tệp được lưu ở volume `media_data`. `postgres_data` và `media_data` tồn tại qua restart/rebuild trên cùng máy, nhưng image không chứa dữ liệu đó. Chuyển máy cần sao lưu nhất quán database và toàn bộ media volume rồi khôi phục cả hai; chỉ copy source hoặc image sẽ không chuyển dữ liệu. Chưa có quy trình backup/restore tự động được kiểm thử. Không xóa volume khi cập nhật.

Feed hiện sắp xếp mới nhất theo `(created_at, id)`, có cursor; chưa ghi lượt xem, lượt thích hay thời gian xem nên chưa thể xếp hạng cá nhân hóa. Cần xây dựng hệ thống sự kiện và chính sách riêng trước khi dùng các tín hiệu tương tác để đề xuất.
