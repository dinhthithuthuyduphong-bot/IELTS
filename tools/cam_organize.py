#!/usr/bin/env python3
"""Step 4: build the clean Cambridge/ tree + Cambridge/index.json from WORK.
   Cambridge/Cam N/pdf/Listening/Test X.pdf   (page range of that test, with an invisible OCR text layer)
   Cambridge/Cam N/pdf/Reading/Test X.pdf
   Cambridge/Cam N/pdf/Cam N - Full book.pdf  (+ any answer-key PDFs that came with the book)
   Cambridge/Cam N/audio/Test X/Part Y.mp3    (or Full test.mp3 when the CD has one track per test)
usage: cam_organize.py WORK OUT_CAMBRIDGE_DIR [book ...]"""
import os
os.environ["OMP_THREAD_LIMIT"] = "1"
import csv, glob, io, json, re, shutil, subprocess, sys, tempfile
from concurrent.futures import ProcessPoolExecutor
import fitz

WORK, OUT = sys.argv[1], sys.argv[2]
ONLY = sys.argv[3:]
SEG = json.load(open(os.path.join(WORK, "_segments.json")))
AUD_EXT = (".mp3", ".m4a", ".wav", ".ogg", ".wma")

# manual fixes where the scan cannot see the boundary (1-based pages, in the chosen PDF)
OVERRIDE = {
    "Cam 2": {"1": {"L": [3, 5], "R": [6, 12]}, "4": {"L": [36, 39], "R": [40, 45]}},
    "Cam 6": {"2": {"R": [8, 19]}},
    "Cam 10": {"4": {"R": [82, 94]}},
    "Cam 12": {"7": {"L": [53, 58]}},
}
# books where a cleaner L/R-only PDF exists: (pdf, ranges)
ALT_PDF = {
    "Cam 20": ("Cam 20/CAM 20 Reading - Listening (đẹp).pdf",
               {"1": {"L": [1, 6], "R": [7, 22]}, "2": {"L": [23, 28], "R": [29, 43]},
                "3": {"L": [44, 49], "R": [50, 62]}, "4": {"L": [63, 67], "R": [68, 80]}}),
}
BROKEN = {"Cam 6": {"1"}}  # source PDF of Cam 6 Test 1 is corrupt (flate errors, blank pages)


def bnum(book):
    return int(book.split()[1])


