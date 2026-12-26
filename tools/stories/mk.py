import json,glob,re,os,sys,collections
sys.path.insert(0,'.');import story
raw=open('aesop.txt',encoding='utf-8-sig').read().replace('\r','')
IT={re.sub(r'\s+',' ',m).strip() for m in re.findall(r'\n\n_([^_]{8,300})_\n',raw)}
V=json.load(open('../../assets/vocab.json'))+json.load(open('../../assets/vocab_cam.json'))+json.load(open('../../assets/vocab_plus.json'))
VW={w['w'].lower() for d in V for w in d['w']};DI=json.load(open('../../assets/dict_envi.json'))
STOP=set("that this with from have they them then than were what when where which while your yours their there these those into would could should shall will been being some such very more most must also only just upon ever never even about after again before because said says whom whose here does done like much many each every other another himself herself itself themselves till enough nothing first over under".split())
OLD=set("thee thou thy hath doth unto whither thither hither nay lest alas".split())
def low(w):
    w=w.lower();return w
known=lambda w:any(x in DI or x in VW for x in (w,w.rstrip('s'),re.sub('ed$','',w),re.sub('ed$','e',w),re.sub('ing$','',w),re.sub('ing$','e',w)))
inv=lambda w:any(x in VW for x in (w,re.sub('s$','',w),re.sub('ed$','',w),re.sub('ed$','e',w),re.sub('ing$','',w),re.sub('ing$','e',w)))
def cap(t):
    s=t.title().replace("'S","'s").replace("’S","’s");return re.sub(r"(?<=\s)(And|The|Of|In|To|At|On|His|With|A|An|Or|Who|For|Their|Her|Be)\b",lambda m:m[0].lower(),s)
out=[];drop=[]
for f in sorted(glob.glob('al/*.json')):
    d=json.load(open(f));G='A' if 'aesop' in f else 'F';by=collections.OrderedDict()
    for x in d['s']:by.setdefault(x['k'],[]).append(x)
    allT=[x for x in d['s']]
    src=dict(sum((v for n,v in story.tracks() if n==d['name']),[]))
    for k,L in by.items():
        body=[x for x in L if x['i']>=0 and re.search('[A-Za-z]',x['s'])];n=sum(x['n'] for x in body);m=sum(x['m'] for x in body)
        # thời điểm: nới theo số từ thiếu ở hai đầu, không lấn sang câu bên
        ln=[];bad=0
        for z,x in enumerate(body):
            g=allT.index(x);pb=next((y['b'] for y in reversed(allT[:g]) if y['b'] is not None),0);na=next((y['a'] for y in allT[g+1:] if y['a'] is not None),d['dur'])
            if x['a'] is None:
                a,b,ok=pb+.05,max(pb+.3,na-.05),0;bad+=1
            else:
                a=max(pb,x['a']-.18-.38*x['f']);b=min(max(na-.02,x['b']),x['b']+.28+.42*x['l']);r=x['n']/max(.2,b-a)
                ok=int(x['m']>=.8*x['n'] and x['f']<=1 and x['l']<=1 and 1.2<r<5.5)
            ln.append([x['i'],round(a,2),round(b,2),re.sub(r"\b(An|Da|Pyth|Ho)'(?=[a-z]{3})",r'\1',x['s']),ok,x['n']])
        good=sum(l[4] for l in ln)/max(1,len(ln));mono=all(p[1]<q[1] for p,q in zip(ln,ln[1:]))
        if m/n<.85 or good<.7 or not mono or len(ln)<5:drop.append((k,round(m/n,2),round(good,2),mono,len(ln)));continue
        mor=None;last=src[k]['p'][-1]
        if G=='A' and last in IT:
            mor=last
            for l in ln:
                if l[0]==len(src[k]['p'])-1:l[4]=0
        # từ khoét: 1 từ/câu, ưu tiên từ có trong bộ từ của app, rải đều
        cand=[]
        for i,l in enumerate(ln):
            if not l[4] or not 6<=l[5]<=30:continue
            ws=[(t.start(),t[0]) for t in re.finditer(r"[A-Za-z]+(?:['’][a-z]+)?",l[3])];c=[]
            for q,(p,w) in enumerate(ws):
                if q==0 or not re.fullmatch('[a-z]{4,11}',w) or w in STOP or w in OLD or not known(w):continue
                if len(re.findall(r'\b'+w+r'\b',l[3],flags=re.I))>1:continue
                c.append((2*inv(w)+(len(w)>=5)+(q>len(ws)*.4)*.5,p,w))
            if c:cand.append((i,max(c)))
        N=min(10,len(cand));qs=[];used=set()
        for z in range(N):
            seg=cand[z*len(cand)//N:(z+1)*len(cand)//N];seg=[x for x in seg if x[1][2] not in used] 
            if not seg:continue
            b=max(seg,key=lambda x:x[1][0]);used.add(b[1][2]);qs.append([b[0],b[1][1],b[1][2]])
        out.append({'id':G.lower()+k[:26],'t':cap(src[k]['t']),'g':G,'f':d['name'],'m':mor,'l':[l[:5] for l in ln],'q':qs})
out.sort(key=lambda x:x['g'])
assert len({x['id'] for x in out})==len(out)
o={'src':{'A':{'n':'🌱 Ngụ ngôn Aesop (ngắn, dễ)','b':'https://archive.org/download/aesopforchildren_1308_librivox/','u':'https://archive.org/details/aesopforchildren_1308_librivox'},'F':{'n':'🪨 Truyện lịch sử nổi tiếng (dài hơn)','b':'https://archive.org/download/fifty_famous_stories_lc_librivox/','u':'https://archive.org/details/fifty_famous_stories_lc_librivox'}},'s':out}
json.dump(o,open('../../tools/data/stories.json','w'),ensure_ascii=False,separators=(',',':'))
print(len(out),'giữ; bỏ',len(drop),drop);print('câu',sum(len(x['l']) for x in out),'dùng được',sum(l[4] for x in out for l in x['l']),'khoét',sum(len(x['q']) for x in out),collections.Counter(len(x['q']) for x in out),'moral',sum(bool(x['m']) for x in out if x['g']=='A'),'giờ',sum(x['l'][-1][2]-x['l'][0][1] for x in out)/3600)
for x in out[::max(1,len(out)//5)]:print(x['t'],'|',x['m'],'|',[q[2] for q in x['q']])
