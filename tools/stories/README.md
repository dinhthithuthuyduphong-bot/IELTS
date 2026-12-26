Tạo `tools/data/stories.json` (truyện LibriVox có mốc thời gian từng câu). Đặt cạnh các script rồi chạy lần lượt:
- `aesop.txt`, `fifty.txt`: Project Gutenberg #19994, #18442
- `aesopforchildren_1308_librivox.json`, `fifty_famous_stories_lc_librivox.json`: `https://archive.org/metadata/<id>`
- `au/`: các file `*_64kb.mp3` của hai bộ trên; `pylib/`: `pip install --target pylib pocketsphinx`; cần `ffmpeg`
1. `python3 align.py` nhận dạng lời đọc, khớp với chữ (ra `al/`)
2. `python3 mk.py` lọc truyện khớp lời, chọn từ để khoét, ghi `stories.json`