# ---------------------------------------------------------------- audio
def audio_map(book):
    files = sorted(f for f in glob.glob(os.path.join(WORK, book, "**", "*"), recursive=True) if f.lower().endswith(AUD_EXT))
    rel = lambda f: os.path.relpath(f, os.path.join(WORK, book))
    out = []  # (test, part or 0, path)
    n = bnum(book)
    if n in (1, 2, 3, 21):  # one track per test
        for i, f in enumerate(files):
            m = re.search(r"test\s*(\d)", rel(f), re.I)
            out.append((int(m.group(1)) if m and n == 21 else i + 1, 0, f))
        return out
    if n in (7, 8, 9, 10, 13):  # sequential CD tracks, 4 per test
        def key(f):
            r = rel(f)
            cd = re.search(r"cd\s*(\d)", r, re.I)
            tr = re.findall(r"(\d+)", os.path.basename(r))
            return (int(cd.group(1)) if cd and n != 13 else 0, int(tr[-1]) if tr else 0)
        for i, f in enumerate(sorted(files, key=key)):
            out.append((i // 4 + 1, i % 4 + 1, f))
        return out
    for f in files:
        r = rel(f)
        if n == 18:
            m = re.search(r"section\s*(\d)\s*-?\s*part\s*(\d)", r, re.I)
        elif n == 15:
            m = re.search(r"test(\d)_audio(\d)", r, re.I)
        elif n in (14, 20):
            m = re.search(r"T(\d)S(\d)", os.path.basename(r))
        elif n == 6:
            m = re.search(r"Test(\d)-s(\d)", r, re.I)
        else:
            m = re.search(r"test\s*(\d)\D{0,10}?(?:section|part|s)\s*(\d)", r, re.I)
        if m:
            out.append((int(m.group(1)), int(m.group(2)), f))
        else:
            print("  ? audio not mapped:", r)
    return out


# ---------------------------------------------------------------- OCR text layer
def ocr_lines(png):
    r = subprocess.run(["tesseract", png, "-", "--psm", "3", "-l", "eng", "tsv"], capture_output=True, text=True)
    rows = list(csv.DictReader(io.StringIO(r.stdout), delimiter="\t", quoting=csv.QUOTE_NONE))
    lines = {}
    for w in rows:
        if w.get("level") != "5" or not (w.get("text") or "").strip():
            continue
        try:
            if float(w["conf"]) < 20:
                continue
        except Exception:
            pass
        k = (w["block_num"], w["par_num"], w["line_num"])
        lines.setdefault(k, []).append((int(w["left"]), int(w["top"]), int(w["width"]), int(w["height"]), w["text"]))
    return list(lines.values())


def ocr_page(args):
    src, pno = args
    d = fitz.open(src)
    p = d[pno]
    if len(p.get_text().strip()) > 200:
        return None
    z = 2600 / max(p.rect.width, p.rect.height)
    pix = p.get_pixmap(matrix=fitz.Matrix(z, z), colorspace=fitz.csGRAY)
    with tempfile.NamedTemporaryFile(suffix=".png", delete=False) as f:
        pix.save(f.name)
        lines = ocr_lines(f.name)
    os.unlink(f.name)
    return [[(x / z, y / z, w / z, h / z, t) for x, y, w, h, t in ln] for ln in lines], z


def add_text_layer(page, lines):
    for ln in lines:
        text = " ".join(t for *_, t in ln)
        x0 = min(x for x, *_ in ln)
        x1 = max(x + w for x, y, w, h, t in ln)
        y1 = max(y + h for x, y, w, h, t in ln)
        hmed = sorted(h for x, y, w, h, t in ln)[len(ln) // 2]
        unit = fitz.get_text_length(text, fontname="helv", fontsize=1) or 1
        fs = max(3, min((x1 - x0) / unit, hmed * 1.35))
        try:
            page.insert_text((x0, y1 - hmed * 0.12), text, fontsize=fs, fontname="helv", render_mode=3)
        except Exception:
            pass


def make_part(src, first, last, dst, pool):
    s = fitz.open(src)
    out = fitz.open()
    out.insert_pdf(s, from_page=first - 1, to_page=last - 1)
    res = list(pool.map(ocr_page, [(src, i) for i in range(first - 1, last)]))
    for i, r in enumerate(res):
        if r:
            pg = out[i]
            # pages may be rotated/cropped: map OCR (taken from the rendered page) through the inverse rotation matrix
            lines, _ = r
            if pg.rotation:
                m = pg.derotation_matrix
                lines = [[(*(fitz.Point(x, y) * m), w, h, t) for x, y, w, h, t in ln] for ln in lines]
            add_text_layer(pg, lines)
    os.makedirs(os.path.dirname(dst), exist_ok=True)
    out.save(dst, garbage=3, deflate=True)
    return sum(1 for r in res if r)


def split_big(src, outdir, book, limit=95e6, k=4):
    """GitHub refuses files > 100 MB: copy the book, or split it into k parts when too big."""
    if os.path.getsize(src) <= limit:
        shutil.copy(src, os.path.join(outdir, f"{book} - Full book.pdf"))
        return f"Cambridge/{book}/pdf/{book} - Full book.pdf"
    d = fitz.open(src)
    n, step, out = d.page_count, -(-d.page_count // k), []
    for i in range(k):
        a, b = i * step, min(n, (i + 1) * step)
        o = fitz.open()
        o.insert_pdf(d, from_page=a, to_page=b - 1)
        name = f"{book} - Full book (phần {i + 1} trên {k}, trang {a + 1}-{b}).pdf"
        o.save(os.path.join(outdir, name), garbage=3, deflate=True)
        out.append(f"Cambridge/{book}/pdf/{name}")
    return out


# ---------------------------------------------------------------- main
def main():
    index = {"v": 1, "books": []}
    old = os.path.join(OUT, "index.json")
    if os.path.exists(old) and ONLY:
        index = json.load(open(old))
        index["books"] = [b for b in index["books"] if f"Cam {b['n']}" not in ONLY]
    books = sorted(SEG, key=bnum)
    with ProcessPoolExecutor(4) as pool:
        for book in books:
            if ONLY and book not in ONLY:
                continue
            n = bnum(book)
            seg = SEG[book]
            base = os.path.join(OUT, book)
            tmp = base + ".new"
            if os.path.exists(tmp):
                shutil.rmtree(tmp)
            os.makedirs(tmp)
            entry = {"n": n, "dir": f"Cambridge/{book}", "tests": {}}
            tests = {k: dict(v) for k, v in seg["tests"].items()}
            for t, v in OVERRIDE.get(book, {}).items():
                tests.setdefault(t, {}).update(v)
            alt = ALT_PDF.get(book)
            if alt:
                tests = {t: dict(v) for t, v in alt[1].items()}
            for t in BROKEN.get(book, ()):
                tests.pop(t, None)
            nums = sorted(int(t) for t in tests)
            keep = [t for t in nums if (t >= 5) == (n == 12)][:4]
            # book PDF(s)
            srcs = seg.get("pdfs") or {t: (alt[0] if alt else seg["pdf"]) for t in map(str, keep)}
            full = os.path.join(WORK, seg["pdf"])
            if not seg.get("pdfs"):
                os.makedirs(os.path.join(tmp, "pdf"), exist_ok=True)
                entry["full"] = split_big(full, os.path.join(tmp, "pdf"), book)
            for extra in glob.glob(os.path.join(WORK, book, "**", "*.[pP][dD][fF]"), recursive=True):
                if re.search(r"answer", os.path.basename(extra), re.I):
                    os.makedirs(os.path.join(tmp, "pdf"), exist_ok=True)
                    shutil.copy(extra, os.path.join(tmp, "pdf", "Answer keys - " + os.path.basename(extra)))
            for t in keep:
                T = str(t)
                for k, name in (("L", "Listening"), ("R", "Reading")):
                    rng = tests.get(T, {}).get(k)
                    if not rng:
                        continue
                    src = os.path.join(WORK, srcs.get(T, seg["pdf"]))
                    dst = os.path.join(tmp, "pdf", name, f"Test {t}.pdf")
                    o = make_part(src, rng[0], rng[1], dst, pool)
                    entry["tests"].setdefault(T, {})[k] = {"pdf": f"Cambridge/{book}/pdf/{name}/Test {t}.pdf", "pages": rng, "ocr": o}
                    print(f"  {book} T{t} {k} p{rng[0]}-{rng[1]} (ocr {o})", flush=True)
            for t, part, f in audio_map(book):
                ext = os.path.splitext(f)[1].lower()
                nm = f"Part {part}{ext}" if part else f"Full test{ext}"
                d = os.path.join(tmp, "audio", f"Test {t}")
                os.makedirs(d, exist_ok=True)
                shutil.copy(f, os.path.join(d, nm))
                L = entry["tests"].setdefault(str(t), {}).setdefault("L", {})
                L.setdefault("audio", []).append({"part": part, "file": f"Cambridge/{book}/audio/Test {t}/{nm}"})
            for T, v in entry["tests"].items():
                if "L" in v and "audio" in v["L"]:
                    v["L"]["audio"].sort(key=lambda a: a["part"])
            # drop tests that ended up with no PDF (audio-only)
            entry["tests"] = {T: v for T, v in entry["tests"].items() if any("pdf" in x for x in v.values())}
            old_dir = base + ".old"
            if os.path.exists(base):
                os.rename(base, old_dir)
            os.rename(tmp, base)
            if os.path.exists(old_dir):
                shutil.rmtree(old_dir)
            index["books"].append(entry)
            index["books"].sort(key=lambda b: b["n"])
            json.dump(index, open(os.path.join(OUT, "index.json"), "w", encoding="utf-8"), ensure_ascii=False, indent=1)
            print(book, "done:", {T: list(v) for T, v in entry["tests"].items()}, flush=True)


if __name__ == "__main__":
    main()
