#!/usr/bin/env python3
"""Vocabulary decks mined from the real Cambridge tests in Cambridge/ (Reading + Listening + audioscripts):
words that appear in ≥2 different tests, are not in the hand-made decks, exist in the offline dictionary.
Levelled by English word frequency (wordfreq zipf) → realm 0..4, 25 words per deck.
Meaning/POS/IPA/example come from the offline dictionary (tratu-core av.txt), never from Cambridge text.
usage: build_cam_vocab.py path/to/av.txt   → assets/vocab_cam.json"""
import glob, json, os, re, sys, unicodedata
from collections import defaultdict
import fitz
from wordfreq import zipf_frequency

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
A = os.path.join(ROOT, "assets")
BANDS = [(4.9, 5.6, 0), (4.4, 4.9, 1), (3.9, 4.4, 2), (3.4, 3.9, 3), (2.9, 3.4, 4)]
PER_REALM = [350, 550, 650, 600, 500]
STOP = set("the and for that with this from have are was were been will would could should their there they them then than what when where which while who whom whose your you our ours his her hers its it's not but can may might must shall into onto upon also very much many more most some such only just even other others each every both either neither about above after again against all any because before being below between down during few further here how into itself let off once out over own same she so through too under until why yes no nor".split())
POSV = [("ngoại động từ", "v."), ("nội động từ", "v."), ("động từ", "v."), ("danh từ", "n."), ("tính từ", "adj."), ("phó từ", "adv."), ("giới từ", "prep."), ("liên từ", "conj.")]


def load_av(path):
    D = {}
    for line in open(path, encoding="utf-8", errors="ignore"):
        line = unicodedata.normalize("NFC", line)
        if "##" not in line:
            continue
        w, rest = line.rstrip("\n").split("##", 1)
        ipa, body = rest.split("#", 1) if "#" in rest else ("", rest)
        D.setdefault(w.strip().lower(), (ipa.strip().strip("[]/"), body))
    return D


def entry(w, D, IPA):
    ipa, body = D[w]
    pos, means, ex, cur = "", [], "", ""
    for part in body.split("|"):
        part = part.strip()
        if part.startswith("*"):
            cur = next((v for k, v in POSV if k in part.lower()), "")
            if not pos:
                pos = cur
        elif part.startswith("-") and len(means) < 2 and cur == pos:
            m = re.sub(r"^\((?:thông tục|từ mỹ,nghĩa mỹ|nghĩa bóng)\)\s*", "", part[1:].strip())
            if m and not re.match(r"\((?:từ cổ|từ hiếm)", m):
                means.append(m[:50])
        elif part.startswith("=") and not ex and cur == pos:
            ex = part[1:].strip()
    if not means:
        return None
    return {"w": w, "pos": pos, "vi": "; ".join(means), "ipa": "/" + (IPA.get(w) or ipa) + "/" if (IPA.get(w) or ipa) else "", "fam": "", "col": [], "ex": ex[:120]}


def lemma(w, D):
    cands = [w[:-3] + "y" if w.endswith("ies") else None, w[:-3] + "y" if w.endswith("ied") else None, w[:-1] if w.endswith("s") and not w.endswith("ss") else None,
             w[:-2] if w.endswith("ed") else None, w[:-1] if w.endswith("ed") else None, w[:-3] if w.endswith(("tted", "pped", "nned", "rred")) else None,
             w[:-3] if w.endswith("ing") else None, w[:-3] + "e" if w.endswith("ing") else None, w[:-4] if w.endswith(("tting", "pping", "nning", "rring")) else None,
             {"risen": "rise", "taken": "take", "given": "give", "written": "write", "known": "know", "shown": "show", "grown": "grow", "chosen": "choose", "broken": "break", "spoken": "speak", "driven": "drive", "eaten": "eat", "fallen": "fall", "hidden": "hide", "thrown": "throw", "drawn": "draw", "worn": "wear", "torn": "tear", "born": "bear"}.get(w)]
    for c in [x for x in cands if x and len(x) > 2] + [w]:
        if c and c in D:
            return c
    return None


def main():
    D = load_av(sys.argv[1])
    IPA = json.load(open(os.path.join(A, "ipa_words.json"), encoding="utf-8"))
    have = {x["w"].lower() for d in json.load(open(os.path.join(A, "vocab.json"), encoding="utf-8")) for x in d["w"]}
    df = defaultdict(set)
    for f in glob.glob(os.path.join(ROOT, "Cambridge", "Cam *", "pdf", "*", "Test *.pdf")):
        if not re.search(r"/(Reading|Listening|Audioscripts)/", f):
            continue
        test = re.search(r"Cam (\d+)/pdf/\w+/Test (\d)", f)
        key = test.group(1) + "-" + test.group(2)
        txt = " ".join(p.get_text() for p in fitz.open(f))
        for tok in re.findall(r"(?<![A-Za-z])[a-z][a-z-]{2,}(?![A-Za-z])", txt):
            lw = lemma(tok, D)
            if lw and lw not in have and lw not in STOP:
                df[lw].add(key)
    # + the graded readers / classics in the app library (public domain)
    for b in json.load(open(os.path.join(A, "books.json"), encoding="utf-8")):
        for i, ch in enumerate(b["chapters"]):
            txt = " ".join(x if isinstance(x, str) else str(x) for x in ch.get("p", [])) if isinstance(ch, dict) else str(ch)
            for tok in re.findall(r"(?<![A-Za-z])[a-z][a-z-]{2,}(?![A-Za-z])", str(txt)):
                lw = lemma(tok, D)
                if lw and lw not in have and lw not in STOP:
                    df[lw].add("book-" + b["id"] + "-" + str(i // 3))
    cand = [(w, zipf_frequency(w, "en"), len(t)) for w, t in df.items() if len(t) >= 2 and not w.endswith("-")]
    decks = []
    names = ["🌱 Từ đề thật Cambridge & truyện · cơ bản", "🪨 Từ đề thật Cambridge & truyện · Trúc Cơ", "🟡 Từ đề thật Cambridge & truyện · Kim Đan", "👶 Từ đề thật Cambridge & truyện · Nguyên Anh", "🔥 Từ đề thật Cambridge & truyện · Hóa Thần"]
    total = 0
    for lo, hi, r in BANDS:
        pool = sorted([c for c in cand if lo <= c[1] < hi], key=lambda c: (-c[2], -c[1]))[: PER_REALM[r]]
        words = [e for e in (entry(w, D, IPA) for w, _, _ in pool) if e]
        for i in range(0, len(words), 25):
            decks.append({"r": r, "t": f"{names[r]} #{i // 25 + 1}", "w": words[i:i + 25]})
        total += len(words)
    json.dump(decks, open(os.path.join(A, "vocab_cam.json"), "w", encoding="utf-8"), ensure_ascii=False, separators=(",", ":"))
    print(len(cand), "candidates →", total, "words in", len(decks), "decks;", round(os.path.getsize(os.path.join(A, "vocab_cam.json")) / 1e3), "KB")


if __name__ == "__main__":
    main()
