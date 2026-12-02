#!/usr/bin/env python3
"""Step 3: from WORK/_scan.json decide, per book, which pages are Listening / Reading for each test.
Output WORK/_segments.json {book: {pdf: rel, tests: {t: {L:[first,last], R:[first,last]}}}} (1-based pages)."""
import json, os, re, sys

WORK = sys.argv[1]
scan = json.load(open(os.path.join(WORK, "_scan.json")))
END = re.compile(r"tape\s*scripts?|audio\s*scripts?|transcripts?|answer\s*keys?", re.I)
GT = re.compile(r"general\s+training", re.I)
WRI = re.compile(r"writing\s+task\s*[12]", re.I)
SPK = re.compile(r"\bspeaking\b|cue\s*card|part\s*1\s*the examiner|examiner asks", re.I)
RD = re.compile(r"reading\s+passage\s*[123i]|spend about 20 minutes on questions", re.I)
L1 = re.compile(r"(section|part)\s*1\b[^\n]{0,40}\n?.{0,80}questions?\s*1\s*[-–—]|(section|part)\s*1\s+questions\s+1|\blistening\b", re.I | re.S)
LS = re.compile(r"\b(section|part)\s*[1-4]\b.{0,60}questions?\s*\d", re.I | re.S)
TNUM = re.compile(r"\b(?:practice\s+)?test\s*([1-9])\b", re.I)


def classify(pages):
    tests, mode, cur, counter = {}, None, None, 0
    for i, raw in enumerate(pages):
        t = raw.replace("—", "-")
        head = t[:400]
        if END.search(head) and cur is not None:
            # end of the test section of the book
            if re.search(r"tape\s*scripts?|audio\s*scripts?|transcripts?|answer\s*keys?", head, re.I):
                break
            mode = None
            continue
        if GT.search(head):
            mode = "GT"
            continue
        newL = bool(re.search(r"(section|part)\s*1\b", head, re.I) and re.search(r"questions?\s*1\s*(?:[-–]|and|to)", t, re.I)) or bool(
            re.search(r"\blistening\b", head, re.I) and re.search(r"(section|part)\s*1\b", t, re.I))
        if newL and mode != "L":
            m = TNUM.search(head)
            counter = int(m.group(1)) if m and int(m.group(1)) > (cur or 0) else counter + 1
            cur, mode = counter, "L"
        elif cur is None:
            continue
        elif WRI.search(head):
            mode = "W"
        elif SPK.search(head) and mode in ("W", "S"):
            mode = "S"
        elif RD.search(t) and mode in ("L", "R", None):
            mode = "R"
        if mode in ("L", "R", "W", "S"):
            seg = tests.setdefault(str(cur), {}).setdefault(mode, [i + 1, i + 1])
            seg[1] = i + 1
    return tests


if __name__ == "__main__":
    out = {}
    for book, pdfs in scan.items():
        best = None
        per = {re.search(r"test\s*(\d)", os.path.basename(r), re.I).group(1): r for r in pdfs if re.search(r"test\s*(\d)\.pdf$", os.path.basename(r), re.I)}
        if len(per) >= 2:
            tests, src = {}, {}
            for t, rel in sorted(per.items()):
                got = classify(["LISTENING SECTION 1 Questions 1-10\n" + pdfs[rel][0]] + pdfs[rel][1:])
                if got:
                    tests[t] = list(got.values())[0]
                    src[t] = rel
            out[book] = {"pdf": src[min(src)], "pdfs": src, "tests": tests}
            print(book, "per-test PDFs", tests)
            continue
        for rel, pages in pdfs.items():
            tests = classify(pages)
            score = sum(len(v) for v in tests.values())
            if best is None or score > best[0]:
                best = (score, rel, tests)
        if best:
            out[book] = {"pdf": best[1], "tests": best[2], "n": len(pdfs[best[1]])}
            print(book, best[1], best[2])
    json.dump(out, open(os.path.join(WORK, "_segments.json"), "w"), indent=1)
