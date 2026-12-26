"""OneStopQA (CC BY-SA 4.0, github.com/berzak/onestop-qa) -> tools/data/osqa.json
Giữ nguyên văn bài đọc và câu hỏi, chỉ đổi thẻ đánh dấu thành vị trí ký tự.
Dùng: python3 tools/build_osqa.py <thư mục annotated_articles>
p = [{e,i,a: văn bản 3 cấp, q:[{q, o:[đúng, hiểu sai, nhầm chỗ, bài không nói], A:{e,i,a:[s,t]}, D:{...}}]}]"""
import sys, re, glob, json, os, html
LV = {"Ele": "e", "Int": "i", "Adv": "a"}
def spans(t):
    out, pos, op, sp = [], 0, {}, {}
    for tok in re.split(r"(</?[AD]\d>)", t.strip()):
        m = re.fullmatch(r"<(/?)([AD]\d)>", tok)
        if not m:
            out.append(tok); pos += len(tok)
        elif m[1]:
            sp.setdefault(m[2], [op[m[2]], pos])
        else:
            op[m[2]] = pos
    return "".join(out), sp
res = []
for f in sorted(glob.glob(os.path.join(sys.argv[1], "*.txt"))):
    P = re.split(r"^# Paragraph\s*$", open(f, encoding="utf-8-sig").read(), flags=re.M)
    title = [x.strip() for x in P[0].split("\n") if x.strip() and not x.startswith("#")][0]
    ps = []
    for p in P[1:]:
        o, sp = {}, {}
        for k, v in re.findall(r"^(Adv|Int|Ele):\s*(.*)$", p, flags=re.M):
            o[LV[k]], sp[LV[k]] = spans(v)
        o["q"] = []
        for n, m in enumerate(re.findall(r"^Q\d*:\s*(.*)\n+a:\s*(.*)\n+b:\s*(.*)\n+c:\s*(.*)\n+d:\s*(.*)", p, flags=re.M), 1):
            x = [y.strip() for y in m]
            o["q"].append({"q": x[0], "o": x[1:], "A": {l: sp[l].get(f"A{n}") for l in "eia"}, "D": {l: sp[l].get(f"D{n}") for l in "eia"}})
        ps.append(o)
    res.append({"id": "os" + re.sub(r"[^a-z0-9]", "", title.lower())[:22], "t": title, "p": ps})
assert len({a["id"] for a in res}) == len(res)
qs = [(a["t"], q) for a in res for p in a["p"] for q in p["q"]]
for t, q in qs:
    if not all(q["A"].values()) or len(set(q["o"])) != 4 or not all(q["o"]): print("XEM LẠI", t, q)
    if not all(q["D"].values()): print("thiếu D", t[:30], q["q"][:50])
json.dump(res, open(os.path.join(os.path.dirname(__file__), "data", "osqa.json"), "w", encoding="utf-8"), ensure_ascii=False, separators=(",", ":"))
print(len(res), "bài", len(qs), "câu", os.path.getsize(os.path.join(os.path.dirname(__file__), "data", "osqa.json")))
