#!/usr/bin/env python3
"""Build data assets for the app (run once; needs network for LibriVox metadata).

Outputs assets/books.json, assets/comm.json, assets/ipa.json
- books: public-domain novels (Project Gutenberg texts via the GITenberg mirror)
  split into chapters, with LibriVox (public-domain, human-read) chapter MP3 URLs
- comm: Tatoeba EN-VI sentence pairs (CC BY 2.0 FR, via manythings.org) grouped by daily topic
- ipa: US IPA for vocabulary words, converted from CMUdict
"""
import json, re, sys, urllib.request, os

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
A = os.path.join(ROOT, "assets")
DL = sys.argv[1] if len(sys.argv) > 1 else "/tmp/dl"

BOOKS = [
    # id, title, author, realm (0=Luyện Khí..4=Hóa Thần), chapter regex, librivox id, vi blurb
    ("magi", "The Gift of the Magi", "O. Henry", 1, None, "giftofmagi",
     "Truyện ngắn (13 phút nghe). Đôi vợ chồng nghèo, đêm Giáng sinh, mỗi người hy sinh thứ quý nhất để mua quà cho người kia. Cái kết nổi tiếng nhất văn học Mỹ."),
    ("anne", "Anne of Green Gables", "L. M. Montgomery", 2, r"^CHAPTER [IVXL]+\.", "anne_greengables_librivox",
     "Cô bé mồ côi tóc đỏ lắm lời, mơ mộng, lớn lên ở Đảo Hoàng tử Edward. Có “oan gia” Gilbert Blythe: ghét nhau từ lần bị gọi là “Carrots”…"),
    ("april", "The Enchanted April", "Elizabeth von Arnim", 2, r"^Chapter \d+\s*$", "enchanted_april_dk_librivox",
     "Bốn người phụ nữ Anh chán đời thuê chung một lâu đài ở Ý suốt tháng Tư. Nắng, hoa tử đằng và… tình yêu được hàn gắn. Truyện chữa lành."),
    ("roomview", "A Room with a View", "E. M. Forster", 3, r"^Chapter [IVXL]+:", "roomwithaview_etk_librivox",
     "Tiểu thư Lucy đi Ý, gặp chàng George phóng khoáng, nhưng về nhà lại đính hôn với Cecil lạnh lùng, kiểu cách. Tam giác tình yêu kinh điển."),
    ("persuasion", "Persuasion", "Jane Austen", 3, r"^Chapter \d+\s*$", "persuasion_etk",
     "8 năm trước Anne bị thuyết phục hủy hôn với chàng thủy thủ nghèo Wentworth. Giờ anh trở về, giàu có và… lạnh lùng với cô. Gương vỡ lại lành."),
    ("pride", "Pride and Prejudice", "Jane Austen", 4, r"^Chapter \d+\s*$", "solo_pride_librivox",
     "Ngôn tình gốc của mọi ngôn tình: Elizabeth thông minh, cá tính vs Mr. Darcy giàu có, kiêu ngạo. Oan gia → yêu nhau."),
    ("janeeyre", "Jane Eyre", "Charlotte Brontë", 4, r"^CHAPTER [IVXL]+\b", "jane_eyre_ver03_0809_librivox",
     "Cô gia sư mồ côi nghèo và ông chủ Rochester bí ẩn, u ám. Lâu đài có bí mật trên tầng áp mái. Ngược tâm kinh điển."),
]


def clean(t):
    t = t.replace("\r", "")
    t = re.sub(r"_([^_]+)_", r"\1", t)
    t = t.replace("--", "—")
    return t


def body(txt):
    s = re.search(r"\*\*\* ?START OF[^\n]*\n", txt)
    e = re.search(r"\*\*\* ?END OF|End of (the )?Project Gutenberg", txt)
    return txt[s.end(): e.start() if e else len(txt)]


def paras(chunk):
    out = []
    for p in re.split(r"\n\s*\n", chunk):
        p = " ".join(x.strip() for x in p.split("\n")).strip()
        if p and not re.fullmatch(r"[\*\s\.]+", p):
            out.append(p)
    return out


