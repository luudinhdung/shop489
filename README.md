# Quản Lý Bán Hàng (`shop489`)

Ứng dụng web quản lý bán hàng gọn nhẹ xây dựng bằng **Next.js 16 (App Router, TypeScript) + Tailwind CSS + Prisma + Supabase PostgreSQL**:

- **Quản lý Khách hàng (`/customers`):** Đầy đủ 5 trường (`Tên khách`, `SĐT`, `Địa chỉ`, `Sản phẩm mua`, `Giá tiền sản phẩm`), chọn sản phẩm từ danh mục để tự điền giá (vẫn sửa tay được), hỗ trợ 1 khách mua nhiều sản phẩm / nhiều lần, nút **Mua thêm** nhanh, tìm kiếm không dấu & lọc theo sản phẩm.
- **Quản lý Sản phẩm (`/products`):** Giữ 2 trường cố định (`Tên sản phẩm`, `Giá bán`) và cho phép **tự thêm / sửa tên / sắp xếp / xóa trường tùy chỉnh ngay trên trang web** với 4 kiểu dữ liệu (`Chữ`, `Số`, `Ngày tháng`, `Danh sách chọn`), kèm tìm kiếm không dấu & bộ lọc tự động.

---

## Triển khai Phase 2 (Supabase + Vercel + GitHub Actions)

### 1. Thông tin Supabase Database (`shop489`)
- **Project Ref:** `ckxlmgdjqlyzvvhhrtxs`
- **Region:** `ap-southeast-1` (Singapore)
- **Trang lấy chuỗi kết nối:** https://supabase.com/dashboard/project/ckxlmgdjqlyzvvhhrtxs?showConnect=true (chọn tab **ORMs -> Prisma**)

> Toàn bộ 4 bảng (`product_fields`, `products`, `customers`, `customer_purchases`) và cấu hình bảo mật **Row Level Security (RLS)** đã được khởi tạo sẵn trên Supabase `shop489`.

### 2. Biến môi trường cần cấu hình trên Vercel
Trong màn hình **New Project** (hoặc **Settings -> Environment Variables**) của dự án `shop489` trên Vercel, thêm 2 biến:
- `DATABASE_URL`: chuỗi **Transaction Pooler** (cổng `6543`, có `?pgbouncer=true`)
- `DIRECT_URL`: chuỗi **Direct / Session Pooler** (cổng `5432`)

*(Bản build Vercel dùng lệnh mặc định `npm run build`, đã tự động chạy `prisma generate && next build`).*

### 3. GitHub Actions đã tích hợp sẵn
- `.github/workflows/ci.yml`: Tự động chạy `prisma generate`, `tsc --noEmit`, `eslint`, `next build` mỗi khi push/PR lên nhánh `main`.
- `.github/workflows/supabase-keep-alive.yml`: Tự động ping `/api/health` mỗi **3 ngày** để Supabase Free không bị tự tạm dừng sau 7 ngày không hoạt động.
  - Sau khi deploy xong trên Vercel, vào GitHub Repo -> **Settings -> Secrets and variables -> Actions -> Variables** -> thêm biến `APP_URL` = link web Vercel của bạn (VD: `https://shop489.vercel.app`).

---

## Chạy Local (kết nối Supabase)

1. Copy `.env.example` sang `.env` và điền mật khẩu DB Supabase `shop489`.
2. Khởi chạy:
   ```bash
   npm run dev
   ```
   *(Trên Windows PowerShell nếu bị chặn script `.ps1`, dùng `npm.cmd run dev`).*
