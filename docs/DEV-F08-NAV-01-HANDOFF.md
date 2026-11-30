# Developer handoff — F08-NAV-01

Trạng thái: chờ CTO review và Founder merge qua PR; chưa phải QA pass.

## Phạm vi

- Với giỏ có số lượng dương, badge sidebar `Giỏ hàng` dùng cùng tổng `quantity` với header.
- Badge cập nhật theo cart state hiện hành sau thêm, tăng, giảm, xóa, reload và đổi phiên.
- Chỉ sửa hiển thị số dương. Hành vi số 0, quy tắc a11y chi tiết và chính sách guest merge không thuộc fix này.

## Thay đổi

- Tính `cartQuantity` một lần trong `App` từ cart state hiện hành.
- Header dùng giá trị này và cập nhật aria label khi số lượng dương.
- Sidebar hiển thị badge khi `cartQuantity > 0`; không tạo badge số 0.
- Không thay đổi API, schema, DB, session, checkout, tồn kho hoặc dữ liệu local.

## Kiểm thử developer

- `docker build --tag duet-web-f08-nav-01 frontend`: PASS.
- Build chạy `tsc --noEmit` và `vite build`: PASS.
- Vite output: 34 modules transformed; production bundle generated.
- Chưa chạy E2E runtime trên QA `18082`; cần DevOps bàn giao build đúng PR/SHA và QA retest các ca NAV-2PLUS1, tăng/giảm/xóa, reload và đổi phiên.

## Giới hạn

- Không kết luận QA pass, Founder acceptance hoặc release readiness từ build developer.
- Không xử lý số 0, screen-reader announcement policy hoặc responsive/a11y proposal chưa được duyệt.
- Không thay đổi cart persistence/isolation backend; các rủi ro F08 khác tiếp tục theo tracker.