def librivox(ident):
    with urllib.request.urlopen(f"https://archive.org/metadata/{ident}", timeout=60) as r:
        d = json.load(r)
    fs = [f for f in d["files"] if f["name"].endswith("_64kb.mp3")]
    fs.sort(key=lambda f: f["name"])
    reader = re.sub(r"<[^>]+>", "", d["metadata"].get("description", ""))
    m = re.search(r"Read by ([^.<]+)", reader)
    return [(f"https://archive.org/download/{ident}/{f['name']}", f.get("title", ""), f.get("length", "")) for f in fs], (m.group(1).strip() if m else "LibriVox volunteer")


def build_books():
    out = []
    for bid, title, author, realm, rx, lv, vi in BOOKS:
        txt = clean(open(os.path.join(A, "books", bid + ".txt"), encoding="utf-8", errors="replace").read())
        b = body(txt)
        chapters = []
        if rx is None:  # single story
            start = b.find("One dollar and eighty-seven")
            chapters.append({"t": title, "p": paras(b[start:])})
        else:
            lines = b.split("\n")
            idx = [i for i, l in enumerate(lines) if re.match(rx, l.strip())]
            if bid == "april":  # chapter 1 has no heading
                first = next(i for i, l in enumerate(lines) if l.startswith("It began in a Woman's Club"))
                idx = [first - 1] + idx
            for k, i in enumerate(idx):
                j = idx[k + 1] if k + 1 < len(idx) else len(lines)
                head = lines[i].strip() if not (bid == "april" and k == 0) else "Chapter 1"
                chapters.append({"t": head, "p": paras("\n".join(lines[i + 1:j]))})
        files, reader = librivox(lv)
        # map audio
        if bid == "pride":
            for url, t, ln in files:
                m = re.search(r"(\d+)\s*-\s*(\d+)", t) or re.search(r"(\d+)", t)
                a, z = int(m.group(1)), int(m.group(m.lastindex))
                for c in range(a, z + 1):
                    if c - 1 < len(chapters):
                        chapters[c - 1]["a"] = url
                        chapters[c - 1]["an"] = f"(file đọc chung chương {a}–{z})" if a != z else ""
        else:
            for k, c in enumerate(chapters):
                if k < len(files):
                    c["a"] = files[k][0]
        words = sum(len(" ".join(c["p"]).split()) for c in chapters)
        out.append({"id": bid, "title": title, "author": author, "realm": realm, "vi": vi, "reader": reader,
                    "words": words, "chapters": chapters})
        print(f"{bid}: {len(chapters)} chapters, {len(files)} audio files, {words} words, reader={reader}")
    json.dump(out, open(os.path.join(A, "books.json"), "w"), ensure_ascii=False, separators=(",", ":"))


COMM_TOPICS = [
    ("👋 Chào hỏi & xã giao", r"\b(hello|hi|good morning|good night|thank|thanks|sorry|excuse me|please|nice to meet|how are you|welcome|bye|see you)\b"),
    ("💼 Đi làm", r"\b(work|job|office|boss|meeting|company|colleague|salary|busy|project|manager|overtime|business)\b"),
    ("🎓 Đi học", r"\b(school|teacher|class|student|exam|test|homework|study|studied|learn|university|lesson|library)\b"),
    ("🎉 Đi chơi & giải trí", r"\b(movie|film|party|park|music|game|play|fun|weekend|holiday|beach|concert|dance|swim)\b"),
    ("🍜 Ăn uống", r"\b(eat|ate|food|restaurant|coffee|tea|hungry|thirsty|dinner|lunch|breakfast|delicious|drink|cook)\b"),
    ("🛍️ Mua sắm & tiền", r"\b(buy|bought|shop|store|price|money|expensive|cheap|pay|paid|cost|sell|dollar)\b"),
    ("🚌 Đi lại & hỏi đường", r"\b(where is|station|bus|train|taxi|car|street|road|airport|map|left|right|far|near|drive|ticket)\b"),
    ("🏥 Sức khỏe", r"\b(sick|ill|doctor|hospital|headache|medicine|hurt|pain|tired|fever|cold|healthy|sleep)\b"),
    ("📞 Điện thoại & hẹn gặp", r"\b(call|phone|meet|tomorrow|tonight|appointment|late|wait|free|available|text)\b"),
    ("🏠 Nhà cửa & gia đình", r"\b(home|house|room|mother|father|mom|dad|brother|sister|family|parents|kitchen|wife|husband)\b"),
    ("💕 Cảm xúc & hẹn hò", r"\b(love|miss|happy|sad|angry|afraid|worried|date|kiss|heart|lonely|jealous|marry|girlfriend|boyfriend)\b"),
    ("🌦️ Thời tiết & thời gian", r"\b(weather|rain|raining|sunny|hot|cold|snow|wind|time|o'clock|today|yesterday|morning)\b"),
]


