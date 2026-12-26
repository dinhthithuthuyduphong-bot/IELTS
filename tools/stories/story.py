import re,json
def cut(t):return t[t.index('***',t.index('*** START')+4)+3:t.index('*** END')]
d=set(l.split()[0].split('(')[0] for l in open('pylib/pocketsphinx/model/en-us/cmudict-en-us.dict'))
def clean(b):
    b=re.sub(r'\[Illustration[^\]]*\]','',b);b=re.sub(r'\[\d+\]|\[Footnote[^\]]*\]','',b);b=b.replace('_','')
    ps=[re.sub(r'\s+',' ',p).strip() for p in re.split(r'\n\s*\n',b)]
    return [p for p in ps if p]
def aesop():
    t=cut(open('aesop.txt',encoding='utf-8-sig').read().replace('\r',''));o={}
    P=re.split(r'\n{3,}(?=[A-Z][A-Z ,\'’\-]+\n)',t)
    for p in P:
        h,_,b=p.partition('\n');h=h.strip()
        if len(b.split())>40 and re.fullmatch(r"[A-Z ,'’\-]+",h):
            c=clean(b);o[re.sub('[^a-z]','',h.lower())]={'t':h,'p':c}
    return o
def fifty():
    t=cut(open('fifty.txt',encoding='utf-8-sig').read().replace('\r',''));t='\n\n\n\n'+t[t.index('FIFTY FAMOUS STORIES RETOLD.')+28:].lstrip()
    vocab=set(re.findall(r"[a-z]+",t.lower()))
    def dh(m):
        w=m[0];j=w.replace('-','');return j if (j.lower() in d or j.lower() in vocab or j.lower().rstrip('s') in d) else (j if all(len(x)<=4 for x in w.split('-')) and not all(x.lower() in d for x in w.split('-')) else w)
    o={}
    for p in re.split(r"\n{3,}(?=[A-Z][A-Z ,.'’\-\"“”]+\.?\n)",t):
        h,_,b=p.lstrip().partition('\n');h=h.strip().rstrip('.')
        if len(b.split())>60:
            b=re.sub(r"\b[A-Za-z]+(?:-[A-Za-z]+)+\b",dh,b)
            c=[x for x in clean(b)];o[re.sub('[^a-z]','',h.lower())]={'t':h,'p':c}
    return o

import sys
N=lambda s:re.sub('[^a-z]','',s.lower())
FIX={'thefoxandtheleoparththeheron':'thefoxandtheleopard'}
def tracks():
    a,f=aesop(),fifty();out=[]
    A=json.load(open('aesopforchildren_1308_librivox.json'))['files'];F=json.load(open('fifty_famous_stories_lc_librivox.json'))['files']
    for x in sorted(A,key=lambda x:x['name']):
        if x['name'].endswith('64kb.mp3'):
            ks=[N(y) for y in re.split('[;:]',x['title'].split(':',1)[1])];out.append((x['name'],[(k,a[k]) for k in ks if k in a]))
    FL=list(f.items())
    for x in F:
        if x['name'].endswith('64kb.mp3') and '_00_' not in x['name']:out.append((x['name'],[FL[int(x['name'].split('_')[1])-1]]))
    return out
def sents(p):
    r=[];
    for q in p:
        c=[x.strip() for x in re.split(r'(?<=[.!?])(?<!Mr\.)(?<!Dr\.)(?<!St\.)(?<!Mrs\.)["”\']?\s+(?=["“\']?[A-Z])',q)]
        m=re.finditer(r'.+?(?:(?<!\bMr)(?<!\bDr)(?<!\bSt)(?<!\bMrs)[.!?]["”\'’]*(?=\s+["“\'‘]?[A-Z]|$)|$)',q)
        r.append([x.group(0).strip() for x in m if x.group(0).strip()])
    return r
