#!/usr/bin/env python3
"""tools/grammar/r*.txt → assets/grammar_plus.json
Định dạng:
  @unit <id>                      → các dòng bài tập sau đó được NỐI vào ngân hàng câu hỏi của bài có sẵn
  @new <id> after=<id> r=<0-4> cefr=<..> [gen=<..>] t=<tiêu đề>   → bài mới; các dòng sau là lý thuyết (markdown của app) tới khi gặp @ex
  @ex                             → các dòng sau là bài tập
Dòng bài tập: m|câu|a;b;c;d|i|giải thích · g|câu ___ (gợi ý)|đáp án~đáp án|gt · e|[..]A [..]B [..]C [..]D|X|sửa|gt · t|đề|đáp án~..|gt · o|từ / từ|Câu.|gt"""
import json, os, re, glob
ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
add, units, errs = {}, [], []


def check(line, where):
    f = line.split("|")
    k = f[0]
    ok = {"m": len(f) == 5 and len(f[2].split(";")) >= 3 and f[3].isdigit() and int(f[3]) < len(f[2].split(";")),
          "g": len(f) == 4 and "___" in f[1], "t": len(f) == 4, "o": len(f) == 4 and "/" in f[1],
          "e": len(f) == 5 and len(re.findall(r"\[[^\]]+\][A-D]", f[1])) == 4 and f[2] in "ABCD" and len(f[2]) == 1}.get(k, False)
    if not ok:
        errs.append(f"{where}: {line[:90]}")


for fn in sorted(glob.glob(os.path.join(ROOT, "tools", "grammar", "r*.txt"))):
    cur, mode = None, None
    for n, raw in enumerate(open(fn, encoding="utf-8"), 1):
        line = raw.rstrip("\n")
        if line.startswith("@unit "):
            cur = add.setdefault(line.split()[1], []); mode = "ex"; continue
        if line.startswith("@new "):
            meta = dict(re.findall(r"(\w+)=(\S+)", line.split(" t=")[0]))
            u = {"id": line.split()[1], "after": meta["after"], "r": int(meta["r"]), "cefr": meta["cefr"], "t": line.split(" t=", 1)[1].strip(), "th": [], "ex": []}
            if meta.get("gen"): u["gen"] = meta["gen"]
            units.append(u); cur = u; mode = "th"; continue
        if line.startswith("@ex"):
            mode = "ex"; continue
        if mode == "th":
            cur["th"].append(line); continue
        if not line.strip() or line.startswith("//"):
            continue
        check(line, f"{os.path.basename(fn)}:{n}")
        (cur["ex"] if isinstance(cur, dict) else cur).append(line)
for u in units:
    u["th"] = "\n".join(u["th"]).strip()
if errs:
    print("\n".join(errs)); raise SystemExit("❌ lỗi định dạng")
json.dump({"add": add, "units": units}, open(os.path.join(ROOT, "assets", "grammar_plus.json"), "w", encoding="utf-8"), ensure_ascii=False, separators=(",", ":"))
print("add:", sum(map(len, add.values())), "câu cho", len(add), "bài cũ · new:", len(units), "bài,", sum(len(u["ex"]) for u in units), "câu")
