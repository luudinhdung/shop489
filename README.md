# Quản Lý Bán Hàng (Phase 1 — Local)

Ứng dụng web quản lý bán hàng đơn giản gồm 2 mảng chính:
- **Quản lý Khách hàng** (`/customers`): Lưu `Tên khách`, `SĐT`, `Địa chỉ`, `Sản phẩm mua`, `Giá tiền sản phẩm`; chọn sản phẩm từ danh mục để tự điền giá (vẫn sửa tay được), hỗ trợ 1 khách mua nhiều sản phẩm / nhiều lần, tìm kiếm & lọc nhanh.
- **Quản lý Sản phẩm** (`/products`): Giữ 2 trường cố định (`Tên sản phẩm`, `Giá bán`) và cho phép **tự thêm / sửa / sắp xếp / xóa trường tùy chỉnh ngay trên trang web** với 4 kiểu dữ liệu (`Chữ`, `Số`, `Ngày tháng`, `Danh sách chọn`), kèm tìm kiếm & lọc nhanh.

## Cách chạy Local (Phase 1)

Yêu cầu: `Node.js LTS` (đã cài đặt trên máy).

1. Đồng bộ database SQLite local (`data/local.db`):
   ```bash
   npx prisma db push
   ```
2. Khởi chạy server phát triển:
   ```bash
   npm run dev
   ```
   *(Lưu ý trên Windows PowerShell nếu bị chặn chạy script `.ps1`, bạn có thể chạy `npm.cmd run dev` hoặc dùng Command Prompt).*
3. Mở trình duyệt tại: [http://localhost:3000](http://localhost:3000)

## Lộ trình Phase 2 (Vercel + Supabase + GitHub Actions)

Cấu trúc mã nguồn đã tách sẵn tầng truy xuất dữ liệu (`src/lib/repositories/`) và dùng Prisma ORM:
- Chuyển `provider = "postgresql"` trong `prisma/schema.prisma`.
- Cấu hình `DATABASE_URL` của Supabase PostgreSQL trong biến môi trường Vercel.
- Thêm GitHub Actions workflow cho CI (lint/typecheck/build) và deploy lên Vercel.
