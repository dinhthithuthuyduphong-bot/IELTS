"""Tatoeba: câu tiếng Anh có audio NGƯỜI THẬT + bản dịch Việt do người đóng góp -> tools/data/tato.json
Không sửa câu, chỉ lọc. Dùng: python3 tools/build_tato.py <thư mục có a.bz2 e.bz2 v.bz2 l.bz2>
Mỗi dòng: [id câu, tiếng Anh, tiếng Việt, mức 0-2, chỉ số người đọc]; u = [[tên, giấy phép]]"""
import bz2, collections, json, os, re, sys, unicodedata
D = sys.argv[1]; R = lambda f: [l.rstrip("\n").split("\t") for l in bz2.open(os.path.join(D, f), "rt", encoding="utf-8")]
eng = {x[0]: x[2] for x in R("e.bz2")}; vie = {x[0]: x[2] for x in R("v.bz2")}
L = collections.defaultdict(list)
for x in R("l.bz2"): L[x[0]].append(x[1])
CONN = re.compile(r"\b(because|when|if|although|though|while|who|which|that|before|after|until|since|so|unless|whether|where|what|how|why|whenever|but|than|as soon as|as long as)\b", re.I)
BAD = re.compile(r"\b(kill|suicide|sex|rape|drunk|naked|die|died|dead|murder|shit|fuck|damn|hell|bitch|bastard|idiot|whore|gun|shot|hang|terrorist|jew|jews|islam|muslim|hitler|nazi|cocaine|drugs?|virgin|prostitute|corpse|stupid|ass)\b", re.I)
BADV = re.compile(r"\b(mày|tao|đéo|đm|chết|giết|tự tử|ngu)\b", re.I)
viok = lambda v: re.search(r"[ăâđêôơưàáảãạèéẻẽẹìíỉĩịòóỏõọùúủũụỳýỷỹỵấầẩẫậắằẳẵặếềểễệốồổỗộớờởỡợứừửữự]", v.lower())
U, rows, seen = [], [], set()
for sid, aid, user, lic, *_ in R("a.bz2"):
    if not lic.startswith("CC") or sid not in eng or sid not in L: continue
    e = eng[sid].strip(); n = len(e.split()); key = re.sub(r"[^a-z]", "", e.lower())
    vs = [re.sub(r"\s+", " ", vie[v]).strip() for v in L[sid] if v in vie]
    vs = [v for v in vs if viok(v) and not BADV.search(v) and len(v.split()) >= .6 * n]
    if not vs or key in seen or BAD.search(e): continue
    c = CONN.search(e)
    lv = 2 if n >= 10 and c else 1 if n >= 7 and c else 0 if 5 <= n <= 6 else None
    if lv is None: continue
    seen.add(key); u = [user, lic]
    if u not in U: U.append(u)
    v = vs[0]; v = v[0].upper() + v[1:]; v = re.sub(r"\s+([,.!?])", r"\1", v)
    rows.append([int(sid), e, v, lv, U.index(u)])
z = [r for r in rows if r[3] == 0]; step = max(1, len(z) // 700)
rows = [r for r in rows if r[3]] + z[::step]
print(collections.Counter(r[3] for r in rows), U)
fn = os.path.join(os.path.dirname(os.path.abspath(__file__)), "data", "tato.json")
json.dump({"u": U, "s": rows}, open(fn, "w", encoding="utf-8"), ensure_ascii=False, separators=(",", ":")); print(os.path.getsize(fn))
