# Backend NutriMate (chatbot) và deploy lên Vercel

Web và chatbot deploy chung **một dự án Vercel**, cùng một địa chỉ:

- Web: Vite build từ thư mục gốc ra `dist/`.
- Chatbot: hàm serverless `api/chat.ts` ở thư mục gốc → `https://<tên-dự-án>.vercel.app/api/chat`.
  Nó chỉ giữ khóa Gemini và chuyển tiếp câu hỏi; không có cơ sở dữ liệu, không lưu hồ sơ hay nội dung chat.

Mỗi lần đẩy code lên nhánh `main`, Vercel tự build và cập nhật web. Nhánh khác (VD `fullstack`) có link xem trước riêng.

## Deploy lần đầu (khoảng 5 phút)

1. Vào https://vercel.com, đăng nhập bằng tài khoản GitHub.
2. **Add New… → Project** → chọn repo `CreateUser-FriendlyWebApp` → **Import**.
3. Giữ nguyên cấu hình (Vercel đọc `vercel.json`: Framework Vite, Root Directory `./`).
4. Mở **Environment Variables**, thêm `GEMINI_API_KEY` = khóa lấy ở https://aistudio.google.com/apikey.
5. Bấm **Deploy**. Xong sẽ có địa chỉ dạng `https://createuser-friendly-web-app.vercel.app`.

Không cần sửa `src/api/chat.ts`: web trên Vercel tự gọi `/api/chat`.
Bản trong Figma Make (figma.site) không có backend nên chatbot báo "chưa kết nối"; phần NLP trên máy vẫn chạy.

## Chạy thử trên máy

```bash
cd server
cp .env.example .env      # rồi điền GEMINI_API_KEY
pnpm dev                  # http://localhost:8787/api/chat (cần Node 22.18+)
```

Ở thư mục gốc, tạo `.env.local` có dòng `VITE_CHAT_API_URL=http://localhost:8787/api/chat`, rồi `pnpm dev`.

## Bảo mật

- Khóa API chỉ nằm trong biến môi trường; file `.env` không lên GitHub.
- API chỉ nhận yêu cầu từ chính web (cùng địa chỉ), các web trong `ALLOWED_ORIGIN` và localhost.
- Giới hạn 10 câu hỏi/phút cho mỗi IP; kiểm tra kiểu và độ dài dữ liệu gửi lên.
- Web chỉ gửi dị ứng, bệnh lý và tổng calo — không gửi tên, tuổi hay số điện thoại.