def build_comm():
    rows = []
    for line in open(os.path.join(DL, "vie.txt"), encoding="utf-8"):
        p = line.rstrip("\n").split("\t")
        if len(p) < 3:
            continue
        en, vi, attr = p[0], p[1], p[2]
        n = len(en.split())
        if not (2 <= n <= 14):
            continue
        ids = re.findall(r"#(\d+)", attr)
        rows.append((en, vi, ids[0] if ids else ""))
    seen = set()
    out = []
    for name, rx in COMM_TOPICS:
        r = re.compile(rx, re.I)
        items = []
        for en, vi, i in rows:
            if en in seen or not r.search(en):
                continue
            seen.add(en)
            items.append([en, vi, i])
        items.sort(key=lambda x: len(x[0]))
        out.append({"n": name, "s": items[:220]})
        print(name, len(items))
    json.dump(out, open(os.path.join(A, "comm.json"), "w"), ensure_ascii=False, separators=(",", ":"))


ARPA = {"AA": "ɑ", "AE": "æ", "AH": "ʌ", "AO": "ɔ", "AW": "aʊ", "AY": "aɪ", "B": "b", "CH": "tʃ", "D": "d", "DH": "ð",
        "EH": "ɛ", "ER": "ɝ", "EY": "eɪ", "F": "f", "G": "ɡ", "HH": "h", "IH": "ɪ", "IY": "i", "JH": "dʒ", "K": "k",
        "L": "l", "M": "m", "N": "n", "NG": "ŋ", "OW": "oʊ", "OY": "ɔɪ", "P": "p", "R": "r", "S": "s", "SH": "ʃ",
        "T": "t", "TH": "θ", "UH": "ʊ", "UW": "u", "V": "v", "W": "w", "Y": "j", "Z": "z", "ZH": "ʒ"}


def to_ipa(ph):
    syms = []  # (symbol, is_vowel, stress)
    for p in ph.split():
        m = re.match(r"([A-Z]+)(\d?)", p)
        base, st = m.group(1), m.group(2)
        sym = ARPA.get(base, base.lower())
        if base == "AH" and st == "0":
            sym = "ə"
        if base == "ER" and st == "0":
            sym = "ɚ"
        syms.append([sym, st != "", st])
    out = []
    for k, (sym, vow, st) in enumerate(syms):
        out.append(sym)
        if vow and st in ("1", "2"):
            mark = "ˈ" if st == "1" else "ˌ"
            # place mark before onset: all consonants if word-initial, else the one consonant before the vowel
            j = len(out) - 1
            prev_cons = 0
            while j - 1 >= 0 and not syms[k - (len(out) - j)][1] if False else False:
                pass
            i = k - 1
            cons = []
            while i >= 0 and not syms[i][1]:
                cons.append(i); i -= 1
            n = len(cons) if i < 0 else min(1, len(cons))
            out.insert(len(out) - 1 - n, mark)
    return "".join(out)


