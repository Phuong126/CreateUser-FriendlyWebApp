# Backend NutriMate (chatbot)

Bản web trên figma.site chỉ là file tĩnh, nên backend chatbot được deploy riêng.
Backend chỉ làm một việc: giữ khóa Gemini và chuyển tiếp câu hỏi. Không có cơ sở dữ liệu,
không lưu hồ sơ hay nội dung chat.

## Chạy trên máy

```bash
cd server
cp .env.example .env      # rồi điền GEMINI_API_KEY
pnpm dev                  # http://localhost:8787/api/chat (cần Node 22.18+)
```

Ở thư mục gốc, tạo file `.env.local` có dòng `VITE_CHAT_API_URL=http://localhost:8787/api/chat`
rồi chạy `pnpm dev` để web gọi backend trên máy.

## Deploy lên Vercel

1. Vercel → Add New Project → chọn repo này → **Root Directory = `server`**.
2. Thêm biến môi trường: `GEMINI_API_KEY`, `ALLOWED_ORIGIN=https://azul-crit-24997049.figma.site`
   (thêm `GEMINI_MODEL` nếu muốn đổi model).
3. Deploy. Địa chỉ API sẽ là `https://<tên-dự-án>.vercel.app/api/chat`.
4. Dán địa chỉ đó vào `CHAT_API_URL` trong `src/api/chat.ts` (hoặc biến `VITE_CHAT_API_URL`), rồi publish lại web.

## Bảo mật

- Khóa API chỉ nằm trong biến môi trường của server; file `.env` không lên GitHub.
- CORS chỉ cho phép các web trong `ALLOWED_ORIGIN` và localhost.
- Giới hạn 10 câu hỏi/phút cho mỗi IP; kiểm tra kiểu và độ dài dữ liệu gửi lên.
- Web chỉ gửi dị ứng, bệnh lý và tổng calo — không gửi tên, tuổi hay số điện thoại.
