#!/usr/bin/env python3
"""Pack src/app.html + assets/*.json into one self-contained file: ielts-tu-tien.html"""
import json, os, re, shutil, subprocess
from pathlib import Path

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
A = os.path.join(ROOT, "assets")
CAM = Path(ROOT) / "Cambridge"
try:
    from pypdf import PdfReader
except Exception:
    PdfReader = None


def tag(i, obj):
    txt = json.dumps(obj, ensure_ascii=False, separators=(",", ":")).replace("</", "<\\/")
    return f'<script type="application/json" id="{i}">{txt}</script>\n'


def _cam_parse(rel: str):
    p = rel.replace("\\", "/")
    m_book = re.search(r"(?:^|/)cam\s*(\d{1,2})(?:/|$)", p, re.I)
    m_test = re.search(r"\b(?:test|t)\s*([1-4])\b", p, re.I)
    book = int(m_book.group(1)) if m_book else None
    test = int(m_test.group(1)) if m_test else None
    return book, test


def _cam_kind(path: Path):
    ext = path.suffix.lower()
    if ext in {".pdf", ".jpg", ".jpeg", ".png", ".webp"}:
        return "docs"
    if ext in {".mp3", ".m4a", ".wav", ".ogg", ".aac", ".flac"}:
        return "aud"
    return None


def _cam_clean(text: str):
    s = text.replace("\r", "")
    s = re.sub(r"/G[0-9A-F]{2}", " ", s)
    s = re.sub(r"[ \t]+", " ", s)
    s = re.sub(r"\n{3,}", "\n\n", s)
    return s.strip()


def _extract_reading_panels(pdf_path: Path):
    if PdfReader is None:
        return {}
    try:
        pages = [pg.extract_text() or "" for pg in PdfReader(str(pdf_path)).pages]
    except Exception:
        return {}
    out = {}
    for t in (1, 2, 3, 4):
        hits = [i for i, tx in enumerate(pages) if re.search(rf"Practice Test\s*{t}\b", tx, re.I)]
        if not hits:
            continue
        r_start = next(
            (i for i in hits if re.search(r"READING\s+PASSAGE\s*1|READING\s+READING\s+PASSAGE\s*1", pages[i], re.I)),
            None,
        )
        if r_start is None:
            continue
        w_start = next((i for i in range(r_start + 1, len(pages)) if re.search(r"WRITING TASK\s*1", pages[i], re.I)), None)
        if w_start is None or w_start <= r_start:
            continue
        raw = _cam_clean("\n".join(pages[r_start:w_start]))
        passages = []
        for m in re.finditer(
            r"READING\s+PASSAGE\s*[123]\b(.*?)(?=READING\s+PASSAGE\s*[123]\b|Questions\s+\d+\s*-\s*\d+|WRITING TASK\s*1|$)",
            raw,
            re.I | re.S,
        ):
            p = _cam_clean(m.group(1))
            p = re.sub(r"^You should spend about .*?\.\s*", "", p, flags=re.I | re.S)
            if len(p) > 180:
                passages.append(p)
        passage_text = "\n\n".join(passages).strip() or raw[:12000]
        questions = {}
        cur = None
        for ln in raw.split("\n"):
            line = re.sub(r"\s+", " ", ln).strip()
            if not line:
                continue
            if re.match(r"^\d+\s+Practice Test\b", line, re.I):
                continue
            m = re.match(r"^(\d{1,2})\s+(.+)$", line)
            if m:
                qn = int(m.group(1))
                qtxt = m.group(2).strip()
                if 1 <= qn <= 40 and not re.match(r"^(Questions?|READING PASSAGE|WRITING TASK)\b", qtxt, re.I):
                    questions[str(qn)] = qtxt
                    cur = str(qn)
                    continue
                cur = None
                continue
            if cur and len(line) > 3 and not re.match(r"^(Questions?|READING PASSAGE|Practice Test|List of Headings|Choose|Complete|Do the following)\b", line, re.I):
                if len(questions[cur]) < 320:
                    questions[cur] = (questions[cur] + " " + line).strip()
        if questions or passage_text:
            out[str(t)] = {"passage": passage_text, "questions": questions}
    return out


