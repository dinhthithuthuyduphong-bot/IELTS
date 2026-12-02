#!/usr/bin/env python3
"""Step 5: find the audioscript and answer-key pages of each test (after the tests in the book).
Output WORK/_keys.json {book: {pdf, tests: {t: {S:[a,b], K:[a,b]}}}}"""
import json, os, re, sys

WORK = sys.argv[1]
scan = json.load(open(os.path.join(WORK, "_scan.json")))
seg = json.load(open(os.path.join(WORK, "_segments.json")))
SCRIPT = re.compile(r"tape\s*scripts?|audio\s*scripts?|transcripts?", re.I)
KEY = re.compile(r"answer\s*keys?|listening\s+and\s+reading\s+answer|^\s*listening\s*$", re.I | re.M)
STOP = re.compile(r"model answer|sample answer|sample answer sheet|answer sheet|acknowledg|general training|writing task", re.I)
TN = re.compile(r"\b(?:practice\s+)?test\s*([1-9])\b", re.I)


def classify(pages, last_test_page):
    out, mode, cur = {}, None, None
    for i in range(last_test_page, len(pages)):
        t = pages[i]
        head = t[:300]
        if SCRIPT.search(head):
            mode = "S"
        elif re.search(r"answer\s*key|listening\s+and\s+reading", head, re.I):
            mode = "K"
        if mode is None:
            continue
        if mode == "K" and STOP.search(head) and not re.search(r"listening|reading", head, re.I):
            mode = None
            continue
        m = TN.search(head)
        if m:
            cur = m.group(1)
        if cur is None:
            continue
        rng = out.setdefault(cur, {}).setdefault(mode, [i + 1, i + 1])
        rng[1] = i + 1
    return out


res = {}
for book, s in seg.items():
    rel = s["pdf"]
    pages = scan[book].get(rel)
    if not pages:
        continue
    last = max(r[1] for t in s["tests"].values() for r in t.values())
    res[book] = {"pdf": rel, "tests": classify(pages, last)}
    print(book, res[book]["tests"])
json.dump(res, open(os.path.join(WORK, "_keys.json"), "w"), indent=1)
