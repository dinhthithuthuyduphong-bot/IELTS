#!/usr/bin/env python3
"""Step 7: split Writing (Task 1+2) and Speaking pages of every test → OUT/Cam N/pdf/Writing|Speaking/Test X.pdf (+ OCR layer), update OUT/index.json.
usage: cam_ws.py WORK OUT"""
import json, os, re, sys
from concurrent.futures import ProcessPoolExecutor
import fitz
sys.argv = sys.argv[:3]
import cam_organize as co  # reuses make_part / OCR helpers

WORK, OUT = sys.argv[1], sys.argv[2]
SEG = json.load(open(os.path.join(WORK, "_segments.json")))
FIX = {"Cam 20": {"1": {"W": [30, 31], "S": [32, 32]}, "2": {"W": [66, 67], "S": [68, 68]}, "3": {"W": [140, 141], "S": [142, 142]}}}


def ranges(book, t, v):
    if book in FIX:
        return FIX[book].get(t, {})
    w, sp = v.get("W"), v.get("S")
    if w:
        w = [w[0], min(w[1], w[0] + 1)]
    if sp and (not w or sp[0] != w[1] + 1 or sp[1] - sp[0] > 1):
        sp = [w[1] + 1, w[1] + 1] if w else None
    if w and not sp:
        sp = [w[1] + 1, w[1] + 1]
    out = {}
    if w:
        out["W"] = w
    if sp:
        out["S"] = sp
    return out


def ok_page(src, rng, kind):
    d = fitz.open(src)
    txt = " ".join(d[i - 1].get_text() for i in range(rng[0], rng[1] + 1))
    return True if len(txt.strip()) < 50 else bool(re.search(r"writing" if kind == "W" else r"speaking|part\s*[123]|examiner|candidate", txt, re.I))


def main():
    idx = json.load(open(os.path.join(OUT, "index.json")))
    with ProcessPoolExecutor(4) as pool:
        for b in idx["books"]:
            book = f"Cam {b['n']}"
            seg = SEG.get(book)
            if not seg:
                continue
            for t, v in seg["tests"].items():
                if t not in b["tests"]:
                    continue
                src_rel = (seg.get("pdfs") or {}).get(t, seg["pdf"])
                src = os.path.join(WORK, src_rel)
                for k, rng in ranges(book, t, v).items():
                    name = "Writing" if k == "W" else "Speaking"
                    if rng[1] > fitz.open(src).page_count:
                        continue
                    dst = os.path.join(OUT, book, "pdf", name, f"Test {t}.pdf")
                    co.make_part(src, rng[0], rng[1], dst, pool)
                    if not ok_page(dst, [1, rng[1] - rng[0] + 1], k):
                        print("  ✗ dropped", book, t, k, rng)
                        os.remove(dst)
                        continue
                    b["tests"][t][k] = {"pdf": f"Cambridge/{book}/pdf/{name}/Test {t}.pdf", "pages": rng}
                    print(" ", book, "T" + t, k, rng, flush=True)
            json.dump(idx, open(os.path.join(OUT, "index.json"), "w", encoding="utf-8"), ensure_ascii=False, indent=1)


if __name__ == "__main__":
    main()
