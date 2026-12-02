#!/usr/bin/env python3
"""Step 6: answer keys + audioscripts from the books in WORK.
 - full OCR of every page after the last test page (text layer used when present)
 - parse "TEST n / LISTENING / READING / 1 answer ..." into WORK/_answers.json  {book_n: {test: {L:[40], R:[40]}}}
 - write split PDFs OUT/Cam N/pdf/Answer keys/Test X.pdf and OUT/Cam N/pdf/Audioscripts/Test X.pdf
usage: cam_keys.py WORK OUT [book ...]"""
import os
os.environ["OMP_THREAD_LIMIT"] = "1"
import json, re, subprocess, sys, tempfile
from concurrent.futures import ProcessPoolExecutor
import fitz

WORK, OUT = sys.argv[1], sys.argv[2]
ONLY = sys.argv[3:]
SEG = json.load(open(os.path.join(WORK, "_segments.json")))
KEYS = json.load(open(os.path.join(WORK, "_keys.json")))
CACHE = os.path.join(WORK, "_fullocr.json")


def page_text(args):
    path, i = args
    p = fitz.open(path)[i]
    t = p.get_text()
    if len(t.strip()) > 300:
        return t
    z = 2400 / max(p.rect.width, p.rect.height)
    pix = p.get_pixmap(matrix=fitz.Matrix(z, z), colorspace=fitz.csGRAY)
    with tempfile.NamedTemporaryFile(suffix=".png", delete=False) as f:
        pix.save(f.name)
        r = subprocess.run(["tesseract", f.name, "-", "--psm", "4", "-l", "eng"], capture_output=True, text=True)
    os.unlink(f.name)
    return r.stdout


ANS = re.compile(r"(?<![\d£$])\b([1-9]|[1-3]\d|40)\s*[.)]?\s+(?=\S)(.+?)(?=\s+(?:[1-9]|[1-3]\d|40)\s*[.)]?\s+[A-Za-z(£$]|$)")
SCRIPT_LINE = re.compile(r"^[A-Z][A-Za-z]{1,12}\s*:", re.M)


def clean(a):
    a = a.strip(" .,;:|'\"`~-_—–•*")
    a = re.sub(r"\s+", " ", a)
    a = re.sub(r"^\(?(?:example|answer)\)?\s*", "", a, flags=re.I)
    return a


NUM = r"(?:[1-9]|[1-3]\d|40)"


def split_answers(l):
    out = []
    for ch in re.split(r"\s+(?=" + NUM + r"\s*[.)]?\s+\S)", l):
        m = re.match(r"^(" + NUM + r")\s*[.)]?\s+(.+)$", ch)
        if m and (not out or int(m.group(1)) > out[-1][0]):
            out.append([int(m.group(1)), m.group(2)])
        elif out:
            out[-1][1] += " " + ch
    return [(q, a) for q, a in out]


def norm_ans(a):
    a = clean(a)
    a = re.sub(r"\s*\b\d*&?\d*\s*IN EITHER ORDER.*$", "", a, flags=re.I)
    a = re.sub(r"^[£=]\s*", "", a)
    if re.search(r"[a-z]{2}", a):
        a = re.sub(r"\s+(?:[A-H][a-z]?|£\S*)$", "", a)
    a = re.sub(r"^(TRUE|FALSE|NOT GIVEN|YES|NO)\s+\S{1,2}$", r"\1", a)
    a = re.sub(r"^8(?=[B])", "", a)
    a = a.strip("‘’'\"“” ")
    m = re.fullmatch(r"([A-H])\1?", a, re.I)
    if m:
        return m.group(1).upper()
    a = re.sub(r"^=\s*", "", a)
    return a


