#!/usr/bin/env python3
"""Bản review nội bộ (thêm --site để ra bản web kèm Cambridge): lấy ielts-tu-tien.html đã build, tắt lệnh admin, bỏ phòng thi Cambridge,
tự khóa sau ngày hết hạn. Dùng: python3 tools/build_review.py 2026-12-10  -> review/ielts-tu-tien-review.html"""
import os, sys, datetime
ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
args = [a for a in sys.argv[1:] if not a.startswith("--")]
SITE = "--site" in sys.argv  # bản web: giữ phòng thi Cambridge, xuất ra review/site/index.html
exp = args[0] if args else (datetime.date.today() + datetime.timedelta(days=7)).isoformat()
NOEXP = exp == "none"  # "none": không hết hạn
d = datetime.date.fromisoformat(exp) if not NOEXP else None
s = open(os.path.join(ROOT, "ielts-tu-tien.html"), encoding="utf-8").read()

def rep(o, n):
    global s
    assert s.count(o) == 1, o[:60]
    s = s.replace(o, n)

vn = d.strftime("%d/%m/%Y") if d else ""
lock = f'''<script>if(Date.now()>new Date("{exp}T23:59:59+07:00").getTime()){{document.write('<style>body>*:not(#expMsg){{display:none!important}}body{{margin:0;background:#1d1220}}</style><div id="expMsg" style="font-family:sans-serif;display:flex;align-items:center;justify-content:center;height:100vh;color:#f3e7f0;text-align:center"><div><div style="font-size:3rem">☯️</div><h2>Bản review đã hết hạn ({vn})</h2><p>Cảm ơn bạn đã dùng thử IELTS Tu Tiên.</p></div></div><plaintext style="display:none">');}}</script>
'''
if NOEXP: lock = ""
rep("<script>\n", lock + "<script>\n", ) if s.count("<script>\n") == 1 and lock else None
if lock and lock not in s:  # fallback: chèn ngay sau <body>
    i = s.index("<body"); j = s.index(">", i) + 1; s = s[:j] + lock + s[j:]
rep("function adminCmd(raw){", "function adminCmd(raw){return false;")
if not SITE: rep('<div class="card" id="camCard" style="border:2px solid var(--gold)">',
    '<div class="card" id="camCard" style="border:2px solid var(--gold)"><div class="msg small" style="font-style:normal">🧪 Bản review nội bộ: <b>không kèm đề Cambridge</b> (bản quyền + dung lượng), phòng thi này sẽ không mở được đề.</div>')
if not NOEXP: s = s.replace("<title>", f"<title>[Review đến {vn}] ", 1)
out = os.path.join(ROOT, "review", "site") if SITE else os.path.join(ROOT, "review"); os.makedirs(out, exist_ok=True)
p = os.path.join(out, "index.html" if SITE else "ielts-tu-tien-review.html")
open(p, "w", encoding="utf-8").write(s)
print("built", p, f"{os.path.getsize(p)/1e6:.2f} MB, hết hạn {vn or 'không'}")
