#!/usr/bin/env python3
"""Bộ từ mới từ thư mục Vocabulary/ → assets/vocab_plus.json (cùng khuôn với vocab.json).
Nguồn:
  A. Cambridge Vocabulary for IELTS (Cullen): wordlist 20 unit (OCR) → tools/data/cam_vocab_ielts_units.json
  B. Check Your English Vocabulary for IELTS (Wyatt): từ mục tiêu lấy từ phần đáp án từng module
  C. 20 file từ vựng chủ đề của IELTS Nguyễn Huyền: cụm từ + nghĩa tiếng Việt có sẵn
Nghĩa/IPA/ví dụ cho A, B lấy từ từ điển offline (tratu av.txt); C giữ nghĩa tiếng Việt của tác giả.
usage: build_vocab_plus.py av.txt cyev.txt nguyenhuyen_txt_dir"""
import json, os, re, sys, glob, unicodedata
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from build_cam_vocab import lemma, POSV

DOMAIN = re.compile(r"^\((?:thực vật học|động vật học|hàng hải|quân sự|từ cổ|từ hiếm|thơ ca|kỹ thuật|toán học|hoá học|hóa học|vật lý|y học|giải phẫu|địa lý|địa chất|thể dục,thể thao|ngành in|ngành mỏ|điện học|sinh vật học|tôn giáo|pháp lý|thương nghiệp|từ lóng|tiếng địa phương|kiến trúc|âm nhạc|ngôn ngữ học|triết học|sân khấu|nông nghiệp|săn bắn|đánh bài|tin học|kinh thánh|thần thoại|hàng không|đường sắt|nhiếp ảnh|rađiô|raddiô|nghệ thuật)\)")


def load_av(path):
    D = {}
    for line in open(path, encoding="utf-8", errors="ignore"):
        line = unicodedata.normalize("NFC", line)
        if "##" not in line:
            continue
        w, rest = line.rstrip("\n").split("##", 1)
        ipa, body = rest.split("#", 1) if "#" in rest else ("", rest)
        k = w.strip().lower()
        sc = (body.count("*") > 0) * 1000 + min(body.count("|"), 300) - (500 if body.strip().startswith("- (econ)") else 0)
        if k not in D or sc > D[k][2]:
            D[k] = (ipa.strip().strip("[]/"), body, sc)
    return D


def entry(w, D, IPA, want=None):
    ipa, body, _ = D[w]
    blocks, cur = [], None
    for part in body.split("|"):
        part = part.strip()
        if part.startswith("*"):
            cur = {"pos": next((v for k, v in POSV if k in part.lower()), ""), "m": [], "dm": [], "ex": []}; blocks.append(cur)
        elif part.startswith("@"):
            break
        elif part.startswith("-"):
            if cur is None:
                cur = {"pos": "", "m": [], "dm": [], "ex": []}; blocks.append(cur)
            m = re.sub(r"^\((?:thông tục|từ mỹ,nghĩa mỹ|nghĩa bóng|econ)\)\s*", "", part[1:].strip())
            if not m:
                continue
            (cur["dm"] if DOMAIN.match(m) else cur["m"]).append(m[:60])
        elif part.startswith("=") and cur is not None and len(cur["ex"]) < 2:
            cur["ex"].append(part[1:].strip())
    blocks = [b for b in blocks if b["m"] or b["dm"]]
    if not blocks:
        return None
    b = next((x for x in blocks if x["m"] and want and x["pos"] == want), None) or next((x for x in blocks if x["m"]), blocks[0])
    means = (b["m"] or b["dm"])[:2]
    ip = IPA.get(w) or ipa
    ex = next((e for e in b["ex"] if len(e.split()) >= 4), b["ex"][0] if b["ex"] else "")
    return {"w": w, "pos": b["pos"], "vi": "; ".join(means), "ipa": ("/" + ip + "/") if ip else "", "fam": "", "col": [], "ex": ex[:140]}

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
A = os.path.join(ROOT, "assets")
VN = {"GROWING UP": "Lớn lên & các mối quan hệ", "MENTAL AND PHYSICAL DEVELOPMENT": "Phát triển thể chất & trí tuệ", "KEEPING FIT": "Ăn uống, sức khỏe & tập luyện",
      "LIFESTYLES": "Lối sống & giải trí", "STUDENT LIFE": "Đời sinh viên & học thuật", "EFFECTIVE COMMUNICATION": "Giao tiếp & ngôn ngữ", "ON THE MOVE": "Du lịch & đi lại",
      "THROUGH THE AGES": "Thời gian & lịch sử", "THE NATURAL WORLD": "Thế giới tự nhiên, động thực vật", "REACHING FOR THE SKIES": "Vũ trụ & các hành tinh",
      "DESIGN AND INNOVATION": "Thiết kế, xây dựng & kỹ thuật", "INFORMATION TECHNOLOGY": "Công nghệ thông tin", "THE MODERN WORLD": "Toàn cầu hóa & xu hướng",
      "URBANISATION": "Đô thị hóa: vấn đề & giải pháp", "THE GREEN REVOLUTION": "Môi trường, khí hậu & ô nhiễm", "THE ENERGY CRISIS": "Khủng hoảng năng lượng",
      "TALKING BUSINESS": "Kinh doanh & công việc", "THE LAW": "Luật pháp & tội phạm", "THE MEDIA": "Truyền thông & báo chí", "THE ARTS": "Nghệ thuật & văn hóa"}
