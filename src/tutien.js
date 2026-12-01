/* =========================================================
   ☯️ HỆ THỐNG TU TIÊN: cảnh giới, tầng, linh thạch, tâm ma
   ========================================================= */
function J(id){try{const e=document.getElementById(id);return e?JSON.parse(e.textContent):null;}catch(e){return null;}}
const VDATA=J("data-vocab")||[];
const COMM=J("data-comm")||[];
const BOOKS_META=J("data-books-meta")||[];
const REALMS=[{n:"Luyện Khí",en:"Qi Refining",ic:"🌱"},{n:"Trúc Cơ",en:"Foundation",ic:"🪨"},{n:"Kim Đan",en:"Golden Core",ic:"🟡"},{n:"Nguyên Anh",en:"Nascent Soul",ic:"👶"},{n:"Hóa Thần",en:"Spirit Transformation",ic:"🔥"}];
PHASES.forEach((p,i)=>{p.name=`${REALMS[i].ic} ${REALMS[i].n} Kỳ`;});
function realm(){const p=curPhase();return p<0?REALMS.length:p;}
function realmName(i){return i>=REALMS.length?"☁️ Phi Thăng":`${REALMS[i].ic} ${REALMS[i].n} Kỳ`;}
function lockTag(r){return r>realm()?` 🔒 (mở ở ${REALMS[r].n} Kỳ)`:"";}
function skillFrac(p){return Object.entries(PHASES[p].skills).map(([k,s])=>{let d=0;for(let i=0;i<s[0];i++)if(S.hours[p+"-"+k+"-"+i])d++;return {k,f:d/s[0]};});}
function layerInfo(){const p=curPhase();if(p<0)return {done:true};const fr=skillFrac(p);const avg=fr.reduce((a,x)=>a+x.f,0)/fr.length;const mn=fr.reduce((a,x)=>x.f<a.f?x:a,fr[0]);
  const raw=Math.min(9,1+Math.floor(avg*9));const cap=Math.min(9,1+Math.floor(mn.f*9)+2);const t=Math.min(raw,cap);
  return {p,t,avg,fr,stuck:raw>cap?mn:null,stage:t<=3?"Sơ kỳ":t<=6?"Trung kỳ":"Hậu kỳ",full:avg>=0.9&&mn.f>=0.9};}
function levelTitle(){const L=layerInfo();if(L.done)return "☁️ Phi Thăng: IELTS 7.5";return `${REALMS[L.p].ic} ${REALMS[L.p].n} Kỳ · tầng ${L.t}`;}
function layerText(L){return L.full?"Đại viên mãn":L.stage;}
const TU_MSGS=["Đạo tâm kiên định, tâm ma tự tan.","Tích tiểu thành đại: 1 giờ tu luyện hôm nay là 1 bước gần Phi Thăng.","Sư phụ dặn: bế quan 5 phút cũng là bế quan.","Một ngày không tu luyện, linh lực hao một phần.","Thiên đạo thù cần (trời thưởng người chăm). Bắt đầu thôi đạo hữu!","Vạn trượng cao lâu bình địa khởi: band 7.5 cũng xây từ từng chữ cái.","Tâm ma lớn nhất là câu “mai học”. Trảm nó ngay hôm nay!"];
function cheer(){const L=layerInfo();if(L.done)return "☁️ Đạo hữu đã Phi Thăng! Đăng ký thi IELTS thật thôi!";const nx=REALMS[L.p+1]?REALMS[L.p+1].n+" Kỳ":"Phi Thăng";
  if(L.stuck)return `⚠️ Gặp bình cảnh! ${SK[L.stuck.k]} mới ${Math.round(L.stuck.f*100)}%, đang kéo chân. Tu luyện thêm ${SK[L.stuck.k]} mới phá được tầng ${L.t+1}.`;
  if(L.full)return `⚡ Đại viên mãn! Lôi kiếp đang tụ trên đỉnh đầu. Hoàn thành điều kiện độ kiếp để đột phá ${nx}!`;
  if(L.t>=7)return `🔥 Cố lên đạo hữu! Đã đến hậu kỳ, sắp vượt lôi kiếp tiến vào ${nx}!`;
  if(L.t>=4)return `🌀 Trung kỳ: linh lực đang tăng đều. Giữ vững đạo tâm, ${9-L.t} tầng nữa là hậu kỳ đại viên mãn.`;
  return pick(["🌱 Sơ kỳ: vạn sự khởi đầu nan. Mỗi giờ tu luyện là một viên gạch đạo cơ.",...TU_MSGS]);}
const PRAISE_TT=["+1 giờ tu luyện, linh lực tăng! ✨","Đạo tâm vững như bàn thạch 💪","Linh khí hội tụ ⚡","Tông môn tự hào về đạo hữu 🏯","Tâm ma đang run sợ 👹"];

