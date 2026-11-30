# Step 3 · Chạy và test trên Windows

## 1. Giải nén và mở VS Code

1. Tải ZIP từ box Step 2. Trong File Explorer, nhấp phải → **Extract All**.
2. Mở Docker Desktop và đợi Engine báo đang chạy.
3. Trong VS Code, vào **File → Open Folder…** và chọn thư mục `duet` chứa file `compose.yaml`.
4. Chọn **Terminal → New Terminal**. Dùng PowerShell hoặc Command Prompt.

## 2. Build và mở ứng dụng

Các lệnh dưới đây chạy được trong cả PowerShell lẫn CMD:

```powershell
docker compose config --quiet
docker compose up -d --build
docker compose ps
docker compose logs --tail 100 api
```

Lần đầu cần internet để tải image, Maven và npm dependencies. Đợi API log dòng `Started DuetApplication`, rồi mở http://localhost:8080. Có thể chạy foreground bằng `docker compose up --build` nếu muốn xem log trực tiếp. Để chỉ dừng hoặc chạy lại, dùng `docker compose stop` và `docker compose up -d`. Dữ liệu vẫn nằm trong các volume khi chạy `docker compose down` thông thường.

Nếu cổng 8080 đã được dùng, đổi cổng ngoài trong `compose.yaml` thành `127.0.0.1:8081:80`, chạy lại Compose, rồi mở http://localhost:8081. Nếu bật Google, sửa cả callback cho khớp cổng mới.

## 3. Test trên giao diện

1. Mở **Video** và nhấn Play trên video mẫu.
2. Vào **Đăng bài → Tạo tài khoản mới**. Dùng email thử, ví dụ `demo@example.test`, và mật khẩu thử từ 8 ký tự.
3. Trong **Đăng bài**, mở một Kiot, rồi thêm sản phẩm có giá, tồn kho và ảnh JPEG/PNG tùy chọn.
4. Đăng video. Dùng file `backend/src/main/resources/sintel-trailer.mp4` (nguồn và giấy phép trong SAMPLE-DATA.md) hoặc video MP4 có quyền sử dụng dưới 50 MB. Chọn sản phẩm vừa tạo để gắn vào bài.
5. Về **Video**, kiểm tra bài mới lên đầu. Bấm nút sản phẩm, chỉnh số lượng trong **Giỏ hàng**, chọn QR demo hoặc MoMo demo, rồi đặt đơn.
6. Vào **Đơn hàng**, kiểm tra số tiền, snapshot sản phẩm và trạng thái `PENDING`. Nhấn **Mô phỏng đã thanh toán** và xác nhận đơn chuyển `PAID`.
7. Đăng xuất, đăng nhập lại, kiểm tra đơn còn trong tài khoản. Tạo tài khoản khác để thử danh sách đơn độc lập.

## 4. Mở DB và xem file thực tế

```powershell
docker compose exec db psql -U duet -d duet
```

Trong `psql`:

```sql
\dt
SELECT id, email, display_name FROM accounts;
SELECT * FROM kiosks;
SELECT id, name, price, stock, image_key FROM products;
SELECT id, caption, video_key, product_id, created_at FROM posts ORDER BY created_at DESC;
SELECT id, total, payment_method, status, created_at FROM orders ORDER BY created_at DESC;
SELECT order_id, product_name, quantity, unit_price FROM order_items;
\q
```

`posts.video_key` và `products.image_key` là tên tệp trong volume. Mở trực tiếp ở `http://localhost:8080/media/<key>` hoặc copy ra máy:

```powershell
docker compose exec api ls -lh /data/media
mkdir inspect
docker compose cp api:/data/media/. ./inspect
docker volume ls
```

Mở thư mục `inspect` trong VS Code hoặc File Explorer. Volume mặc định là `duet_media_data` và `duet_postgres_data`. Trên Docker Desktop, volume nằm trong môi trường Linux của Docker.

## 5. Thử live thật ở local

Trong OBS Studio chọn **Settings → Stream → Service: Custom**. Điền **Server** là `rtmp://localhost:1935/duet` và để **Stream Key** trống. Chọn encoder H.264, thêm nguồn camera hoặc màn hình và nhấn **Start Streaming**. Về web → **Live** → **Kết nối lại**. HLS cần vài giây để có segment đầu. Kiểm tra `docker compose logs --tail 100 stream` nếu OBS báo kết nối lỗi.

## 6. Google hoặc Zalo

Email/password dùng được ngay. Để thêm OAuth, sao chép `.env.example` thành `.env` trong thư mục gốc:

```powershell
Copy-Item .env.example .env
```

CMD dùng `copy .env.example .env`. Với Google, đặt `SPRING_PROFILES_ACTIVE=google`, điền client ID và secret, đăng ký callback `http://localhost:8080/login/oauth2/code/google`. Với Zalo, điền app ID, app secret và callback kết thúc bằng `/api/auth/zalo/callback` theo domain/callback mà ứng dụng Zalo cho phép. Bắt đầu từ đúng origin callback để trình duyệt gửi cùng session khi quay lại. Chạy `docker compose up -d` để nạp biến môi trường. Nút đăng nhập liên quan sẽ hiện ở trang đăng nhập khi cấu hình được bật.

## 7. Kiểm tra tự động

Docker Desktop và Compose đang chạy:

```powershell
docker run --rm --network duet_default -v "${PWD}:/work:ro" -w /work node:22-alpine node scripts/smoke.mjs http://web
```

Trong CMD dùng `"%cd%:/work:ro"` thay cho mount ở trên. Script tạo hai tài khoản và dữ liệu thử mới mỗi lần chạy. Nó kiểm tra đọc media bằng Range, duplicate checkout, giới hạn tồn kho, xác nhận thanh toán demo và cách ly đơn theo tài khoản.
