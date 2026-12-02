#!/usr/bin/env python3
"""Compact offline English→Vietnamese dictionary for the app.
Source: npm package `tratu-core` (ISC licence), file data/av.txt  ("word###* POS|- meaning|= ex|+ dịch").
Keeps words that matter for the app: IPA list + app vocab + every word that appears in the books / Giao tiếp data.
usage: build_dict.py path/to/av.txt  → assets/dict_envi.json  {word: "pos:nghĩa; nghĩa§pos:nghĩa[¦ipa]"}"""
import json, os, re, sys, unicodedata
from collections import Counter

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
A = os.path.join(ROOT, "assets")
POS = [("ngoại động từ", "v."), ("nội động từ", "v."), ("động từ", "v."), ("danh từ", "n."), ("tính từ", "adj."), ("phó từ", "adv."),
       ("giới từ", "prep."), ("liên từ", "conj."), ("thán từ", "interj."), ("đại từ", "pron."), ("mạo từ", "art."), ("trợ động từ", "aux.")]


def pos_of(h):
    h = h.lower()
    for k, v in POS:
        if k in h:
            return v
    return ""


def clean(m):
    m = re.sub(r"\s+", " ", m).strip(" ;,.")
    m = re.sub(r"^\((?:thông tục|từ mỹ,nghĩa mỹ|nghĩa bóng|từ cổ,nghĩa cổ|văn học|thơ ca|từ hiếm,nghĩa hiếm|từ lóng)\)\s*", "", m)
    return m[:55]


def parse(body):
    out, cur = [], None
    for part in body.split("|"):
        part = part.strip()
        if part.startswith("*"):
            cur = [pos_of(part), []]
            out.append(cur)
        elif part.startswith("-"):
            if cur is None:
                cur = ["", []]
                out.append(cur)
            m = clean(part[1:])
            if m and len(cur[1]) < 2 and not m.startswith("xem ") and not re.match(r"\((?:từ cổ|từ hiếm)", m) and m not in cur[1]:
                cur[1].append(m)
    out = [o for o in out if o[1]]
    merged = {}
    for p, ms in out:
        merged.setdefault(p, [])
        for m in ms:
            if m not in merged[p] and len(merged[p]) < 2:
                merged[p].append(m)
    return list(merged.items())[:3]


def wanted():
    w = set(json.load(open(os.path.join(A, "ipa_words.json"), encoding="utf-8")).keys())
    for d in json.load(open(os.path.join(A, "vocab.json"), encoding="utf-8")):
        for x in d["w"]:
            w.update(x["w"].lower().split())
    cnt = Counter()
    for f in ("books.json", "comm.json", "story_coffee.json"):
        txt = open(os.path.join(A, f), encoding="utf-8").read().lower()
        cnt.update(re.findall(r"[a-z][a-z'-]{1,}", txt))
    w.update(k for k, c in cnt.items() if c >= 1)
    try:  # + every reasonably common English word (needs `pip install wordfreq` at build time)
        from wordfreq import top_n_list
        w.update(top_n_list("en", 40000))
    except Exception:
        pass
    return {x.lower() for x in w}


def main():
    src = sys.argv[1]
    want = wanted()
    ipa_have = set(json.load(open(os.path.join(A, "ipa_words.json"), encoding="utf-8")).keys())
    out = {}
    for line in open(src, encoding="utf-8", errors="ignore"):
        if "##" not in line:
            continue
        line = unicodedata.normalize("NFC", line)
        word, rest = line.rstrip("\n").split("##", 1)
        ipa, body = rest.split("#", 1) if "#" in rest else ("", rest)
        ipa = ipa.strip().strip("[]/")
        key = word.strip().lower()
        if key not in want or key in out:
            continue
        senses = parse(body)
        if senses:
            out[key] = "§".join((p + ":" if p else "") + "; ".join(ms) for p, ms in senses) + ("¦" + ipa if ipa and key not in ipa_have else "")
    json.dump(out, open(os.path.join(A, "dict_envi.json"), "w", encoding="utf-8"), ensure_ascii=False, separators=(",", ":"))
    print(len(want), "wanted →", len(out), "entries,", round(os.path.getsize(os.path.join(A, "dict_envi.json")) / 1e6, 2), "MB")


if __name__ == "__main__":
    main()