function updateStats(){const hd=hoursDone();const L=layerInfo();
  $("#miniStats").innerHTML=`<span>${L.done?"☁️ Phi Thăng":`${REALMS[L.p].ic} <b>${REALMS[L.p].n} ${L.t}</b>`}</span><span>💎 <b>${S.xp}</b></span><span>🔥 <b>${S.streak.n}</b></span><span>👹 <b>${Object.keys(S.wrong).length}</b></span>`;
  if(!$("#levelTitle"))return;$("#levelTitle").textContent=levelTitle();$("#hDone").textContent=hd;$("#streakN").textContent=S.streak.n;$("#xpN").textContent=S.xp;
  if(L.done){$("#bandLine").textContent="≈ IELTS 7.5+";$("#layerBar").innerHTML="";$("#skillBars").innerHTML="";}
  else{$("#bandLine").innerHTML=`<b>${layerText(L)}</b> · ≈ IELTS band ${PHASES[L.p].from} → ${PHASES[L.p].to} · cảnh giới ${L.p+1}/5`;
    $("#layerBar").innerHTML=Array.from({length:9},(_,i)=>`<i class="${i<L.t?"on":""}" title="Tầng ${i+1}"></i>`).join("");
    $("#skillBars").innerHTML=L.fr.map(x=>`<div class="sk"><span>${SK[x.k]}</span><div class="bar" style="height:8px"><i style="width:${x.f*100}%"></i></div><span class="small">${Math.round(x.f*100)}%</span></div>`).join("");}
  $("#fBank").textContent=Math.floor(S.focusBank);$("#fTotal").textContent=Math.floor(S.focusTotal);}

function setHour(id,on){const before=layerInfo();if(on){S.hours[id]=1;S.xp+=20;touch();}else{delete S.hours[id];S.xp=Math.max(0,S.xp-20);}save();
  const after=layerInfo();if(on){toast(pick(PRAISE_TT));hearts(6);if(!after.done&&!before.done&&after.p===before.p&&after.t>before.t)setTimeout(()=>{toast(`🌟 Đột phá! ${REALMS[after.p].n} Kỳ tầng ${after.t}!`,4000);hearts(25);},600);
    if(!after.done&&after.stuck&&(!before.stuck||before.stuck.k!==after.stuck.k))setTimeout(()=>toast(`⚠️ Bình cảnh: ${SK[after.stuck.k]} đang tụt lại!`,4000),1200);}
  updateStats();updatePlanCounts();}

function spkPlus(){const r=Math.min(realm(),4);S.spkR[r]=(S.spkR[r]||0)+1;save();}
/* thêm điều kiện độ kiếp cho Speaking & Giao tiếp */
[[15,"Part 1"],[15,"Part 1 & Part 2"],[15,"Part 2 & Part 3"],[15,"Full test / Part 3"],[15,"Full test"]].forEach(([n,lbl],p)=>{GATES[p].splice(2,0,{t:`🗣️ Speaking: tự chấm “Trôi chảy” ≥ ${n} lượt (${lbl}) ở cảnh giới này`,f:()=>[S.spkR[p]||0,n],go:"speak"});});
GATES[0].splice(3,0,{t:"💬 Giao tiếp: phản xạ đúng ≥ 60 câu",f:()=>[S.commOk||0,60],go:"comm"});
GATES[1].splice(3,0,{t:"💬 Giao tiếp: phản xạ đúng ≥ 150 câu",f:()=>[S.commOk||0,150],go:"comm"});

/* =========================================================
   📚 VOCABULARY theo cảnh giới
   ========================================================= */
function vDecks(){const r=realm();const out=VDATA.map((d,i)=>({key:"d"+i,name:`${d.t}`,r:d.r,words:d.w,lock:d.r>r}));
  out.push({key:"irr",name:"🔁 Irregular verbs (động từ bất quy tắc)",r:0,words:IRREG.map(v=>({w:v[0],pos:"v.",vi:v[3],fam:`V2: ${v[1]} · V3: ${v[2]}`,col:[],ex:"",ipa:""})),lock:false});
  out.push({key:"my",name:"⭐ Từ của tôi",r:-1,words:S.myWords.map(x=>({w:x[0],vi:x[1],pos:"",fam:"",col:[],ex:x[2]||"",ipa:""})),lock:false});return out;}
function initDecks(){const sel=$("#deckSel");const keep=sel.value;sel.innerHTML="";const D=vDecks();const r=realm();
  [-1,0,1,2,3,4].forEach(g=>{const ds=D.filter(d=>d.r===g);if(!ds.length)return;const og=document.createElement("optgroup");og.label=g<0?"⭐ Của tôi":realmName(g)+(g>r?" 🔒":"");ds.forEach(d=>{const o=h("option",null,`${d.name} (${d.words.length})${d.lock?" 🔒":""}`);o.value=d.key;o.disabled=d.lock;og.append(o);});sel.append(og);});
  const first=D.find(d=>d.r===Math.min(r,4)&&!d.lock);sel.value=keep&&D.find(d=>d.key===keep&&!d.lock)?keep:(first?first.key:"irr");}