def parse(pages, start, first_test):
    """returns {test: {L: {q: ans}, R: {q: ans}}}, {test: set(page_numbers)}"""
    res, where = {}, {}
    test, skill = None, None
    for i, txt in enumerate(pages):
        pno = start + i + 1
        if len(SCRIPT_LINE.findall(txt)) > 4:  # audioscript page
            continue
        txt = re.sub(r"(?m)^\s*(\d{1,2})\s*\n(?=\s*\S)", r"\1 ", txt)
        lines = [l.strip() for l in txt.splitlines() if l.strip()]
        if sum(1 for l in lines if re.match(r"^([1-9]|[1-3]\d|40)\s*[.)]?\s+\S", l)) < 6:
            continue
        explicit = None
        for l in lines[:4] + lines[-3:]:
            m = re.fullmatch(r"(?:practice\s+)?test\s*([1-9])\b.*", l, re.I)
            if m and len(l) < 30:
                explicit = m.group(1)
        for l in lines:
            if re.match(r"^(?:test\s*\d\s*)?listening\b", l, re.I):
                if skill != "L":
                    test = explicit if explicit and (not test or int(explicit) > int(test)) else str(int(test) + 1 if test else first_test)
                skill = "L"
                continue
            if re.match(r"^(?:academic\s+)?reading\b", l, re.I) and not re.search(r"questions", l, re.I):
                if test:
                    skill = "R"
                continue
            if re.search(r"general training", l, re.I):
                skill = None
            if not test or not skill or re.search(r"questions?\s*\d|if you score|band score|correct answers|in either order", l, re.I) and not ANS.match(l):
                continue
            for q, a in split_answers(l):
                a = norm_ans(a)
                if not a or len(a) > 60 or re.search(r"questions?|passage|part\s*\d", a, re.I):
                    continue
                d = res.setdefault(test, {}).setdefault(skill, {})
                if q not in d:
                    d[q] = a
                    where.setdefault(test, set()).add(pno)
    return res, where


def save_range(src, pages, dst):
    if not pages:
        return False
    d = fitz.open(src)
    o = fitz.open()
    for p in sorted(pages):
        o.insert_pdf(d, from_page=p - 1, to_page=p - 1)
    os.makedirs(os.path.dirname(dst), exist_ok=True)
    o.save(dst, garbage=3, deflate=True)
    return True


def main():
    cache = json.load(open(CACHE)) if os.path.exists(CACHE) else {}
    answers = {}
    report = {}
    with ProcessPoolExecutor(4) as pool:
        for book in sorted(SEG, key=lambda b: int(b.split()[1])):
            if ONLY and book not in ONLY:
                continue
            seg = SEG[book]
            if seg.get("pdfs"):
                src_rel = [r for r in seg["pdfs"].values()][0]
                src_rel = next((os.path.relpath(f, WORK) for f in __import__("glob").glob(os.path.join(WORK, book, "**", "*nswer*.pdf"), recursive=True)), src_rel)
                start = 0
            else:
                src_rel = seg["pdf"]
                start = max(r[1] for t in seg["tests"].values() for r in t.values())
            src = os.path.join(WORK, src_rel)
            n = fitz.open(src).page_count
            key = f"{src_rel}:{start}"
            if key not in cache:
                cache[key] = list(pool.map(page_text, [(src, i) for i in range(start, n)], chunksize=2))
                json.dump(cache, open(CACHE, "w"))
            res, where = parse(cache[key], start, str(min(int(t) for t in seg['tests'])))
            bn = book.split()[1]
            answers[bn] = {}
            report[book] = {}
            for t, v in res.items():
                for k in ("L", "R"):
                    d = v.get(k, {})
                    arr = [d.get(q, "") for q in range(1, 41)]
                    if sum(1 for x in arr if x) >= 10:
                        answers[bn].setdefault(t, {})[k] = arr
                report[book][t] = {k: sum(1 for x in v.get(k, {}).values() if x) for k in ("L", "R")}
                save_range(src, where.get(t), os.path.join(OUT, book, "pdf", "Answer keys", f"Test {t}.pdf"))
            for t, v in KEYS.get(book, {}).get("tests", {}).items():
                s = v.get("S")
                if s and s[1] - s[0] <= 12 and not seg.get("pdfs"):
                    save_range(src, range(s[0], s[1] + 1), os.path.join(OUT, book, "pdf", "Audioscripts", f"Test {t}.pdf"))
            print(book, report[book], flush=True)
    json.dump(answers, open(os.path.join(WORK, "_answers.json"), "w"), ensure_ascii=False, indent=1)


if __name__ == "__main__":
    main()
