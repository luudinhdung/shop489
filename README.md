# Quản Lý Bán Hàng (`shop489`)

Ứng dụng web quản lý bán hàng gọn nhẹ xây dựng bằng **Next.js 16 (App Router, TypeScript) + Tailwind CSS + Supabase (`@supabase/supabase-js`)**:

- **Quản lý Khách hàng (`/customers`):** Đầy đủ 5 trường (`Tên khách`, `SĐT`, `Địa chỉ`, `Sản phẩm mua`, `Giá tiền sản phẩm`), chọn sản phẩm từ danh mục để tự điền giá (vẫn sửa tay được), hỗ trợ 1 khách mua nhiều sản phẩm / nhiều lần, nút **Mua thêm** nhanh, tìm kiếm không dấu & lọc theo sản phẩm.
- **Quản lý Sản phẩm (`/products`):** Giữ 2 trường cố định (`Tên sản phẩm`, `Giá bán`) và cho phép **tự thêm / sửa tên / sắp xếp / xóa trường tùy chỉnh ngay trên trang web** với 4 kiểu dữ liệu (`Chữ`, `Số`, `Ngày tháng`, `Danh sách chọn`), kèm tìm kiếm không dấu & bộ lọc tự động.

---

## Hạ tầng triển khai (tương tự `KIOTVIET`)

- **Database:** Supabase Project `shop489` (`ckxlmgdjqlyzvvhhrtxs`, khu vực Singapore `ap-southeast-1`) kết nối trực tiếp qua `@supabase/supabase-js` bằng **Supabase URL + Publishable Key** cấu hình tại `src/lib/supabase.ts` — **không cần Prisma hay biến `DATABASE_URL` / mật khẩu Postgres**.
- **Hosting (Vercel):** Cấu hình sẵn `vercel.json` — chỉ cần push lên nhánh `main` là Vercel tự build & deploy ngay, không bắt buộc cài thêm biến môi trường.
- **GitHub Actions:**
  - `.github/workflows/ci-deploy.yml`: Tự động kiểm tra code (`tsc`, `eslint`, `next build`), deploy trực tiếp qua Vercel CLI (nếu có thêm 3 secret `VERCEL_TOKEN`, `VERCEL_ORG_ID`, `VERCEL_PROJECT_ID`) và hiển thị bảng theo dõi tiến trình + kiểm tra `/api/health`.
  - `.github/workflows/supabase-keep-alive.yml`: Tự động ping giữ Supabase Free luôn hoạt động mỗi 3 ngày (chạy ngay mà không cần cài thêm secret).

---

## Chạy Local

```bash
npm install
npm run dev
```

*(Trên Windows PowerShell nếu bị chặn script `.ps1`, dùng `npm.cmd run dev`).*
Mở trình duyệt tại: http://localhost:3000
