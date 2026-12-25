# Nội dung số hoá từ bộ Cambridge IELTS (dùng trong app)

Nguồn: bộ sách **Cambridge IELTS 1–21** (Cambridge University Press) có sẵn trong thư mục `Cambridge/`.
Đây là đề thi thật đã ra, không phải nội dung tự soạn. Bản quyền vẫn thuộc Cambridge University Press.

## 1. Speaking: `tools/data/cam_speaking.json` (66 đề)
- Lấy từ `Cam N/pdf/Speaking/Test X.pdf` (Cam 3–21). Không lấy Cam 1 vì sách cũ dùng dạng nhập vai khác hẳn đề hiện nay; bỏ Cam 15 Test 2 vì cue card trùng Cam 14 Test 4.
- Mỗi đề gồm: Part 1 (chủ đề + 3–5 câu), Part 2 (cue card + gạch đầu dòng), Part 3 (2–3 chủ đề thảo luận).
- Tổng cộng 263 câu Part 1, 66 cue card, 422 câu Part 3.
- Cue card Part 2 được rà và nhập tay theo đúng sách (bỏ phần chữ hướng dẫn bên lề bị lẫn vào khi tách chữ).

## 2. Writing: `tools/data/cam_wmodel.json` (79 bài)
- Lấy từ phần *Sample answers / Model answers* cuối các file `Full book.pdf` (Cam 1, 2, 3, 5, 7, 8, 9, 13, 15, 16, 18, 19, 21). Trang nào là ảnh scan thì dùng tesseract để đọc chữ.
- 56 bài thí sinh thật (có band 4.0–8.0 và nhận xét nguyên văn của giám khảo), 23 bài mẫu do giám khảo viết (Cam 18 kèm nhận xét).
- **Đã loại bỏ** 30 bài vì máy quét đọc chữ viết tay không chuẩn (Cam 12 toàn bộ, phần lớn Cam 7–9). Lý do: lỗi do quét sẽ lẫn với lỗi thật của thí sinh, dễ khiến người học hiểu sai.
- Cam 4, 10, 11, 14, 17, 20 trong kho không có phần bài mẫu.

Script tạo dữ liệu nằm trong scratchpad của phiên làm việc. Muốn sửa thì sửa trực tiếp file JSON rồi chạy lại `python3 tools/build.py`.
