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
- Reading bài báo thật: [OneStopQA](https://github.com/berzak/onestop-qa) (CC BY-SA 4.0), dựa trên OneStopEnglish; `tools/data/osqa.json` giữ nguyên giấy phép CC BY-SA 4.0
- Listening truyện: LibriVox đọc *The Aesop for Children*, *Fifty Famous Stories Retold* (public domain), phát từ archive.org; lời truyện: Project Gutenberg
- Listening câu ngắn: audio Tatoeba, giấy phép ghi theo từng câu. **Phần lớn là CC BY-NC-ND 3.0 (CK): không dùng cho mục đích thương mại.** Nếu bán app thì phải bỏ các câu có NC trong `tools/data/tato.json`
- Câu song ngữ Giao tiếp: Tatoeba.org (CC BY 2.0 FR), qua ManyThings.org, kèm mã câu gốc
- Phiên âm: chuyển từ CMU Pronouncing Dictionary
