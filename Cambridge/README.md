# Đề thi Cambridge (dùng nội bộ)

Cấu trúc sau khi xử lý (`tools/cam_*.py`):

```
Cambridge/
  index.json                      ← app đọc file này để biết có sách/test nào
  answers.json                    ← (bạn bổ sung) đáp án để app tự chấm
  Cam N/
    pdf/Cam N - Full book.pdf     ← nguyên cuốn sách
    pdf/Listening/Test X.pdf      ← chỉ các trang Listening của Test X (đã thêm lớp chữ OCR để bôi đen dịch)
    pdf/Reading/Test X.pdf        ← chỉ các trang Reading của Test X
    pdf/Answer keys - ….pdf       ← file đáp án đi kèm gói (nếu có)
    audio/Test X/Part Y.mp3       ← audio theo test/part ("Full test.mp3" nếu CD gốc là 1 file/test)
```

## Thêm đáp án

Tạo/sửa `Cambridge/answers.json` theo mẫu (mỗi mảng đúng 40 phần tử, theo thứ tự câu 1→40;
nhiều đáp án chấp nhận thì ngăn bằng `/`, phần không bắt buộc để trong ngoặc):

```json
{
  "5": {
    "1": { "L": ["Whale Watch Experience", "2 days", "..."], "R": ["TRUE", "NOT GIVEN", "..."] }
  }
}
```

Sau đó chạy `python3 tools/build.py` để đóng gói lại app (hoặc mở app qua `python3 tools/serve.py`, app tự đọc file mới).
Bạn cũng có thể dán đáp án ngay trong phòng thi sau khi nộp bài (lưu trong trình duyệt).

## Thêm sách mới

Bỏ file nén/PDF/audio vào `Cambridge/Cam N/`, rồi chạy:

```
python3 tools/cam_extract.py Cambridge WORK
python3 tools/cam_scan.py WORK
python3 tools/cam_classify.py WORK
python3 tools/cam_organize.py WORK Cambridge "Cam N"
python3 tools/build.py
```
