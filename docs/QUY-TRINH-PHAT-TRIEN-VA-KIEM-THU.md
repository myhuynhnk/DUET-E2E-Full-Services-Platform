# Quy trình phát triển và kiểm thử DUET

Ngày 30/11/2026 · Giai đoạn: development. Repository: https://github.com/myhuynhnk/DUET-E2E-Full-Services-Platform. Tài liệu mô tả quy trình mục tiêu; trạng thái nhánh thực tế phải xác minh trên GitHub.

## Sơ đồ luồng công việc

```mermaid
flowchart TD
    A[Boss nêu mục tiêu] --> B[PM và BA làm rõ yêu cầu, tiêu chí nghiệm thu]
    B --> C[PM ưu tiên và giao task]
    C --> D[Developer triển khai và tự kiểm thử]
    D --> E[Review, commit và push lên developer]
    E --> F[Chọn commit SHA và bàn giao QA]
    F --> G[Cập nhật QA-testing tới commit đã chọn]
    G --> H[QA build và test đúng SHA, ghi bằng chứng]
    H --> I{Đạt tiêu chí?}
    I -- Không --> J[Ghi lỗi, giao developer sửa]
    J --> D
    I -- Có --> K[PM tổng hợp, báo boss kết quả và phần còn thiếu]
    K --> L[Chờ quyết định giai đoạn release sau]
    L -. Khi được cho phép trong tương lai .-> M[Quy trình duyệt production riêng]
```

## Vai trò và nhánh

| Vai trò / nhánh | Trách nhiệm |
| --- | --- |
| PM | Quản lý yêu cầu, ưu tiên, tiến độ, rủi ro và bàn giao; tổng hợp báo cáo cho boss. |
| BA / Product | Làm rõ luồng người dùng, quy tắc nghiệp vụ, tiêu chí nghiệm thu và quyết định còn thiếu. Hiện có thể phối hợp cùng PM và QA, sau này tách vai trò. |
| Developer / `developer` | Code, tự test, review, commit và push đầy đủ code cùng tài liệu phù hợp. Với công việc độc lập nên tạo `feature/<ten-task>` hoặc `fix/<ten-loi>` từ `developer`, rồi đưa về `developer` qua pull request. |
| QA / `QA-testing` | Kiểm thử bản đã được bàn giao, ghi chính xác SHA, môi trường, kết quả và bằng chứng; báo lỗi cho PM và developer. Nhánh là mốc test, không đồng nghĩa với môi trường test độc lập. |
| `production` | Tạo sẵn để dành; không đưa code mới vào, không merge và không triển khai trong giai đoạn hiện tại. |

Không chuyển nhánh trong cùng một thư mục khi nhóm khác đang chỉnh sửa. Dùng clone hoặc worktree riêng cho QA khi Git đã sẵn sàng, với database và media test tách biệt. Không reset hoặc xóa dữ liệu người dùng hiện có.

## Từ task đến kết quả

1. PM ghi task: mục tiêu, vai trò người dùng, phạm vi, mức ưu tiên, điều kiện nghiệm thu, phụ thuộc và người phụ trách. Các giả định cần xác minh phải được ghi rõ.
2. Developer thực hiện và chạy kiểm thử phù hợp, bao gồm build và các kiểm thử liên quan; kiểm tra thay đổi, không đưa secrets, `.env`, dữ liệu cá nhân hoặc media chưa có quyền vào Git. Commit và push đầy đủ lên `developer`, thông báo SHA, nội dung, cách chạy, kết quả và hạn chế.
3. Người phụ trách cập nhật `QA-testing` từ đúng SHA đã bàn giao bằng PR hoặc fast-forward sau khi kiểm tra lịch sử; không force-push. Nếu nhánh đã phân kỳ, dừng và xử lý có review, không ghi đè. QA checkout SHA chính xác trong workspace riêng và xác nhận `git rev-parse HEAD` trước khi test.
4. QA test kịch bản, hồi quy phần liên quan và ghi môi trường, SHA, bước thực hiện, kết quả mong đợi/thực tế, bằng chứng và mức độ nghiêm trọng. Nếu lỗi: mở hoặc cập nhật issue, gửi developer; bản sửa phải có SHA mới và retest.
5. PM chỉ đánh dấu đạt sau khi QA xác nhận. Tổng hợp việc đã hoàn thành, chưa hoàn thành, vấn đề đang mở và phụ thuộc vào báo cáo release.

## Điều kiện bàn giao và giới hạn

- Trước QA: code được push, build và kiểm thử liên quan có kết quả, có SHA và hướng dẫn, môi trường test sẵn sàng, không có bí mật trong commit.
- Trước nghiệm thu release: kịch bản bắt buộc đạt, lỗi nghiêm trọng được xử lý hoặc được boss chấp nhận rõ ràng, tài liệu và giới hạn được cập nhật. OAuth thật cần cấu hình provider; thanh toán hiện là demo.
- Trong tương lai trước production: cần môi trường staging, kiểm thử bảo mật và hiệu năng, backup/khôi phục, giám sát, kế hoạch rollback, phê duyệt release và bảo vệ nhánh. Đây là kế hoạch, chưa phải cấu hình đã được áp dụng và chưa cho phép triển khai.

## Tài liệu liên quan

- [Báo cáo PM và phạm vi release](PM-RELEASE-REPORT.md)
- [Báo cáo QA và kịch bản](QA-2026-11-30.md)
- [Phân tích khoảng cách sản phẩm](PRODUCT-GAP-ANALYSIS.md)
- [Kiến trúc](ARCHITECTURE.md)