def _extract_page_anchors(pdf_path: Path):
    if PdfReader is None:
        return {}
    try:
        pages = [pg.extract_text() or "" for pg in PdfReader(str(pdf_path)).pages]
    except Exception:
        return {}
    out = {}
    for t in (1, 2, 3, 4):
        test = {}
        r_pages = []
        for psg in (1, 2, 3):
            idx = next(
                (
                    i
                    for i, tx in enumerate(pages)
                    if re.search(rf"Practice Test\s*{t}\b", tx, re.I)
                    and re.search(rf"READING\s+PASSAGE\s*{psg}\b", tx, re.I)
                ),
                None,
            )
            r_pages.append((idx + 1) if idx is not None else None)
        if any(x is not None for x in r_pages):
            test["R"] = r_pages
        r0 = (r_pages[0] - 1) if r_pages and r_pages[0] else None
        l_candidates = [
            i
            for i, tx in enumerate(pages)
            if re.search(rf"Practice Test\s*{t}\b", tx, re.I)
            and re.search(r"\bLISTENING\b", tx, re.I)
            and not re.search(r"Tapescripts|Answer keys", tx, re.I)
            and (r0 is None or i < r0)
        ]
        if not l_candidates:
            l_candidates = [
                i
                for i, tx in enumerate(pages)
                if re.search(rf"Practice Test\s*{t}\b", tx, re.I)
                and re.search(r"\bLISTENING\b", tx, re.I)
                and not re.search(r"Tapescripts|Answer keys", tx, re.I)
            ]
        if not l_candidates:
            l_candidates = [
                i
                for i, tx in enumerate(pages)
                if re.search(rf"Practice Test\s*{t}\b", tx, re.I)
                and re.search(r"\bSECTION\s*1\b", tx, re.I)
                and not re.search(r"Tapescripts|Answer keys", tx, re.I)
                and (r0 is None or i < r0)
            ]
        l_start = max(l_candidates) if l_candidates else None
        if l_start is not None:
            l_pages = [l_start + 1, l_start + 1, l_start + 1, l_start + 1]
            test["L"] = l_pages
        w_pages = []
        for task in (1, 2):
            idx = next(
                (
                    i
                    for i, tx in enumerate(pages)
                    if re.search(rf"Practice Test\s*{t}\b", tx, re.I) and re.search(rf"WRITING TASK\s*{task}\b", tx, re.I)
                ),
                None,
            )
            w_pages.append((idx + 1) if idx is not None else None)
        if any(x is not None for x in w_pages):
            test["W"] = w_pages
        if test:
            out[str(t)] = test
    return out


def extract_cambridge_archives():
    if not CAM.exists():
        return []
    seven_zip = shutil.which("7z") or shutil.which("7za")
    if not seven_zip:
        return []
    auto_root = CAM / "_auto"
    auto_root.mkdir(parents=True, exist_ok=True)
    done = []
    archives = sorted(
        [p for p in CAM.rglob("*") if p.is_file() and (p.suffix.lower() == ".rar" or p.name.lower().endswith(".7z.001"))]
    )
    for arc in archives:
        book, _ = _cam_parse(str(arc.relative_to(CAM)))
        out_dir = auto_root / (f"Cam {book}" if book else arc.stem)
        stamp = out_dir / ".extracted.ok"
        if stamp.exists():
            continue
        out_dir.mkdir(parents=True, exist_ok=True)
        try:
            subprocess.run([seven_zip, "x", "-y", str(arc), f"-o{out_dir}"], check=True, stdout=subprocess.DEVNULL, stderr=subprocess.DEVNULL)
            stamp.write_text("ok", encoding="utf-8")
            done.append(str(arc.relative_to(CAM)).replace("\\", "/"))
        except Exception:
            pass
    return done


def build_cambridge_bank():
    bank = {}
    if not CAM.exists():
        return bank, [], {}
    extracted = extract_cambridge_archives()
    ignore_ext = {".rar", ".7z", ".001", ".002", ".003", ".004", ".005"}
    pdf_panels = {}
    pdf_anchors = {}
    for p in CAM.rglob("*"):
        if not p.is_file() or p.name.lower() == "readme.md":
            continue
        if p.suffix.lower() in ignore_ext:
            continue
        kind = _cam_kind(p)
        if not kind:
            continue
        rel = str(p.relative_to(ROOT)).replace("\\", "/")
        book, test = _cam_parse(str(p.relative_to(CAM)))
        if not book:
            continue
        if p.suffix.lower() == ".pdf" and rel not in pdf_panels:
            pdf_panels[rel] = _extract_reading_panels(p)
            pdf_anchors[rel] = _extract_page_anchors(p)
        tests = [test] if test else [1, 2, 3, 4]
        for t in tests:
            key = f"camf-{book}-{t}"
            bank.setdefault(key, {"docs": [], "aud": []})
            if rel not in bank[key][kind]:
                bank[key][kind].append(rel)
    for v in bank.values():
        v["docs"].sort()
        v["aud"].sort()
    reading = {}
    page_anchors = {}
    for key, v in bank.items():
        m = re.match(r"camf-(\d+)-(\d)", key)
        if not m:
            continue
        test = m.group(2)
        for d in v["docs"]:
            if not d.lower().endswith(".pdf"):
                continue
            panel = (pdf_panels.get(d) or {}).get(test)
            if panel:
                reading[key] = panel
            anchors = (pdf_anchors.get(d) or {}).get(test)
            if anchors and key not in page_anchors:
                page_anchors[key] = anchors
    return bank, extracted, reading, page_anchors


def main():
    html = open(os.path.join(ROOT, "src", "app.html"), encoding="utf-8").read()
    books = json.load(open(os.path.join(A, "books.json"), encoding="utf-8"))
    meta = [{k: b[k] for k in ("id", "title", "author", "realm", "vi", "reader", "words")} | {"nch": len(b["chapters"])} for b in books]
    data = tag("data-vocab", json.load(open(os.path.join(A, "vocab.json"), encoding="utf-8")))
    data += tag("data-comm", json.load(open(os.path.join(A, "comm.json"), encoding="utf-8")))
    data += tag("data-story-coffee", json.load(open(os.path.join(A, "story_coffee.json"), encoding="utf-8")))
    data += tag("data-books-meta", meta)
    data += tag("data-ipa", json.load(open(os.path.join(A, "ipa_words.json"), encoding="utf-8")))
    cam_bank, extracted, reading, page_anchors = build_cambridge_bank()
    data += tag("data-cambridge-bank", {"bank": cam_bank, "extractedArchives": extracted, "readingPanels": reading, "pageAnchors": page_anchors})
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