CV_R = [1, 1, 1, 1, 1, 2, 2, 2, 2, 2, 2, 2, 2, 3, 3, 3, 3, 3, 3, 3]
ICON = ["🌱", "🪨", "🟡", "👶", "🔥"]
POSMAP = {"nouns": "n.", "noun": "n.", "verbs": "v.", "verb": "v.", "adjectives": "adj.", "adverbs": "adv.", "idioms": "idiom"}


def clean(w):
    w = re.sub(r"\([^)]*\)", "", w).strip(" -,.;:")
    return re.sub(r"\s+", " ", w)


def mk(w, D, IPA, pos=None):
    lw = w.lower()
    key = lw if lw in D else (lemma(lw, D) if " " not in lw else None)
    if not key:
        return None
    return entry(key, D, IPA, pos)


def split(words, n=25):
    if len(words) <= n + 8:
        return [words]
    k = -(-len(words) // n)
    m = -(-len(words) // k)
    return [words[i:i + m] for i in range(0, len(words), m)]


def src_cambridge(D, IPA):
    U = json.load(open(os.path.join(ROOT, "tools", "data", "cam_vocab_ielts_units.json"), encoding="utf-8"))
    decks = []
    for i, (title, parts) in enumerate(U.items()):
        seen, words = set(), []
        for p, lst in parts.items():
            for w in lst:
                w = clean(w)
                if not w or w.lower() in seen:
                    continue
                e = mk(w, D, IPA, POSMAP.get(p))
                if e:
                    seen.add(e["w"]); words.append(e)
        r = CV_R[i]
        chunks = split(words)
        for j, ch in enumerate(chunks):
            decks.append({"r": r, "src": "camvocab", "t": f"{ICON[r]} 📘 Cambridge Vocab U{i + 1} · {VN.get(title, title.title())}" + (f" ({j + 1}/{len(chunks)})" if len(chunks) > 1 else ""), "w": ch})
    return decks


CY_VN = {"Addition, equation & conclusion": "Từ nối: thêm ý, tương đồng, kết luận", "Around the world": "Quốc gia, khu vực, quốc tịch", "Changes 1": "Mô tả xu hướng (Task 1)",
         "Changes 2": "Động từ chỉ sự thay đổi", "Condition": "Điều kiện: provided, unless…", "Confusing words & false friends 1": "Từ dễ nhầm 1",
         "Confusing words & false friends 2": "Từ dễ nhầm 2", "Context & meaning 1": "Ngữ cảnh & nghĩa 1", "Context & meaning 2": "Ngữ cảnh & nghĩa 2",
         "Context & meaning 3": "Ngữ cảnh & nghĩa 3", "Contrast & comparison": "Đối lập & so sánh", "Emphasis & misunderstanding": "Nhấn mạnh & hiểu lầm",
         "Focusing attention": "Thu hút sự chú ý", "Generalisations & specifics": "Khái quát & cụ thể", "Groups": "Danh từ chỉ nhóm", "How something works": "Mô tả cách vận hành (process)",
         "Joining / becoming part of something bigger": "Gia nhập, hợp nhất", "Likes & dislikes": "Thích & ghét", "Location & direction": "Vị trí & phương hướng (map)",
         "Modified words": "Tiền tố, hậu tố", "Objects & actions": "Đồ vật & hành động", "Obligation & option": "Bắt buộc & lựa chọn", "Opinion, attitude & belief": "Quan điểm, thái độ, niềm tin",
         "Opposites: adjectives": "Tính từ trái nghĩa", "Opposites: verbs": "Động từ trái nghĩa", "Ownership, giving, lending & borrowing": "Sở hữu, cho, mượn",
         "Phrasal verbs 1": "Cụm động từ 1", "Phrasal verbs 2": "Cụm động từ 2", "Phrasal verbs 3": "Cụm động từ 3", "Phrasal verbs 4": "Cụm động từ 4",
         "Presenting an argument": "Trình bày lập luận (Task 2)", "Reason & result": "Nguyên nhân & kết quả", "Shape & feature": "Hình dạng & đặc điểm",
         "Size, quantity & dimension": "Kích thước, số lượng", "Spelling": "Từ hay viết sai chính tả", "Stopping something": "Dừng, chấm dứt", "Success & failure": "Thành công & thất bại",
         "Task commands": "Từ ra lệnh trong đề bài", "Time": "Thời gian", "Useful Interview expressions": "Cụm hữu ích khi phỏng vấn/Speaking", "Architecture": "Kiến trúc",
         "The arts": "Nghệ thuật", "Business & industry": "Kinh doanh & công nghiệp", "Children & the family": "Trẻ em & gia đình", "Crime & the law": "Tội phạm & luật pháp",
         "Education": "Giáo dục", "The environment": "Môi trường", "Food & diet": "Thực phẩm & chế độ ăn", "Geography": "Địa lý", "Global problems": "Vấn đề toàn cầu",
         "Healthcare": "Y tế", "The media": "Truyền thông", "Men & women": "Nam & nữ, bình đẳng giới", "Money & finance": "Tiền & tài chính", "On the road": "Giao thông",
         "Science & technology": "Khoa học & công nghệ", "Sport": "Thể thao", "Town & country": "Thành thị & nông thôn", "Travel": "Du lịch", "Work": "Công việc"}
CY_R2 = {"Changes 1", "Changes 2", "Context & meaning 3", "Generalisations & specifics", "How something works", "Opinion, attitude & belief", "Presenting an argument",
         "Reason & result", "Task commands", "Confusing words & false friends 2", "Emphasis & misunderstanding", "Focusing attention"}
CY_R1 = {"Around the world", "Likes & dislikes", "Location & direction", "Objects & actions", "Opposites: adjectives", "Opposites: verbs", "Phrasal verbs 1", "Phrasal verbs 2",
         "Phrasal verbs 3", "Phrasal verbs 4", "Spelling", "Time", "Shape & feature", "Size, quantity & dimension", "Ownership, giving, lending & borrowing", "Groups", "Sport", "Travel", "On the road", "Food & diet"}
CY_R3 = {"Architecture", "Business & industry", "Crime & the law", "Global problems", "Healthcare", "Men & women", "Money & finance", "Science & technology", "The arts", "The media", "Geography"}


def cy_realm(t):
    if t in CY_R1: return 1
    if t in CY_R3: return 3
    return 2


def src_cyev(path, D, IPA):
    L = open(path, encoding="utf-8").read().split("\n")
    start = next(i for i, l in enumerate(L) if re.match(r"\s*Page 1 Addition", l))
    secs, cur = [], None
    for l in L[start:]:
        m = re.match(r"\s*Pages? [\d –-]+\s+(.+?)\s*$", l)
        if m and m.group(1) in CY_VN:
            cur = [m.group(1), []]; secs.append(cur); continue
        if cur and not re.search(r"^\s*(answers|Answers)\s*$", l):
            cur[1].append(l)
    decks = []
    for t, lines in secs:
        txt = " ".join(lines)
        txt = re.sub(r"\([^)]*\)", " ", txt)
        toks = []
        for m in re.finditer(r"\d+\.\s+([A-Za-z][A-Za-z’' \-/]{1,60}?)(?=,\s*\d+\.|\s*$|\s+\d+\s*$|\s{2,})", txt):
            for a in m.group(1).split("/"):
                a = a.strip(" .,’'").replace("’", "'")
                if a: toks.append(a)
        # bảng từ (module 1 dạng bảng)
        for l in lines[:40]:
            for c in re.split(r"\s{3,}", l.strip()):
                if re.fullmatch(r"[a-z][a-z’' \-]{2,30}", c): toks.append(c)
        seen, words = set(), []
        for a in toks:
            a2 = a.lower()
            cand = [a2] + ([a2.split()[-1]] if len(a2.split()) == 1 else [])
            e = mk(a2, D, IPA) if len(a2.split()) <= 4 else None
            if e and e["w"] not in seen and len(e["w"]) > 2:
                seen.add(e["w"]); words.append(e)
        if len(words) < 6:
            continue
        r = cy_realm(t)
        chunks = split(words)
        for j, ch in enumerate(chunks):
            decks.append({"r": r, "src": "cyev", "t": f"{ICON[r]} 📙 Check Your Vocab · {CY_VN[t]}" + (f" ({j + 1}/{len(chunks)})" if len(chunks) > 1 else ""), "w": ch})
    return decks


NH = {"daily-routines": (0, "⏰ Thói quen hằng ngày"), "free-time": (0, "🎮 Thời gian rảnh"), "family": (1, "👪 Gia đình"), "appearance-character-traits": (1, "🧑 Ngoại hình & tính cách"),
      "friendship": (1, "🤝 Tình bạn"), "work": (1, "💼 Công việc"), "money": (1, "💰 Tiền bạc"), "languages": (1, "🗣️ Ngôn ngữ"), "makeup": (1, "💄 Trang điểm & làm đẹp"),
      "Tiền tố hậu tố": (1, "🧬 Tiền tố & hậu tố"), "education": (2, "🎓 Giáo dục"), "social-media": (2, "📱 Mạng xã hội"), "covid-19": (2, "🦠 Covid-19 & dịch bệnh"),
      "crime": (2, "🚔 Tội phạm"), "poverty": (2, "🏚️ Nghèo đói"), "cohabitation": (2, "🏠 Sống thử"), "global-warming": (2, "🌡️ Nóng lên toàn cầu"),
      "plastic-pollution": (2, "🧴 Ô nhiễm nhựa"), "Writing Task 1": (2, "📊 Writing Task 1 (process, biểu đồ)"), "genetically-modified-food": (3, "🧬 Thực phẩm biến đổi gen")}


def nh_key(fn):
    for k in NH:
        if k in fn:
            return k


def src_nh(d, D, IPA):
    decks = []
    for f in sorted(glob.glob(os.path.join(d, "*.txt"))):
        k = nh_key(os.path.basename(f))
        if not k:
            continue
        raw = unicodedata.normalize("NFC", open(f, encoding="utf-8").read())
        # gộp dòng bullet bị xuống dòng
        items, cur = [], None
        exs = []
        for l in raw.split("\n"):
            s = l.strip()
            if re.match(r"^(•|\d+\.)\s+", s):
                if cur: items.append(cur)
                cur = re.sub(r"^(•|\d+\.)\s+", "", s)
            elif cur is not None and s and l.startswith("    ") and not re.match(r"^[A-ZĐ]", s[:1] if False else "x"):
                cur += " " + s
            else:
                if cur: items.append(cur); cur = None
        if cur: items.append(cur)
        words, seen = [], set()
        if k == "Tiền tố hậu tố":
            for m in re.finditer(r"([a-z][a-z\-]{3,})\s*\((n|v|adj|adv)\)\s*:\s*([^\n]+?)(?=\s{3,}|$)", raw, re.M):
                w0 = m.group(1)
                if w0 in seen: continue
                seen.add(w0); ip = IPA.get(w0, "")
                words.append({"w": w0, "pos": m.group(2) + ".", "vi": m.group(3).strip()[:80], "fam": "", "col": [], "ex": "", "ipa": ("/" + ip + "/") if ip else ""})
            items = []
        for it in items:
            if ":" not in it:
                if re.search(r"[a-z]{3,}.*\.\s*$", it) and len(it.split()) > 6:
                    exs.append(it)
                continue
            left, vi = it.rsplit(":", 1)
            vi = vi.strip(" .")
            if not vi or re.search(r"[A-Za-z]{4,}\s+[A-Za-z]{4,}\s+[A-Za-z]{4,}", vi) and not re.search(r"[ạảãàáâậầấẩẫăắằẳẵặđêềếểễệôồốổỗộơờớởỡợưừứửữựíìỉĩịúùủũụ]", vi):
                continue
            parts = [p.strip() for p in left.split("=")]
            head = parts[0]
            syn = [p for p in parts[1:] if len(p.split()) <= 6]
            defn = next((p for p in parts[1:] if len(p.split()) > 6), "")
            pos = "adj." if "(adj)" in head else "n." if "(n)" in head else "v." if "(v)" in head else ("v. phr" if head.startswith("to ") else "phr." if " " in head else "")
            head = re.sub(r"\((adj|n|v|adv)\)", "", head).strip()
            if not head or len(head) > 70 or head.lower() in seen:
                continue
            seen.add(head.lower())
            w1 = head.split()[0] if " " not in head else ""
            ipa = IPA.get(head.lower(), "")
            words.append({"w": head, "pos": pos, "vi": vi[:90], "fam": ("= " + "; ".join(syn)) if syn else "", "col": syn[:3], "ex": "", "def": defn[:140], "ipa": ("/" + ipa + "/") if ipa else ""})
        # ví dụ: câu tiếng Anh trong phần ví dụ chứa cụm/từ chính
        sents = [s.strip() for s in re.findall(r"[A-Z][^\n]{25,220}?[.!?](?=\s)", raw) if not re.search(r"[ạảãàáậầấđêềếệôồốộơờớợưừứự]", s)]
        for w in words:
            key = re.sub(r"^to\s+", "", w["w"].lower()).split("/")[0]
            key = re.sub(r"\.\.\.|…|\bsomeone\b|\bsomebody\b|\bsomething\b|\bone's\b|\byour\b|\bmy\b|\bhis\b|\bher\b", " ", key)
            toks = [t for t in re.findall(r"[a-z\-']+", key) if t not in ("a", "an", "the", "to", "of", "in", "on", "and", "or", "be", "for", "with")]
            if not toks or len(" ".join(toks)) < 5:
                continue
            stems = [t[:max(4, len(t) - 2)] for t in toks]
            for s in sents:
                sl = s.lower()
                if all(st in sl for st in stems) and (len(toks) > 1 or len(toks[0]) > 6):
                    w["ex"] = s[:200]; break
        r, title = NH[k]
        chunks = split(words, 30)
        for j, ch in enumerate(chunks):
            decks.append({"r": r, "src": "nh", "t": f"{ICON[r]} 📗 Chủ đề IELTS · {title}" + (f" ({j + 1}/{len(chunks)})" if len(chunks) > 1 else ""), "w": ch})
    return decks


def main():
    D = load_av(sys.argv[1])
    IPA = json.load(open(os.path.join(A, "ipa_words.json"), encoding="utf-8"))
    decks = src_nh(sys.argv[3], D, IPA) + src_cambridge(D, IPA) + src_cyev(sys.argv[2], D, IPA)
    out = []
    for d in decks:  # gộp bộ quá nhỏ (< 12 từ) vào bộ nhỏ trước đó cùng nguồn + cảnh giới
        prev = next((x for x in reversed(out) if x["src"] == d["src"] and x["r"] == d["r"] and x.get("small")), None)
        if len(d["w"]) < 12 and prev and len(prev["w"]) + len(d["w"]) <= 30:
            prev["w"] += d["w"]; prev["t"] += " + " + d["t"].split("· ", 1)[1]; continue
        if len(d["w"]) < 12: d["small"] = 1
        out.append(d)
    for d in out: d.pop("small", None); d["w"] = [{k: v for k, v in w.items() if k != "def" or v} for w in d["w"]]
    decks = sorted(out, key=lambda d: d["r"])
    json.dump(decks, open(os.path.join(A, "vocab_plus.json"), "w", encoding="utf-8"), ensure_ascii=False, separators=(",", ":"))
    from collections import Counter
    c = Counter(d["src"] for d in decks); n = Counter()
    for d in decks: n[d["src"]] += len(d["w"])
    print({k: (c[k], n[k]) for k in c}, "realms", Counter(d["r"] for d in decks))


if __name__ == "__main__":
    main()
