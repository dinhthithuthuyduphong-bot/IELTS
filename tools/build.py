#!/usr/bin/env python3
"""Pack src/app.html + assets/*.json into one self-contained file: ielts-tu-tien.html"""
import json, os
from pathlib import Path

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
A = os.path.join(ROOT, "assets")
CAM = Path(ROOT) / "Cambridge"


def tag(i, obj):
    txt = json.dumps(obj, ensure_ascii=False, separators=(",", ":")).replace("</", "<\\/")
    return f'<script type="application/json" id="{i}">{txt}</script>\n'


def cambridge_data():
    """Manifest + answer keys produced by tools/cam_organize.py (and the user's answer files)."""
    idx, ans = {"books": []}, {}
    if (CAM / "index.json").exists():
        idx = json.load(open(CAM / "index.json", encoding="utf-8"))
    if (CAM / "answers.json").exists():
        ans = json.load(open(CAM / "answers.json", encoding="utf-8"))
    return idx, ans


def main():
    html = open(os.path.join(ROOT, "src", "app.html"), encoding="utf-8").read()
    books = json.load(open(os.path.join(A, "books.json"), encoding="utf-8"))
    meta = [{k: b[k] for k in ("id", "title", "author", "realm", "vi", "reader", "words")} | {"nch": len(b["chapters"])} for b in books]
    vocab = json.load(open(os.path.join(A, "vocab.json"), encoding="utf-8"))
    if os.path.exists(os.path.join(A, "vocab_cam.json")):
        vocab += json.load(open(os.path.join(A, "vocab_cam.json"), encoding="utf-8"))
    if os.path.exists(os.path.join(A, "vocab_plus.json")):  # bộ mới từ thư mục Vocabulary/ (luôn nối CUỐI để giữ khóa d<i> của bộ cũ)
        vocab += json.load(open(os.path.join(A, "vocab_plus.json"), encoding="utf-8"))
    data = tag("data-vocab", vocab)
    if os.path.exists(os.path.join(A, "grammar_plus.json")):  # ngân hàng bài tập + bài ngữ pháp mới (tools/build_grammar_plus.py)
        data += tag("data-grammar-plus", json.load(open(os.path.join(A, "grammar_plus.json"), encoding="utf-8")))
    T = os.path.join(os.path.dirname(os.path.abspath(__file__)), "data")
    for tid, fn in (("data-cam-speak", "cam_speaking.json"), ("data-cam-wmodel", "cam_wmodel.json"), ("data-grammar-gap", "grammar_gap.json")):
        if os.path.exists(os.path.join(T, fn)):
            data += tag(tid, json.load(open(os.path.join(T, fn), encoding="utf-8")))
    data += tag("data-comm", json.load(open(os.path.join(A, "comm.json"), encoding="utf-8")))
    data += tag("data-story-coffee", json.load(open(os.path.join(A, "story_coffee.json"), encoding="utf-8")))
    data += tag("data-books-meta", meta)
    data += tag("data-ipa", json.load(open(os.path.join(A, "ipa_words.json"), encoding="utf-8")))
    if os.path.exists(os.path.join(A, "dict_envi.json")):
        data += tag("data-dict", json.load(open(os.path.join(A, "dict_envi.json"), encoding="utf-8")))
    bgm = os.path.join(A, "bgm.mp3")
    if os.path.exists(bgm):
        import base64
        data += tag("data-bgm", "data:audio/mpeg;base64," + base64.b64encode(open(bgm, "rb").read()).decode())
        for k in ("noel", "tet"):  # nhạc lễ hội: bài hát từ giây 23 (Noel) / giây 3 (Tết) tới hết
            f = os.path.join(A, f"bgm_{k}.mp3")
            if os.path.exists(f):
                data += tag("data-bgm-" + k, "data:audio/mpeg;base64," + base64.b64encode(open(f, "rb").read()).decode())
        for k in ("new", "back"):
            f = os.path.join(A, f"vo_{k}.mp3")
            if os.path.exists(f):
                data += tag("data-vo-" + k, "data:audio/mpeg;base64," + base64.b64encode(open(f, "rb").read()).decode())
    # ảnh động lễ hội (lân, Thần Tài, xe tuần lộc): *_sheet.webp = 9 khung 3x3 cho 3D, *.webp = ảnh động cho DOM
    import base64 as _b64
    for n in ("lion", "thantai", "sleigh"):
        for suf, key in (("_sheet", "data-sheet-"), ("", "data-gif-")):
            f = os.path.join(A, "fest", f"{n}{suf}.webp")
            if os.path.exists(f):
                data += tag(key + n, "data:image/webp;base64," + _b64.b64encode(open(f, "rb").read()).decode())
    # nền sơn thủy: núi hai bên (l=sáng, d=tối), B = ảnh nền mờ ở giữa
    for n in ("lL", "lR", "lB", "dL", "dR", "dB", "lLc", "lRc", "dLc", "dRc", "sifu"):  # *c = lớp mây tách từ ảnh (trôi nhẹ)
        f = os.path.join(A, "scene", f"{n}.webp")
        if os.path.exists(f):
            data += tag("data-scene-" + n, "data:image/webp;base64," + _b64.b64encode(open(f, "rb").read()).decode())
    # 3D: three.js (MIT, assets/vendor) + hiệu ứng lễ hội src/fx3d.js
    three = os.path.join(A, "vendor", "three.min.js")
    fx = os.path.join(ROOT, "src", "fx3d.js")
    if os.path.exists(three) and os.path.exists(fx):
        for f in (three, fx):
            js = open(f, encoding="utf-8").read()
            assert "</script" not in js.lower()
            data += "<script>" + js + "</script>\n"
    cam_idx, cam_ans = cambridge_data()
    data += tag("data-cam-index", cam_idx)
    data += tag("data-cam-answers", cam_ans)
    for b in books:
        data += tag("data-book-" + b["id"], {"id": b["id"], "title": b["title"], "chapters": b["chapters"]})
    marker = "<script>\n/* ========================================================="
    assert marker in html
    out = html.replace(marker, data + marker, 1)
    path = os.path.join(ROOT, "ielts-tu-tien.html")
    open(path, "w", encoding="utf-8").write(out)
    print(f"built {path} ({len(out.encode())/1e6:.2f} MB)")


if __name__ == "__main__":
    main()
