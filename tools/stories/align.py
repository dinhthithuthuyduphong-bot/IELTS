
import sys,re,json,math,subprocess,difflib,collections,os
sys.path.insert(0,'pylib');sys.path.insert(0,'.')
import story
from pocketsphinx import Decoder
M='pylib/pocketsphinx/model/en-us/'
D=story.d
W=lambda s:[w.strip("'") for w in re.findall(r"[a-z']+",s.lower().replace('’',"'")) if w.strip("'")]
INTRO="this is a librivox recording all librivox recordings are in the public domain for more information or to volunteer please visit librivox dot org|chapter section one two three four five six seven eight nine ten of the by read by|fables|end of story|recording by|laura caldwell|fifty famous stories retold by james baldwin".split('|')
def arpa(S,fn):
    u=collections.Counter();b=collections.Counter()
    for s in S:
        s=['<s>']+[w for w in s if w in D]+['</s>'];u.update(s);b.update(zip(s,s[1:]))
    n=sum(u.values());V=sorted(u);ctx=collections.Counter()
    for (x,y),c in b.items():ctx[x]+=c
    with open(fn,'w') as f:
        f.write(f"\\data\\\nngram 1={len(V)}\nngram 2={len(b)}\n\n\\1-grams:\n")
        for w in V:f.write(f"{math.log10(u[w]/n):.4f} {w} -1.0\n")
        f.write("\n\\2-grams:\n")
        for (x,y),c in sorted(b.items()):f.write(f"{math.log10(.9*c/ctx[x]):.4f} {x} {y}\n")
        f.write("\n\\end\\\n")
def run(t):
    name,items=t;out='al/'+name[:-4]+'.json'
    if os.path.exists(out):return
    S=[]
    for k,v in items:
        S.append((k,-1,-1,v['t']))
        for i,p in enumerate(story.sents(v['p'])):
            for j,s in enumerate(p):S.append((k,i,j,s))
    lm='al/'+name+'.lm';arpa([W(s[3]) for s in S]*4+[W(x) for x in INTRO],lm)
    raw=subprocess.run(['ffmpeg','-v','error','-i','au/'+name,'-ar','16000','-ac','1','-f','s16le','-'],capture_output=True).stdout
    dec=Decoder(hmm=M+'en-us',lm=lm,dict=M+'cmudict-en-us.dict',logfn='/dev/null',beam=1e-60,wbeam=1e-40,lw=8)
    H=[]
    B=16000*2*30
    dec.start_utt();dec.process_raw(raw,False,True);dec.end_utt()
    for s in dec.seg():
        w=re.sub(r'\(\d\)','',s.word)
        if re.match(r"[a-z']",w):H.append((w,s.start_frame/100,s.end_frame/100))
    T=[(w,n) for n,s in enumerate(S) for w in W(s[3])]
    sm=difflib.SequenceMatcher(None,[x[0] for x in T],[x[0] for x in H],autojunk=False);mt={}
    for i,j,n in sm.get_matching_blocks():
        for q in range(n):mt[i+q]=H[j+q]
    r=[];p=0
    for n,s in enumerate(S):
        L=len(W(s[3]));ix=[i for i in range(p,p+L) if i in mt]
        r.append({'k':s[0],'i':s[1],'j':s[2],'s':s[3],'n':L,'m':len(ix),'f':ix[0]-p if ix else None,'l':L-1-(ix[-1]-p) if ix else None,'a':mt[ix[0]][1] if ix else None,'b':mt[ix[-1]][2] if ix else None});p+=L
    json.dump({'name':name,'dur':len(raw)/32000,'s':r},open(out,'w'))
if __name__=='__main__':
    import multiprocessing as mp;os.makedirs('al',exist_ok=True)
    T=story.tracks()
    if len(sys.argv)>1:T=[x for x in T if sys.argv[1] in x[0]]
    with mp.Pool(4) as P:
        for _ in P.imap_unordered(run,T):pass