let deck=[],cur=null,flipped=false;
function vocabStart(){const d=vDecks().find(x=>x.key===$("#deckSel").value);deck=d?d.words:[];$("#vocabQuizBox").innerHTML="";nextCard();}
function nextCard(){if(!deck.length){$("#flash").innerHTML="<p class='muted'>Bộ này chưa có từ. Bôi đen chữ trong truyện rồi bấm ⭐ để lưu nhé!</p>";cur=null;return;}
  const minB=Math.min(...deck.map(w=>S.vbox[w.w]||0));const pool=deck.filter(w=>(S.vbox[w.w]||0)===minB);let c;do{c=pick(pool);}while(pool.length>1&&cur&&c.w===cur.w);cur=c;flipped=false;drawCard();
  const learned=deck.filter(w=>(S.vbox[w.w]||0)>=3).length;$("#deckInfo").textContent=`Đã thuộc ${learned}/${deck.length}`;}
function hiWord(ex,w){const base=w.split(" ")[0].replace(/[^a-z'-]/gi,"");if(!base)return esc(ex);return esc(ex).replace(new RegExp("\\b("+base.slice(0,Math.max(3,base.length-2))+"[a-z]*)","i"),"<b class='hl'>$1</b>");}
function drawCard(){if(!cur)return;const b=S.vbox[cur.w]||0;const head=`<div class="w">${esc(cur.w)}</div><div class="muted">${cur.ipa?esc(cur.ipa)+" · ":""}<i>${esc(cur.pos||"")}</i></div>`;
  $("#flash").innerHTML=flipped?`${head}<div style="font-size:1.2rem;margin:8px 0"><b>${esc(cur.vi)}</b></div>${cur.fam?`<div class="small"><b>🌳 Họ từ:</b> ${esc(cur.fam)}</div>`:""}${cur.col&&cur.col.length?`<div class="small" style="margin-top:4px"><b>🔗 Cụm hay gặp:</b> ${cur.col.map(c=>`<span class="chip">${esc(c)}</span>`).join(" ")}</div>`:""}${cur.ex?`<div class="small" style="margin-top:6px">📝 ${hiWord(cur.ex,cur.w)}</div>`:""}`
   :`${head}<div class="muted small" style="margin-top:8px">Bấm để lật · Thuần thục: ${"✦".repeat(b)}${"✧".repeat(5-b)}</div>`;}
function flipCard(){if(!cur)return;flipped=!flipped;drawCard();}
function speakCur(){if(cur)say(cur.w);}
function vocabAns(ok){if(!cur)return;const w=cur.w;if(ok){S.vbox[w]=Math.min(5,(S.vbox[w]||0)+1);addXP(2);}else{S.vbox[w]=0;addWrong({id:"v-"+w,skill:"vocab",ctx:"Flashcard",q:`Nghĩa của <b>“${esc(w)}”</b> ${cur.ipa?esc(cur.ipa):""} là gì?`,type:"self",ans:`<b>${esc(cur.vi)}</b>${cur.col&&cur.col.length?"<br>🔗 "+esc(cur.col.join(" · ")):""}${cur.ex?"<br><i>"+esc(cur.ex)+"</i>":""}`,audio:w,ex:""});touch();}save();nextCard();}
function vQs(words,pool,n,prefix,ctx){return shuffle(words).slice(0,n).map(w=>{const kind=w.ex&&Math.random()<.4?"gap":Math.random()<.5?"en":"vi";
   if(kind==="gap"){const base=w.w.split(" ")[0];const re=new RegExp("\\b"+base.slice(0,Math.max(3,base.length-2)).replace(/[.*+?^${}()|[\]\\]/g,"\\$&")+"[a-z]*","i");if(re.test(w.ex)){const others=shuffle(pool.filter(x=>x.w!==w.w&&x.pos===w.pos)).slice(0,3).map(x=>x.w);if(others.length===3){const opts=shuffle([w.w,...others]);return {id:prefix+norm(w.w),skill:"vocab",ctx,q:`Điền từ: <i>${esc(w.ex.replace(re,"______"))}</i>`,opts,a:opts.indexOf(w.w),ex:`${esc(w.w)} = ${esc(w.vi)}`,audio:null};}}}
   if(kind==="vi"){const opts=shuffle([w.w,...shuffle(pool.filter(x=>x.w!==w.w)).slice(0,3).map(x=>x.w)]);return {id:prefix+norm(w.w),skill:"vocab",ctx,q:`Từ tiếng Anh của “<b>${esc(w.vi)}</b>”?`,opts,a:opts.indexOf(w.w),ex:`${esc(w.w)} ${esc(w.ipa||"")}`,audio:null};}
   const opts=shuffle([w.vi,...shuffle(pool.filter(x=>x.vi!==w.vi)).slice(0,3).map(x=>x.vi)]);return {id:prefix+norm(w.w),skill:"vocab",ctx,q:`<b>${esc(w.w)}</b> ${esc(w.ipa||"")} nghĩa là?`,opts,a:opts.indexOf(w.vi),ex:w.ex?esc(w.ex):"",audio:null};});}
function vocabQuiz(){const all=VDATA.flatMap(d=>d.w);const qs=vQs(deck.length>=4?deck:all,all,10,"vq-","Quiz Vocabulary");const box=$("#vocabQuizBox");box.innerHTML="<div class='card'><h3>🧠 Quiz 10 câu</h3><div></div></div>";renderQuiz(box.querySelector(".card > div"),qs,{set:"vq"});}
function initVTest(){const s=$("#vtLv");s.innerHTML="";REALMS.forEach((R,i)=>{const o=h("option",null,`${R.ic} ${R.n} Kỳ${lockTag(i)}`);o.value=i;o.disabled=i>realm();s.append(o);});s.value=Math.min(realm(),4);}
function vTest(){const lv=+$("#vtLv").value;if(lv>realm()){toast("🔒 Chưa tới cảnh giới này");return;}const words=VDATA.filter(d=>d.r===lv).flatMap(d=>d.w);const all=VDATA.flatMap(d=>d.w);
  runTest($("#vocabQuizBox"),vQs(words,words.length>=8?words:all,10,"vt"+(lv+1)+"-","Test Vocabulary "+REALMS[lv].n),"v"+(lv+1),`Độ kiếp Vocabulary: ${REALMS[lv].n} Kỳ`,lv===4?9:8);}
function addMy(w,m,ex){if(!w)return;if(S.myWords.some(x=>x[0].toLowerCase()===w.toLowerCase())){toast("Từ này đã có trong bộ của bạn");return;}S.myWords.push([w,m,ex||""]);save();initDecks();toast("⭐ Đã lưu “"+w+"”");}
function buildRadar(){const d={};const add=(term,m,cat)=>{term=term.toLowerCase().replace(/\(.*?\)/g,"").replace(/\s+/g," ").trim();if(term.length<3||["yet","around","key","nearly","tough","close","move","pass","fail","local","public","fit","fund","law","ban","cook","dish","save","spend","rush","story","news","cheap","shy"].includes(term)||d[term])return;d[term]={m,cat};};
  VDATA.forEach(dk=>dk.w.forEach(w=>add(w.w,w.vi+(w.pos?` (${w.pos})`:""),`${REALMS[dk.r].n} · ${dk.t}`)));
  const terms=Object.keys(d).sort((a,b)=>b.length-a.length).map(t=>t.replace(/[.*+?^${}()|[\]\\]/g,"\\$&"));RADAR={d,re:new RegExp("\\b("+terms.join("|")+")(?:s|es|ed|d|ing)?\\b","gi")};}

/* =========================================================
   📖 READING: Tàng Thư Các + dịch khi bôi đen
   ========================================================= */
const READ_REALM={r1:0,r5:0,r2:1,r6:1,r3:2,r7:2,r4:3,r8:3};
const BOOK_CACHE={};
function allBooks(){const coffee=J("data-story-coffee");const list=[];
  if(coffee)list.push({id:"coffee",title:coffee.title,author:coffee.author,realm:0,vi:coffee.vi,nch:coffee.chapters.length,orig:1});
  list.push({id:"contract",title:"The Contract Heiress",author:"Truyện gốc (viết riêng cho app)",realm:1,vi:"Linh trượt phỏng vấn vì tiếng Anh 3.5, gặp CEO lạnh lùng trong thang máy: “Đạt 7.5, anh tự tay tuyển em”. Tình địch, scandal, hiểu lầm… và một cái kết có hậu. (B1)",nch:STORY.length,orig:1});
  BOOKS_META.forEach(b=>list.push(Object.assign({},b)));return list.sort((a,b)=>a.realm-b.realm);}
function getBook(id){if(BOOK_CACHE[id])return BOOK_CACHE[id];let b=null;
  if(id==="coffee")b=J("data-story-coffee");else if(id==="contract")b={id,title:"The Contract Heiress",chapters:STORY.map(c=>({t:c.t,p:c.x.split(/\n\n/),g:1}))};else b=J("data-book-"+id);
  if(b){b.meta=allBooks().find(x=>x.id===id);BOOK_CACHE[id]=b;}return b;}
let rdView="lib";
function rdMode(m){rdView=m;$("#rdLib").style.display=m==="lib"?"block":"none";$("#rdTest").style.display=m==="test"?"block":"none";$("#rdTabLib").className="btn sm "+(m==="lib"?"":"ghost");$("#rdTabTest").className="btn sm "+(m==="test"?"":"ghost");if(m==="lib")renderBookList();}
function renderBookList(){const r=realm();const L=$("#bookList");if(!L)return;
  L.innerHTML=allBooks().map(b=>{const lock=b.realm>r;const pos=S.bookPos[b.id];const done=Object.keys(S.chDone).filter(k=>k.startsWith(b.id+":")).length;
    return `<div class="card" style="margin:0"><div class="row"><span class="pill ${lock?"":"ok"}">${realmName(b.realm)}${lock?" 🔒":""}</span>${b.orig?`<span class="pill gold">✍️ Truyện gốc</span>`:`<span class="pill blue">📜 Kinh điển</span>`}${b.reader?`<span class="pill">🎙️ có audio người thật</span>`:""}</div>
      <h3 style="margin:8px 0 2px">${esc(b.title)}</h3><div class="small muted">${esc(b.author)} · ${b.nch} chương${b.words?` · ${Math.round(b.words/1000)}k từ`:""}</div><p class="small" style="margin:6px 0">${esc(b.vi)}</p>
      <div class="small muted">Đã đọc ${done}/${b.nch} chương</div>
      <button class="btn sm" onclick="openBook('${b.id}',${pos||0})">${lock?"👀 Đọc thử chương 1":pos?"📖 Đọc tiếp chương "+(pos+1):"📖 Bắt đầu đọc"}</button></div>`;}).join("");}
let curBook=null,curCh=0;
function openBook(id,ch){const b=getBook(id);if(!b){toast("Không tải được truyện (hãy dùng bản app đầy đủ ielts-tu-tien.html)");return;}const lock=b.meta.realm>realm();if(lock&&ch>0){toast(`🔒 Truyện này bị phong ấn tới ${REALMS[b.meta.realm].n} Kỳ. Đọc thử chương 1 thôi nhé!`);ch=0;}
  curBook=b;curCh=Math.max(0,Math.min(ch,b.chapters.length-1));if(!lock){S.bookPos[id]=curCh;save();}renderReader();}
function renderReader(){const b=curBook,c=b.chapters[curCh],lock=b.meta.realm>realm();const fs=S.readFs||1.08;const R=$("#reader");
  R.innerHTML=`<div class="card" id="readerCard"><div class="row"><button class="btn ghost sm" onclick="$('#reader').innerHTML='';renderBookList();$('#bookList').scrollIntoView()">← Tàng Thư Các</button><h2 style="margin:0">${esc(b.title)}</h2></div>
   <div class="row" style="margin-top:8px"><select id="chSel" style="max-width:100%">${b.chapters.map((x,i)=>`<option value="${i}" ${i===curCh?"selected":""} ${lock&&i>0?"disabled":""}>${i+1}. ${esc(x.t)}${lock&&i>0?" 🔒":""}</option>`).join("")}</select>
   <button class="btn ghost sm" onclick="S.readFs=Math.max(.9,(S.readFs||1.08)-.08);save();renderReader()">A−</button><button class="btn ghost sm" onclick="S.readFs=Math.min(1.6,(S.readFs||1.08)+.08);save();renderReader()">A+</button></div>
   ${c.a?`<div class="tpl small" style="margin-top:8px">🎙️ <b>Người thật đọc</b>: ${esc(b.meta.reader||"LibriVox")} (LibriVox, public domain) ${c.an?esc(c.an):""}<audio controls preload="none" src="${c.a}" style="width:100%;margin-top:4px" id="chAudio"></audio><div class="row"><span class="small">Tốc độ:</span>${[0.8,0.9,1,1.1].map(r=>`<button class="btn ghost sm" onclick="$('#chAudio').playbackRate=${r};toast('Tốc độ ${r}×')">${r}×</button>`).join("")}</div></div>`:""}
   <p class="small muted">💡 <b>Bôi đen</b> chữ/câu bất kỳ → hiện nghĩa tiếng Việt mờ mờ; <b>thả tay</b> là ẩn (điện thoại: chạm chỗ khác để ẩn). Bôi đen xong bấm ⭐ để lưu từ.</p>
   <div class="row"><button class="btn soft sm" onclick="saveSel()">⭐ Lưu từ đang bôi đen</button><button class="btn ghost sm" onclick="radarChapter()">📡 Soi IELTS chương này</button></div>
   <div class="story" id="readText" style="font-size:${fs}rem">${c.p.map(p=>`<p>${c.g||b.chapters[0].g?gl(p):esc(p)}</p>`).join("")}</div>
   <div class="row"><button class="btn ghost sm" ${curCh===0?"disabled":""} onclick="openBook('${b.id}',${curCh-1})">← Chương trước</button><button class="btn" onclick="chapterDone()">✅ Đọc xong chương (+10 💎)</button><button class="btn ghost sm" ${curCh>=b.chapters.length-1||lock?"disabled":""} onclick="openBook('${b.id}',${curCh+1})">Chương sau →</button></div>
   <div id="radarOut"></div><textarea id="radarIn" style="display:none"></textarea></div>`;
  $("#chSel").onchange=e=>openBook(b.id,+e.target.value);R.scrollIntoView({behavior:"smooth"});}
function chapterDone(){const k=curBook.id+":"+curCh;if(!S.chDone[k]){S.chDone[k]=1;addXP(10);hearts(8);}save();toast("📖 Xong chương! "+(curCh<curBook.chapters.length-1?"Chương sau đang chờ…":"Hết truyện rồi! 🎉"));renderBookList();}
function radarChapter(){const c=curBook.chapters[curCh];$("#radarIn").value=plain(c.p.join("\n\n")).slice(0,8000);radarScan();$("#radarOut").scrollIntoView({behavior:"smooth"});}
/* dịch khi bôi đen */
const TR_CACHE={};let trTimer=null,ptrDown=false,ptrType="mouse",lastSel="";
async function translateVi(t){t=t.slice(0,600);if(TR_CACHE[t])return TR_CACHE[t];
  try{const r=await fetch("https://translate.googleapis.com/translate_a/single?client=gtx&sl=en&tl=vi&dt=t&q="+encodeURIComponent(t));const j=await r.json();const out=j[0].map(x=>x[0]).join("");if(out){TR_CACHE[t]=out;return out;}}catch(e){}
  try{const r=await fetch("https://api.mymemory.translated.net/get?langpair=en|vi&q="+encodeURIComponent(t.slice(0,480)));const j=await r.json();const out=j.responseData&&j.responseData.translatedText;if(out){TR_CACHE[t]=out;return out;}}catch(e){}
  const w=t.toLowerCase().trim();const hit=VDATA.flatMap(d=>d.w).find(x=>x.w.toLowerCase()===w)||S.myWords.find(x=>x[0].toLowerCase()===w);return hit?(hit.vi||hit[1]):"(Cần mạng để dịch)";}
function trHide(){const b=$("#trBubble");if(b)b.style.display="none";}
function inReader(node){const r=$("#readText");return r&&node&&r.contains(node.nodeType===3?node.parentNode:node);}
document.addEventListener("pointerdown",e=>{ptrType=e.pointerType||"mouse";if(inReader(e.target))ptrDown=true;});
document.addEventListener("pointerup",()=>{if(ptrDown&&ptrType==="mouse"){trHide();}ptrDown=false;});
document.addEventListener("selectionchange",()=>{clearTimeout(trTimer);trTimer=setTimeout(async()=>{const sel=getSelection();const t=sel.toString().replace(/\s+/g," ").trim();
  if(!t||!sel.rangeCount||!inReader(sel.anchorNode)){trHide();return;}if(ptrType==="mouse"&&!ptrDown)return;lastSel=t;
  const rect=sel.getRangeAt(0).getBoundingClientRect();const b=$("#trBubble");b.textContent="…";b.style.display="block";
  const place=()=>{const bw=Math.min(340,window.innerWidth-24);b.style.maxWidth=bw+"px";const x=Math.max(12,Math.min(window.innerWidth-bw-12,rect.left));const y=rect.top-b.offsetHeight-8;b.style.left=x+"px";b.style.top=(y<8?rect.bottom+8:y)+"px";};place();
  const vi=await translateVi(t);if(lastSel===t&&b.style.display==="block"){b.textContent=vi;place();}},220);});
function saveSel(){const t=(getSelection().toString()||lastSel).replace(/\s+/g," ").trim();if(!t){toast("Bôi đen 1 từ/cụm trước đã");return;}if(t.split(" ").length>6){toast("Chọn từ hoặc cụm ngắn (≤ 6 chữ) để lưu nhé");return;}
  translateVi(t).then(vi=>{addMy(t,vi,curBook?curBook.title:"");});}
function initReadTests(){const s=$("#rSel");s.innerHTML="";READS.forEach((r,i)=>{const rr=READ_REALM[r.id]||0;const o=h("option",null,`${r.title} — ${r.lvl}${lockTag(rr)}`);o.value=i;o.disabled=rr>realm();s.append(o);});const f=[...s.options].find(o=>!o.disabled);if(f)s.value=f.value;}

/* =========================================================
   🎧 LISTENING / 🗣️ SPEAKING / ✍️ WRITING / 📝 MOCK: khóa theo cảnh giới
   ========================================================= */
const LISTEN_REALM={l1:0,l2:0,l5:0,l3:1,l6:1,l7:2,l4:3,l8:3};
const LISTEN_SEC={l1:"Warm-up",l2:"Section 1",l5:"Section 1",l3:"Section 2 (monologue)",l6:"Section 2",l7:"Section 3",l4:"Section 4",l8:"Section 4"};
function initListen(){const s=$("#lSel");s.innerHTML="";LISTENS.forEach((l,i)=>{const rr=LISTEN_REALM[l.id]||0;const o=h("option",null,`[${LISTEN_SEC[l.id]||""}] ${l.title}${lockTag(rr)}`);o.value=i;o.disabled=rr>realm();s.append(o);});
  if(!$("#lModes").children.length)[["q","❓ Nghe & trả lời"],["chunk","🔪 Tách cụm"],["dict","✍️ Dictation"],["script","📜 Script"]].forEach(([k,l])=>{const b=h("button","btn ghost sm",l);b.dataset.m=k;b.onclick=()=>{lMode=k;renderListen();};$("#lModes").append(b);});}
const WRITE_REALM=[];
function setupPrompts(){PROMPTS.unshift(
  ["Sentences · Daily routine (Luyện Khí)","Write 6–8 sentences about your daily routine. Use the present simple and at least 3 time words (usually, every day, after that…).",15,60],
  ["Sentences · My hometown (Luyện Khí)","Write 6–8 sentences describing your hometown. Use there is / there are and at least 3 adjectives.",15,60],
  ["Sentences · Last weekend (Luyện Khí)","Write 6–8 sentences about what you did last weekend. Use the past simple (regular and irregular verbs).",15,60],
  ["Paragraph · Books or films? (Trúc Cơ)","Write one paragraph (100–120 words): Do you prefer reading books or watching films? Give one reason and one example.",20,100]);
  PROMPTS.push(["Full Writing Test · Task 1 + Task 2 (Hóa Thần)","TASK 1 (20 minutes, 150+ words): The table below shows the average number of hours per week spent watching dramas by four age groups in 2010 and 2020.\nAge group | 2010 | 2020\n15–24 | 6 | 12\n25–34 | 5 | 9\n35–49 | 4 | 5\n50+ | 7 | 6\n\nTASK 2 (40 minutes, 250+ words): Some people think that the government should spend more money on public libraries, while others believe this money should be spent on the internet. Discuss both views and give your opinion.",60,400]);
  PROMPTS.forEach(p=>{const l=p[0];WRITE_REALM.push(/Luyện Khí/.test(l)?0:/Trúc Cơ|Task 1 · Table/.test(l)?1:/Discuss both|Opinion/.test(l)?2:/Hóa Thần/.test(l)?4:3);});}
function lockSelect(sel,realmOf){[...sel.options].forEach((o,i)=>{const rr=realmOf(i);o.disabled=rr>realm();if(rr>realm()&&!o.textContent.includes("🔒"))o.textContent+=lockTag(rr);});const f=[...sel.options].find(o=>!o.disabled);if(sel.selectedOptions[0]&&sel.selectedOptions[0].disabled&&f)sel.value=f.value;}
function applyLocks(){lockSelect($("#wSel"),i=>WRITE_REALM[i]||0);lockSelect($("#mSel"),i=>[1,2,3][i]);
  const r=realm();[...$("#drillSet").options].forEach(o=>{const rr=o.value==="p3"?2:0;o.disabled=rr>r;});
  $("#cueLock").innerHTML=r<1?`<p class="msg small" style="font-style:normal">🔒 Part 2 mở ở <b>Trúc Cơ Kỳ</b>. Hiện tại luyện Part 1 cho vững đạo cơ đã!</p>`:"";$("#cueBox").style.display=r<1?"none":"block";
  $("#fullLock").innerHTML=r<3?`<p class="msg small" style="font-style:normal">🔒 Full Speaking Test mở ở <b>Nguyên Anh Kỳ</b>.</p>`:"";$("#fullBox").style.display=r<3?"none":"block";
  $("#speakLv").innerHTML=`Cảnh giới hiện tại: <b>${realmName(Math.min(r,4))}</b> → ${r<1?"Part 1":r<2?"Part 1 + Part 2":r<3?"Part 1 + 2 + 3":"Part 1 + 2 + 3 + Full test"}`;}
/* Full Speaking Test */
let fullQ=[],fullI=0;
function fullStart(){fullQ=[...shuffle(P1).slice(0,4).map(q=>({p:"Part 1",q:q[0],think:5,talk:30})),(c=>({p:"Part 2",q:c.t+"\nYou should say:\n"+c.b.map(x=>"• "+x).join("\n"),think:60,talk:120}))(pick(CUES)),...shuffle(P3).slice(0,3).map(q=>({p:"Part 3",q:q[0],think:5,talk:45}))];fullI=0;fullStep();}
function fullStep(){const B=$("#fullRun");if(fullI>=fullQ.length){B.innerHTML=`<h3>🎉 Hoàn thành Full Speaking Test!</h3><p class="small">Nghe lại bản thu âm và tự chấm theo 4 tiêu chí: Fluency, Vocabulary, Grammar, Pronunciation.</p><button class="btn ok sm" onclick="spkPlus();spkPlus();spkPlus();addXP(30);toast('+30 💎, +3 lượt Speaking');this.disabled=true">😎 Tôi nói trôi chảy</button>`;return;}
  const x=fullQ[fullI];B.innerHTML=`<div class="pill">${x.p} · câu ${fullI+1}/${fullQ.length}</div><div class="bigq" style="white-space:pre-line">${esc(x.q)}</div><div id="fBar2"></div><button class="btn sm" onclick="fullI++;fullStep()">Tiếp →</button>`;say(x.q.split("\n")[0]);
  setTimeout(()=>bar($("#fBar2"),x.think,x.p==="Part 2"?"📝 1 phút chuẩn bị":"🤔 Nghĩ",()=>bar($("#fBar2"),x.talk,"🗣️ Nói!",()=>{fullI++;fullStep();})),1500);}

/* =========================================================
   💬 GIAO TIẾP: phản xạ hằng ngày (Tatoeba CC BY 2.0 FR)
   ========================================================= */
let cmTopic=0,cmItem=null,cmTimer=null;
function commTopics(){const own={n:"⭐ Câu cửa miệng (app soạn)",s:REFLEX.map(x=>[x[1],x[0],""])};return [own,...COMM];}
function initComm(){const s=$("#cmSel");if(!s)return;s.innerHTML=commTopics().map((t,i)=>`<option value="${i}">${t.n} (${t.s.length})</option>`).join("");renderCommHead();}
function renderCommHead(){const r=realm();const sec=[5,8,10,12,12][Math.min(r,4)];$("#cmInfo").innerHTML=`Đã phản xạ đúng: <b>${S.commOk||0}</b> câu · Thời gian nghĩ ở cảnh giới của bạn: <b>${sec} giây</b> (càng lên cao câu càng dài).`;}
function commPool(){const T=commTopics()[+$("#cmSel").value||0];const r=Math.min(realm(),4);const n=T.s.length;const lo=Math.floor(n*[0,.15,.3,.45,.6][r]),hi=Math.max(lo+20,Math.floor(n*[.35,.55,.75,.9,1][r]));return T.s.slice(lo,Math.min(n,hi));}
function commNext(){clearTimeout(cmTimer);const pool=commPool();if(!pool.length)return;cmItem=pick(pool);const mode=$("#cmMode").value;const B=$("#cmBox");const sec=Math.max(5,Math.min(12,Math.round(cmItem[0].split(" ").length*1.1)));
  if(mode==="speak"){B.innerHTML=`<div class="bigq">🇻🇳 ${esc(cmItem[1])}</div><div id="cmBar"></div><div id="cmAns"></div>`;bar($("#cmBar"),sec,"⚡ Nói tiếng Anh thành tiếng!",commShow);}
  else{const opts=shuffle([cmItem[1],...shuffle(pool.filter(x=>x!==cmItem)).slice(0,3).map(x=>x[1])]);B.innerHTML=`<p class="small muted">🤖 Nghe câu tiếng Anh (giọng máy) rồi chọn nghĩa đúng. Bấm 🎬 để nghe người thật nói các từ trong câu.</p><button class="btn sm" id="cmPlay">▶ Nghe lại</button><div class="opts" style="margin-top:8px">${opts.map((o,i)=>`<button class="opt" data-i="${i}">${esc(o)}</button>`).join("")}</div><div id="cmAns"></div>`;
    say(cmItem[0]);$("#cmPlay").onclick=()=>say(cmItem[0]);B.querySelectorAll("[data-i]").forEach(b=>b.onclick=()=>{const ok=opts[+b.dataset.i]===cmItem[1];b.classList.add(ok?"right":"wrong");commShow(ok);});}}
function commShow(auto){const x=cmItem;$("#cmBar")&&($("#cmBar").innerHTML="");const listen=$("#cmMode").value!=="speak";
  $("#cmAns").innerHTML=`<div class="msg" style="font-style:normal;margin-top:8px">🇬🇧 <b>${esc(x[0])}</b><br><span class="small">🇻🇳 ${esc(x[1])}</span>${x[2]?`<br><span class="small muted">tatoeba #${x[2]}</span>`:""}</div><div class="row" style="margin-top:6px"><a class="btn ok sm" href="${yg(x[0].split(/[,.!?]/)[0])}" target="_blank" rel="noopener">🎬 Người thật</a><button class="btn soft sm" id="cmTts">🤖 Nghe</button>${listen?`<button class="btn sm" id="cmNx">Câu tiếp →</button>`:`<button class="btn ok sm" id="cmOk">😎 Nói được</button><button class="btn bad sm" id="cmNo">😵 Bí</button>`}</div>`;
  $("#cmTts").onclick=()=>say(x[0]);const item={id:"cm-"+norm(x[0]).slice(0,40),skill:"comm",ctx:"Giao tiếp",q:`💬 Nói bằng tiếng Anh: <b>${esc(x[1])}</b>`,type:"self",ans:`<b>${esc(x[0])}</b>`,audio:x[0]};
  const fin=ok=>{if(ok){S.commOk=(S.commOk||0)+1;save();}onResult(item,ok,{});renderCommHead();commNext();};
  if(listen){if(auto===false)addWrong(item);else if(auto===true){S.commOk=(S.commOk||0)+1;addXP(2);renderCommHead();}$("#cmNx").onclick=()=>commNext();}else{$("#cmOk").onclick=()=>fin(true);$("#cmNo").onclick=()=>fin(false);}}
