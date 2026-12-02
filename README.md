# ☯️ IELTS Tu Tiên (3.5 → 7.5)

Mở **`ielts-tu-tien.html`** bằng Chrome/Edge/Safari. Một file duy nhất, không cần cài gì. Tiến độ lưu trong trình duyệt.

- 🏯 Hệ thống tu tiên: Luyện Khí → Trúc Cơ → Kim Đan → Nguyên Anh → Hóa Thần → Phi Thăng (9 tầng mỗi cảnh giới, bình cảnh, lôi kiếp, linh thạch, tâm ma)
- 📖 Reading: Tàng Thư Các (truyện gốc dễ + 7 tiểu thuyết tình yêu kinh điển bản gốc, có audio người thật đọc từng chương), bôi đen để xem nghĩa tiếng Việt; IELTS Reading Test
- 🎧 Listening · 🗣️ Speaking · ✍️ Writing · 📝 Mock Test: task khó mở theo cảnh giới, có thêm chế độ 📗 Cambridge phòng thi thật (tự quét file trong thư mục Cambridge, build auto extract .rar/.7z.* nếu có 7z, Reading hiển thị panel tương tác passage + câu hỏi tick đáp án)
- 📚 Vocabulary: 372 từ theo cảnh giới & chủ đề IELTS, có IPA, loại từ, họ từ, cụm hay gặp, ví dụ
- 💬 Giao tiếp: ~3.000 câu song ngữ theo 12 chủ đề đời thường

## Build
```
python3 tools/build_assets.py <thư mục chứa vie.txt & cmudict.dict>   # cần mạng (LibriVox metadata)
python3 tools/build.py                                               # src/app.html + assets → ielts-tu-tien.html
```

## Nguồn & giấy phép
- Truyện kinh điển: văn bản public domain (Project Gutenberg, qua bản mirror GITenberg)
- Audio đọc truyện: LibriVox (public domain), phát trực tiếp từ archive.org
- Câu song ngữ Giao tiếp: Tatoeba.org (CC BY 2.0 FR), qua ManyThings.org, kèm mã câu gốc
- Phiên âm: chuyển từ CMU Pronouncing Dictionary