def build_ipa(words):
    cmu = {}
    for line in open(os.path.join(DL, "cmudict.dict"), encoding="utf-8"):
        line = line.replace("ɡ", "g")
        w, _, ph = line.strip().partition(" ")
        ph = re.sub(r"#.*", "", ph).strip()
        if "(" in w:
            continue
        cmu.setdefault(w, ph)
    res = {}
    for w in words:
        parts = [p if p in cmu else re.sub(r"is(e|ation|ed|ing)$", r"iz\1", re.sub(r"yse$", "yze", re.sub(r"our$", "or", p)))
                 for p in re.findall(r"[a-z']+", w.lower())]
        if parts and all(p in cmu for p in parts):
            res[w] = "/" + " ".join(to_ipa(cmu[p]) for p in parts) + "/"
    return res


def build_vocab():
    decks, cur, words = [], None, []
    for line in open(os.path.join(A, "vocab.txt"), encoding="utf-8"):
        line = line.rstrip("\n")
        if line.startswith("## "):
            r, t = line[3:].split("|", 1)
            cur = {"r": int(r), "t": t.strip(), "w": []}
            decks.append(cur)
        elif line and not line.startswith("#"):
            f = line.split("|")
            assert len(f) == 6, line
            cur["w"].append({"w": f[0], "pos": f[1], "vi": f[2], "fam": "" if f[3] == "—" else f[3],
                             "col": [c.strip() for c in f[4].split(";") if c.strip() and c.strip() != "—"], "ex": f[5]})
            words.append(f[0])
    ipa = build_ipa(words)
    miss = []
    for d in decks:
        for x in d["w"]:
            x["ipa"] = ipa.get(x["w"], "")
            if not x["ipa"]:
                miss.append(x["w"])
    print("vocab", len(words), "words; IPA missing:", miss)
    json.dump(decks, open(os.path.join(A, "vocab.json"), "w"), ensure_ascii=False, separators=(",", ":"))


def build_story():
    txt = open(os.path.join(A, "story_coffee.txt"), encoding="utf-8").read()
    ch = []
    for part in re.split(r"^## ", txt, flags=re.M)[1:]:
        head, _, rest = part.partition("\n")
        ch.append({"t": head.strip(), "p": [p.strip() for p in rest.split("\n\n") if p.strip()]})
    json.dump({"id": "coffee", "title": "One Black Coffee, No Sugar", "author": "Truyện gốc (viết riêng cho app)", "realm": 0,
               "vi": "Cô bé pha cà phê và vị CEO lạnh lùng chỉ uống cà phê đen không đường. Mỗi ngày anh bắt cô nói thêm 1 câu tiếng Anh… Tiếng Anh rất dễ (A2).",
               "chapters": ch}, open(os.path.join(A, "story_coffee.json"), "w"), ensure_ascii=False)
    print("story chapters", len(ch))


def build_ipa_words():
    import collections
    words = collections.Counter()
    for b in json.load(open(os.path.join(A, "books.json"), encoding="utf-8")):
        for c in b["chapters"]:
            for p in c["p"]:
                words.update(re.findall(r"[a-z]+(?:'[a-z]+)?", p.lower()))
    st = json.load(open(os.path.join(A, "story_coffee.json"), encoding="utf-8"))
    for c in st["chapters"]:
        for p in c["p"]:
            words.update(re.findall(r"[a-z]+(?:'[a-z]+)?", p.lower()))
    for t in json.load(open(os.path.join(A, "comm.json"), encoding="utf-8")):
        for en, _, _ in t["s"]:
            words.update(re.findall(r"[a-z]+(?:'[a-z]+)?", en.lower()))
    ipa = build_ipa([w for w in words if len(w) > 2])
    ipa = {k: v.strip("/") for k, v in ipa.items()}
    json.dump(ipa, open(os.path.join(A, "ipa_words.json"), "w"), ensure_ascii=False, separators=(",", ":"))
    print("offline ipa words", len(ipa), "of", len(words))


if __name__ == "__main__":
    what = sys.argv[2] if len(sys.argv) > 2 else "all"
    if what in ("all", "books"):
        build_books()
    if what in ("all", "comm"):
        build_comm()
    if what in ("all", "vocab"):
        build_vocab()
        build_story()
    if what in ("all", "ipa"):
        build_ipa_words()
