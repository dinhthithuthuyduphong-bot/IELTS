#!/usr/bin/env python3
"""Step 2: quick OCR of every page header -> WORK/_scan.json  {book: {pdf: [page_text,...]}}
Pages that already contain a text layer use it directly."""
import os
os.environ["OMP_THREAD_LIMIT"] = "1"
import fitz, glob, hashlib, json, os, re, subprocess, sys, tempfile
from concurrent.futures import ProcessPoolExecutor

WORK = sys.argv[1]
OUT = os.path.join(WORK, "_scan.json")


def ocr_png(png):
    r = subprocess.run(["tesseract", png, "-", "--psm", "6", "-l", "eng"], capture_output=True, text=True)
    return r.stdout


def page_text(args):
    path, i = args
    try:
        d = fitz.open(path)
        p = d[i]
        t = p.get_text().strip()
        if len(t) > 80:
            return t[:1500]
        r = p.rect
        clip = fitz.Rect(r.x0, r.y0, r.x1, r.y0 + r.height * 0.45)
        z = 1100 / r.width
        pix = p.get_pixmap(matrix=fitz.Matrix(z, z), clip=clip, colorspace=fitz.csGRAY)
        with tempfile.NamedTemporaryFile(suffix=".png", delete=False) as f:
            pix.save(f.name)
            txt = ocr_png(f.name)
        os.unlink(f.name)
        return txt[:1500]
    except Exception as e:
        return f"!ERR {e}"


def pdfs_for(book):
    files = sorted(glob.glob(os.path.join(WORK, book, "**", "*.[pP][dD][fF]"), recursive=True))
    seen, out = set(), []
    for f in sorted(files, key=lambda x: (len(x), x)):
        h = hashlib.md5(open(f, "rb").read()).hexdigest()
        if h in seen:
            continue
        seen.add(h)
        out.append(f)
    return out


if __name__ == "__main__":
    data = json.load(open(OUT)) if os.path.exists(OUT) else {}
    books = sorted([b for b in os.listdir(WORK) if b.startswith("Cam ")], key=lambda x: int(x.split()[1]))
    with ProcessPoolExecutor(4) as ex:
        for b in books:
            if b in data:
                continue
            data[b] = {}
            for f in pdfs_for(b):
                n = fitz.open(f).page_count
                if n < 3:
                    continue
                texts = list(ex.map(page_text, [(f, i) for i in range(n)], chunksize=4))
                data[b][os.path.relpath(f, WORK)] = texts
                print(b, os.path.relpath(f, WORK), n, "pages", flush=True)
            json.dump(data, open(OUT, "w"))
