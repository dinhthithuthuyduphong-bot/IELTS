#!/usr/bin/env python3
"""Pack src/app.html + assets/*.json into one self-contained file: ielts-tu-tien.html"""
import json, os

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
A = os.path.join(ROOT, "assets")


def tag(i, obj):
    txt = json.dumps(obj, ensure_ascii=False, separators=(",", ":")).replace("</", "<\\/")
    return f'<script type="application/json" id="{i}">{txt}</script>\n'


def main():
    html = open(os.path.join(ROOT, "src", "app.html"), encoding="utf-8").read()
    books = json.load(open(os.path.join(A, "books.json"), encoding="utf-8"))
    meta = [{k: b[k] for k in ("id", "title", "author", "realm", "vi", "reader", "words")} | {"nch": len(b["chapters"])} for b in books]
    data = tag("data-vocab", json.load(open(os.path.join(A, "vocab.json"), encoding="utf-8")))
    data += tag("data-comm", json.load(open(os.path.join(A, "comm.json"), encoding="utf-8")))
    data += tag("data-story-coffee", json.load(open(os.path.join(A, "story_coffee.json"), encoding="utf-8")))
    data += tag("data-books-meta", meta)
    data += tag("data-ipa", json.load(open(os.path.join(A, "ipa_words.json"), encoding="utf-8")))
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
