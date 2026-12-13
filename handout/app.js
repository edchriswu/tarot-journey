/* 角爸塔羅三階講義・程式
   身分：頁面擁有者＝老師；其他人＝學員。學員能看哪幾階，由老師在「學生」頁開通（存在 db 的 roster/<學員 id>）。
   學員不能寫 db（外部訪客只有檢視權限），所以報名資料與作業用「教室連線」(room presence) 送給在線的老師，
   老師的頁面收到後寫進 db，並回寫「已收到」給學員（fbk/<學員 id>）。 */
{
const K=window.COURSE,MN=window.MEANINGS,SPS=window.SPREADS,PR=window.PRINCIPLES,LD=window.LANDING,$=s=>document.querySelector(s),app=$('#app');
const CASEPAGE='https://claude.ai/artifact/7j4WEvGQADU688S4Lx3Jmb';
const esc=v=>String(v??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const store={get(k,d){try{return JSON.parse(localStorage.getItem('qy3-'+k))??d}catch(e){return d}},set(k,v){try{localStorage.setItem('qy3-'+k,JSON.stringify(v))}catch(e){}}};
const C={};K.CARDS.forEach(c=>C[c.id]=c);
const img=id=>`cards/${id}.jpg`, cname=id=>C[id]?(C[id].type==='major'?C[id].full:C[id].name):id, ZH='一二三';
const code=(id,r)=>id.toLowerCase()+'-'+(r?'r':'u');
const toast=t=>{const e=$('#toast');e.textContent=t;e.classList.add('on');clearTimeout(e._t);e._t=setTimeout(()=>e.classList.remove('on'),3200)};

/* ---------- 課堂解牌原則（學生看不到編號） ---------- */
const PRIN={
 P0:'來的人都帶著問題',P2:'三張牌是一條因果鏈',C1:'現況多半是不好的',P4:'用牌面畫面去對應他的狀態',P5:'好壞由位置和旁邊的牌決定',P6:'逆位有四種解法',
 P7:'好牌落在阻礙的位置：優點用過頭，或資源流向別處',P8:'阻礙會接住現況',P10:'宮廷牌在建議：先讓自己成為那樣的人',P14:'重牌不宣判',P15:'回答問題的第一句',
 N1:'逆位牌當建議：轉回正位就是建議',N2:'先看問的是「人」還是「事」',N3:'簡單的問題給簡單的答案',N4:'每張牌拆三層：圖像、故事、引申',N5:'不占太長遠的時間',N6:'出這張牌必有原因',N7:'大牌優先',N8:'人物牌是個性，不是結論',
 N11:'占出的未來會變',N12:'看牌面先提問再對答案',N13:'改變不了別人',N16:'問感情卻翻出不是感情的牌，就是答案',N17:'先算性格靈魂牌再解牌',N18:'「該怎麼辦」的三張全是建議',N19:'選擇題先篩選再細看',
 N20:'先看問的人有沒有真的要做',N22:'看誰行動多誰的能量就高',N23:'分清「看法／感受」與「未來／結果」',N24:'問「他是怎樣的人」就用大牌的生活化模樣',N25:'流年大牌',N27:'建議位置一律往正向解',N28:'同一張牌，依情境強調不同面向'};
const CASE_P=['P0','P2','C1','P4','P5','P6','P7','P8','P10','P14','P15'];
const prDesc=c=>(PR[c]?.desc||'').replace(/盲點/g,'阻礙').replace(/^> /gm,'').replace(/^- /gm,'・').replace(/\*\*/g,'').replace(/\|.*\|\n?/g,'').trim();

/* ---------- 選擇題牌陣：有幾個選項就幾排，每排過去、現在、未來 ---------- */
const ABC='ABCDE';
function spreadDef(sid,n){
  if(sid==='choice'){n=Math.max(2,Math.min(5,n||2));const pos=[];for(let r=0;r<n;r++)['過去','現在','未來'].forEach((t,x)=>pos.push([ABC[r]+t,ABC[r]+' '+t,x*1.2,r*1.12,0,false,`選項 ${ABC[r]} 的${t}`]));
    return {name:'選擇題牌陣',count:n*3,cases:0,note:'有幾個選項就排幾排，每排三張：過去、現在、未來。',pos,n}}
  return SPS[sid];
}
const ALLSP=['sp002','sp005','sp004','sp014','choice','sp015','sp022','sp017','sp019','sp020','sp034','sp037','sp038'];
const SPLV={sp002:1,sp005:1,sp004:1,sp014:2,choice:2,sp015:2,sp022:2,sp017:2,sp019:3,sp020:3,sp034:3,sp037:3,sp038:3};
const spName=sid=>(spreadDef(sid)?.name||'').replace('三張牌陣-','三張牌陣・');

/* ---------- 身分與開放 ---------- */
let OWNER=false,PREVIEW=null,db=null,room=null,classRoom=null,user=null,uid=null,ROSTER=null,FBK={},ready=false;
const LESSONS=[];K.LEVELS.forEach(L=>L.lessons.forEach((x,i)=>LESSONS.push({...x,lv:L.lv,n:i+1,key:`l${L.lv}-${i+1}`})));
const cardLesson={};LESSONS.forEach(l=>l.cards.forEach(id=>{if(!cardLesson[id])cardLesson[id]=l}));
const TEACHER=()=>OWNER&&PREVIEW===null;
/* 公開試閱版（放在角爸塔羅網站上，沒有 claude.ai 帳號系統）：只開第一階第 1 堂 */
const TRIAL=()=>!window.claude&&location.protocol!=='file:';
const TRIAL_OK=['home','lv1','l1-1','journey'];
const trialBox=()=>`<div class="lockbox"><p class="wk" style="font-size:22px;color:var(--plum)">試閱版只開放第一階第 1 堂</p><p style="margin:0 auto 18px">完整的三階 24 堂講義，報名實體課的學員才能看到。</p><p style="margin:0 auto"><a class="btn solid" href="/course" target="_top">看 2027 實體課介紹</a> <a class="btn" href="https://line.me/R/ti/p/@ozp1008k" target="_blank" rel="noopener">LINE 詢問報名</a></p></div>`;
const OPEN=()=>TEACHER()?[1,2,3]:PREVIEW!==null?PREVIEW:TRIAL()?[1]:(ROSTER?.levels||[]);
const isOpen=lv=>OPEN().includes(lv);
const cardLv=id=>C[id]?.type==='major'?1:2;
const lockBox=lv=>`<div class="lockbox"><p class="wk" style="font-size:22px;color:var(--plum)">第${ZH[lv-1]}階還沒開放</p><p style="margin:0 auto">報名這一階之後，老師會幫你開通。</p></div>`;

function nav(){
  const T=TEACHER();
  if(TRIAL()){$('#nav').innerHTML=[['home','總覽'],['lv1','第一階','l1'],['l1-1','試閱：第 1 堂','l1'],['journey','大牌旅程']].map(([h,t,k])=>`<a href="#${h}" data-k="${k||h}">${t}</a>`).join('')+'<a href="/" target="_top">回角爸塔羅</a>';$('#pv').hidden=true;$('#pvbar').hidden=true;return}
  const items=[['home','總覽'],...[1,2,3].filter(isOpen).map(n=>[`lv${n}`,`第${ZH[n-1]}階`,`l${n}`]),
   ...(OPEN().length?[['cards','牌'],['spreads','牌陣'],...(TEACHER()||OPEN().includes(3)?[['land','牌義落地']]:[]),['tools','解牌原則']]:[]),...(isOpen(3)?[['soul','性格靈魂']]:[]),
   ...(T?[['inbox','收件匣'],['students','學生'],['inventory','資源盤點']]:OPEN().length?[['mine','我的練習']]:[])];
  $('#nav').innerHTML=items.map(([h,t,k])=>`<a href="#${h}" data-k="${k||h}">${t}${h==='inbox'?'<span class="badge" id="nb" hidden></span>':''}</a>`).join('');
  $('#pv').hidden=!OWNER;
  const b=$('#pvbar');b.hidden=PREVIEW===null;if(PREVIEW!==null)b.textContent=`你正在預覽學生版（${PREVIEW.length?'開放第'+PREVIEW.map(n=>ZH[n-1]).join('、')+'階':'還沒開通'}）。右上角切回講師版。`;
  badge();
}

/* ---------- 學員進度：看過的案例、完成的課、解鎖的原則（存在學員自己的瀏覽器） ---------- */
const seen=()=>store.get('seen2',{});
function unlocked(){
  if(TEACHER())return new Set(Object.keys(PRIN));
  const u=new Set(),s=seen(),done=store.get('done',{});
  for(const key in s){const [k,i]=key.split('|');(LD[k]?.[+i]?.p||[]).forEach(p=>{if(PRIN[p])u.add(p)})}
  LESSONS.forEach(l=>{if(done[l.key])(l.principles||[]).forEach(p=>{if(PRIN[p])u.add(p)})});
  return u;
}
function markSeen(k,i){
  const s=seen(),key=k+'|'+i;if(s[key])return;const before=unlocked();s[key]=Date.now();store.set('seen2',s);
  const fresh=[...unlocked()].filter(p=>!before.has(p));if(fresh.length)toast('解鎖新的解牌原則：'+fresh.map(p=>PRIN[p]).join('、'));
  sendPresence();
}
function markDone(key,val){
  const d=store.get('done',{}),before=unlocked();d[key]=val;store.set('done',d);
  const fresh=[...unlocked()].filter(p=>!before.has(p));if(fresh.length)toast('解鎖新的解牌原則：'+fresh.map(p=>PRIN[p]).join('、'));sendPresence();
}

/* ---------- 共用元件 ---------- */
const cardTile=(id,sub)=>`<a class="ct" href="#card-${id}"><img src="${img(id)}" alt="${esc(cname(id))}" loading="lazy">${esc(cname(id))}${sub?`<small>${esc(sub)}</small>`:''}</a>`;
const mn=(id,r)=>MN[id+(r?'r':'u')]||{img:[],mean:[],up:[],rev:[],use:[],facets:[],as:{},core:'',kw:'',pairs:[]};
const sec=(title,body,open)=>`<details class="sec"${open?' open':''}><summary>${title}</summary>${body}</details>`;
function spreadHTML(sid,draw,maxW,n){
  const S=spreadDef(sid,n||(draw&&sid==='choice'?draw.length/3:0));if(!S)return'';
  const xs=S.pos.map(p=>p[2]),ys=S.pos.map(p=>p[3]),mx=Math.max(...xs),my=Math.max(...ys);
  const W=Math.min(maxW||560,(app.clientWidth||600)-8),cw=Math.max(20,Math.min(84,W/(mx+1.15))),ch=cw*1.756,lb=cw<58?0:16;
  return `<div class="spread" style="width:${(mx+1)*cw}px;height:${(my+1)*ch+lb+4}px">`+S.pos.map((p,i)=>{const d=draw&&draw[i];
    return `<div class="slot${p[5]?' hz':''}" style="left:${p[2]*cw}px;top:${p[3]*ch}px;width:${cw*.9}px;${p[4]?`transform:rotate(${p[4]}deg)`:''}"><div class="cd${d&&d[1]?' rev':''}">${d?`<img src="${img(d[0])}" alt="${esc(cname(d[0]))}">`:(cw<30?'':i+1)}</div>${lb?`<div class="lb">${esc(p[1])}</div>`:''}</div>`}).join('')+`</div>`;
}
const journey=m=>[...m.mean,m.core].find(x=>/^大牌旅程/.test(x))||'';
const nonJourney=a=>a.filter(x=>!/^大牌旅程/.test(x));
const landOf=ids=>ids.flatMap(id=>['u','r'].flatMap(r=>(LD[id+r]||[]).map((x,i)=>({...x,k:id+r,i}))));
const simpleSp=x=>/^(三張牌陣|選擇題)/.test(x.spread);
function choicePos(x){const m=/^選擇題/.test(x.spread)&&x.pos.match(/^選項([A-Z])-(\d)/);return m?{o:m[1],k:+m[2],n:(x.spread.match(/(\d)選項/)||[])[1]}:null}
const posShort=x=>{const c=choicePos(x);return c?`選擇題・選項 ${c.o} 的第 ${c.k} 張`:`${x.spread.replace(/\(.*\)/,'').replace('三張牌陣-','三張牌陣・')}「${x.pos}」`};
function plainPos(x){
  const c=choicePos(x);
  if(c)return `他在比較${c.n?` ${c.n} `:'幾'}個選擇，每個選擇各抽一排三張牌，就是一組三張牌陣。\n這張牌在「選項 ${c.o}」那一排的第 ${c.k} 張。`;
  if(/^三張牌陣/.test(x.spread)){const S=Object.values(SPS).find(s=>s.name===x.spread.replace(/\(.*\)/,''));return `三張牌陣（${S?S.pos.map(p=>p[1]).join('・'):''}），這張牌在「${x.pos}」${x.pdesc?'：'+x.pdesc:''}。`}
  return `${x.spread.replace(/\(.*\)/,'')}，這張牌在「${x.pos}」${x.pdesc?'：'+x.pdesc:''}。`;
}
const landTile=x=>{const id=x.k.slice(0,3),s=seen()[x.k+'|'+x.i];return `<a class="tile" href="#stage-${x.k}-${x.i}"><div class="eyebrow">${esc(cname(id))}${x.k.endsWith('r')?' 逆位':''}・${esc(posShort(x))}${s?' <span class="seen">✓ 看過</span>':''}</div><b style="display:block">${esc(x.q.slice(0,46))}${x.q.length>46?'…':''}</b></a>`};

/* ---------- 首頁 ---------- */
function home(){
  const fans={1:['M00','M01','M21'],2:['W01','C01','P01'],3:['M09','M18','M19']};
  const one={1:'讀懂 22 張大牌',2:'56 張小牌與牌陣',3:'性格靈魂與實戰'};
  const done=store.get('done',{});
  const tile=L=>{const o=isOpen(L.lv),n=L.lessons.filter((_,i)=>done[`l${L.lv}-${i+1}`]).length;
    return `<a class="lvcard${o?'':' locked'}" data-lv="${L.lv}" ${o?`href="#lv${L.lv}"`:'aria-disabled="true"'}>
     <div class="lvfan">${fans[L.lv].map((id,i)=>`<img src="${img(id)}" alt="" style="transform:rotate(${(i-1)*12}deg) translateY(${i===1?-6:0}px)">`).join('')}</div>
     <span class="lvno">第${ZH[L.lv-1]}階</span><b>${one[L.lv]}</b>
     <div class="dots" aria-label="完成 ${n}／8 堂">${L.lessons.map((_,i)=>`<i class="${done[`l${L.lv}-${i+1}`]?'on':''}"></i>`).join('')}</div>
     <small>${o?`${n}／8 堂・每堂 2 小時`:'尚未開放'}</small></a>`};
  const st=!TEACHER()&&PREVIEW===null?regPanel():'';
  app.innerHTML=`<section class="homehead"><div class="eyebrow">2027 實體小班課程</div><h1>塔羅語言課</h1><p class="lead">三階、24 堂課。從看懂一張牌的圖像開始，到替一個人完整解牌。</p>${st}</section>
  <div class="lvcards">${K.LEVELS.map(tile).join('')}</div>
  ${TEACHER()?`<div class="tnote"><div class="eyebrow">講師版</div>右上角可以切換成學生版，預覽學員開通不同階段時看到的樣子。</div>`:''}`;
  bindReg();
}
function levelPage(lv){
  const L=K.LEVELS[lv-1];if(!isOpen(lv)){app.innerHTML=lockBox(lv);return}
  const done=store.get('done',{});
  app.innerHTML=`<section class="lvbanner"><div class="eyebrow">第${ZH[lv-1]}階・8 堂課</div><h1>${esc(L.name)}</h1><p class="lead">${esc(L.goal)}</p></section>
  ${lv===1?`<a class="jtile" href="#journey"><div><div class="eyebrow">先看總圖</div><b>大牌旅程地圖</b><p>愚人從 0 歲走到 21 歲：啟程、身、心、靈。點一張牌就到那一堂。</p></div><div class="jmini">${[0,1,8,15,21].map(n=>`<img src="${img(mid(n))}" alt="">`).join('')}</div></a>`:''}
  <div class="lgrid">${L.lessons.map((x,i)=>{const key=`l${lv}-${i+1}`,cs=x.cards.slice(0,4);
    return `<a class="lcard${done[key]?' done':''}" href="#${key}"><span class="ln">${i+1}</span><span class="lst">${esc(x.stage||'')}</span><b>${esc(x.t)}</b>
    ${cs.length?`<span class="lthumbs">${cs.map(id=>`<img src="${img(id)}" alt="" loading="lazy">`).join('')}</span>`:`<span class="lthumbs icon">${ICON.spark}</span>`}
    <small>${done[key]?'已完成 ✓':''}</small></a>`}).join('')}</div>`;
}
function regPanel(){
  if(TRIAL())return `<div class="tnote"><div class="eyebrow">試閱版</div>這是 2027 實體課的互動講義。試閱開放第一階第 1 堂，其他課堂在報名後由老師開通。</div>`;
  if(!ready)return '<p class="demo">連線中…</p>';
  if(!uid)return `<div class="tnote"><div class="eyebrow">請先登入</div>請用老師寄給你的邀請信打開這個頁面，並登入 claude.ai。登入後填寫姓名，老師開通後就能看到講義。</div>`;
  if(ROSTER)return ROSTER.levels?.length?'':`<div class="tnote"><div class="eyebrow">${esc(ROSTER.name)}，你好</div>老師還沒幫你開通任何一階。</div>`;
  const r=store.get('reg',null);
  return `<div class="panel"><div class="eyebrow">第一次來</div><label for="rn"><b>姓名</b></label><input type="text" id="rn" maxlength="20" value="${esc(r?.name||'')}">
   <label for="rc" style="display:block;margin-top:10px"><b>報名的班別</b>（例：2027 春季第一階）</label><input type="text" id="rc" maxlength="24" value="${esc(r?.cls||'')}">
   <div class="row"><button class="btn solid" id="rgo">${r?'更新資料':'送出'}</button><span class="demo" id="rst">${r?(classRoom?'已送出，等老師開通（老師在線時會收到）':'已填寫；連上教室後會自動送給老師'):''}</span></div></div>`;
}
function bindReg(){const b=$('#rgo');if(!b)return;b.onclick=()=>{const name=$('#rn').value.trim(),cls=$('#rc').value.trim();if(!name){$('#rst').textContent='請填姓名';return}store.set('reg',{name,cls});sendPresence();$('#rst').textContent=classRoom?'已送出，等老師開通（老師在線時會收到）':'已填寫；連上教室後會自動送給老師'}}

/* ---------- 講義正文區塊（網頁與紙本共用） ---------- */
const BODY=window.BODY||{},DG=window.DIAGRAMS||{},FY=window.FAIRY;
const ic=p=>`<svg viewBox="0 0 24 24" aria-hidden="true" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round">${p}</svg>`;
const ICON={time:ic('<circle cx="12" cy="12" r="9"/><path d="M12 7v5l3 2"/>'),grid:ic('<rect x="4" y="4" width="7" height="7" rx="1"/><rect x="13" y="4" width="7" height="7" rx="1"/><rect x="4" y="13" width="7" height="7" rx="1"/><rect x="13" y="13" width="7" height="7" rx="1"/>'),
 spark:ic('<path d="M12 3v4M12 17v4M3 12h4M17 12h4M6 6l2.5 2.5M15.5 15.5L18 18M18 6l-2.5 2.5M8.5 15.5L6 18"/>'),eye:ic('<path d="M2 12s3.6-6 10-6 10 6 10 6-3.6 6-10 6S2 12 2 12z"/><circle cx="12" cy="12" r="3"/>'),
 stairs:ic('<path d="M4 20h5v-5h5v-5h5V5"/>'),cards:ic('<rect x="3" y="6" width="6" height="12" rx="1"/><rect x="9.5" y="6" width="6" height="12" rx="1"/><rect x="16" y="6" width="5" height="12" rx="1"/>'),
 book:ic('<path d="M4 5a2 2 0 0 1 2-2h13v16H6a2 2 0 0 0-2 2z"/><path d="M4 19V5"/>'),flow:ic('<circle cx="5" cy="12" r="2"/><circle cx="12" cy="12" r="2"/><circle cx="19" cy="12" r="2"/><path d="M7 12h3M14 12h3"/>')};
function renderBody(B,print){
  return `<div class="body">`+B.map(b=>blockHTML(b,print)).join('')+`</div>`;
}
function blockHTML(b,print){
  {
    if(b.k==='sec')return `<h2 class="bsec${b.pb?' pb':''}"><span class="bic">${ICON[b.icon]||''}</span>${esc(b.t)}</h2>`;
    if(b.k==='p')return `<p class="bp">${esc(b.t)}</p>`;
    if(b.k==='fig')return `<figure class="bfig">${DG[b.fig]?DG[b.fig]():''}</figure>`;
    if(b.k==='tip')return `<div class="btip"><b>重點</b>${esc(b.t)}</div>`;
    if(b.k==='more')return print?`<div class="bmore"><b>${esc(b.t)}</b><p>${esc(b.body)}</p></div>`:`<details class="bmore"><summary>${esc(b.t)}</summary><p>${esc(b.body)}</p></details>`;
    if(b.k==='concept')return `<div class="concept"><div class="ctext"><div class="ctag">概念</div><h3>${esc(b.t)}</h3>${b.p.map(x=>`<p>${esc(x)}</p>`).join('')}</div><figure class="bfig">${DG[b.fig]?DG[b.fig]():''}</figure></div>`;
    if(b.k==='fairy')return print?fairyPrint():`<div class="fairy" id="fairy"></div>`;
    if(b.k==='table')return `<div class="scroll"><table class="btable"><thead><tr>${b.head.map(h=>`<th>${esc(h)}</th>`).join('')}</tr></thead><tbody>${b.rows.map(r=>`<tr>${r.map((c,i)=>i?`<td>${esc(c)}</td>`:`<th scope="row">${esc(c)}</th>`).join('')}</tr>`).join('')}</tbody></table></div>`;
    if(b.k==='chips')return `<div class="bchips"><b>${esc(b.t)}</b><div class="cl">${b.items.map((x,i)=>`<span><i>${i+1}</i>${esc(x)}</span>`).join('')}</div>${b.note?`<p>${esc(b.note)}</p>`:''}</div>`;
    if(b.k==='card')return cardBlock(b,print);
    if(b.k==='pair')return `<div class="pairb"><div class="ph"><span></span>${[b.a,b.b].map(id=>`<figure><img src="${img(id)}" alt=""><figcaption>${esc(C[id].full)}</figcaption></figure>`).join('')}</div>${b.rows.map(r=>`<div class="pr"><b>${esc(r[0])}</b><span>${esc(r[1])}</span><span>${esc(r[2])}</span></div>`).join('')}</div>`;
    if(b.k==='rev4')return `<div class="rev4"><div class="r4c"><img src="${img(b.id)}" alt=""><div><small>正位的核心</small><b>${esc(C[b.id].full)}</b><p>${esc(b.core)}</p></div></div><div class="r4g">${b.items.map(x=>`<div class="r4 rt4-${esc(x[0])}"><span class="rt rt-${esc(x[0])}">${esc(x[0])}</span><small>${esc(x[1])}</small><p>${esc(x[2])}</p></div>`).join('')}</div></div>`;
    if(b.k==='chain')return `<div class="chain">${b.ids.map((id,i)=>`<div class="ch"><div class="chp">${esc(b.pos[i])}</div><img src="${img(id)}" alt=""><b>${esc(C[id].name)}</b><p>${esc(b.say[i])}</p></div>${i<b.ids.length-1?`<div class="cha"><span>所以</span><small>${esc(b.links[i])}</small></div>`:''}`).join('')}</div>`;
    if(b.k==='cycle')return `<div class="cycle"><figure><img src="${img('M21')}" alt=""><figcaption>21 世界<br><small>第一輪完成</small></figcaption></figure><div class="cyc-a"><svg viewBox="0 0 200 80" aria-hidden="true"><path d="M10 40 C 60 -10 140 -10 190 40" fill="none" stroke="currentColor" stroke-width="3" stroke-dasharray="6 5"/><path d="M190 40 l -12 -2 l 6 -10" fill="none" stroke="currentColor" stroke-width="3"/></svg><p>消化、放下包袱，<br>帶著圓滿感重新出發</p></div><figure><img src="${img('M00')}" alt=""><figcaption>0 愚人<br><small>下一輪的起點</small></figcaption></figure></div>`;
    return '';
  }
}
/* 逆位的四種解法（解牌原則 P6）：逆轉、延遲、加重、否定 */
const REVT={'逆轉':'好變壞、壞變好','延遲':'會來，但晚一點','加重':'正位的意思變得過頭','否定':'沒有、不需要'};
function revHTML(r,full){
  if(!Array.isArray(r))return `<p>${esc(r||'')}</p>`;
  if(!full)return `<p class="demo" style="margin:6px 0">老師在案例裡最常這樣解：</p><ol class="revl">${r.map(x=>`<li><span class="rt rt-${esc(x[0])}" title="${esc(REVT[x[0]]||'')}">${esc(x[0])}</span>${esc(x[1])}</li>`).join('')}</ol><p class="demo" style="margin:4px 0">逆位有四種解法：逆轉、延遲、加重、否定，第 5 堂會完整介紹。</p>`;
  return `<p class="demo" style="margin:6px 0">逆位有四種解法：${Object.keys(REVT).map(t=>`<span class="rt rt-${t}">${t}</span>`).join('')}，用哪一種要看旁邊的牌和位置。這張牌常見的有 ${r.length} 種：</p>
  <ol class="revl">${r.map(x=>`<li><span class="rt rt-${esc(x[0])}" title="${esc(REVT[x[0]]||'')}">${esc(x[0])}</span>${esc(x[1])}</li>`).join('')}</ol>`;
}
const bodyCard=id=>{for(const k in BODY){const c=BODY[k].find(b=>b.k==='card'&&b.id===id);if(c)return c}return null};
/* 符號標號：號碼放在符號旁邊，用細線指回符號，不蓋住符號本身。
   每個標號 [x, y, 名稱, 意義, 號碼x?, 號碼y?]；沒給號碼位置時自動往外側移開。 */
/* 符號標號：號碼放在符號旁邊、不蓋住符號，不畫線。
   每個標號 [x, y, 名稱, 意義, 號碼x?, 號碼y?]；沒給號碼位置時，自動往外側偏一點。 */
function hotPos(h){
  if(h[4]!=null)return [h[4],h[5]];
  let x=h[0]+(h[0]<50?-7:7),y=h[1]-4;
  x=Math.max(5,Math.min(95,x));y=Math.max(4,Math.min(94,y));
  if(Math.abs(x-h[0])<4)y=h[1]>12?h[1]-7:h[1]+7;
  return [x,y];
}
function hotLayer(hot){
  return hot.map((h,i)=>{const p=hotPos(h);return `<button type="button" class="hp" data-h="${i}" style="left:${p[0]}%;top:${p[1]}%" aria-label="${i+1} ${esc(h[2])}">${i+1}</button>`}).join('');
}
function cardBlock(b,print){
  const c=C[b.id],L=[['看','第一層次・外延','畫面上有什麼',b.see],['說','第二層次・內涵','這個畫面的故事',b.story],['用','第三層次・引申','牌義',b.use]];
  const rev=revHTML(b.rev)+`${b.revAdv?`<p class="radv"><b>逆位當建議</b>${esc(b.revAdv.replace(/^逆位當建議：/,''))}</p>`:''}`;
  const views=b.views?`<div class="cviews"><b>同一張牌，不同觀點</b><div class="vl">${b.views.items.map((v,i)=>`<div><i>${i+1}</i><span><em>${esc(v[0])}</em>${esc(v[1])}</span></div>`).join('')}</div><p class="vq">想一想：${esc(b.views.q)}</p></div>`:'';
  return `<div class="cblock" data-card="${b.id}"><div class="chot">
   ${print?'':`<button class="btn hpt" type="button" aria-pressed="true">隱藏標號，看原圖</button>`}
   <div class="hotimg"><img src="${img(b.id)}" alt="${esc(c.full)}">${hotLayer(b.hot)}</div>
   <ol class="hleg">${b.hot.map((h,i)=>`<li data-h="${i}"><b>${esc(h[2])}</b><span>${esc(h[3]||'')}</span></li>`).join('')}</ol></div>
   <div class="cinfo"><div class="cage">${esc(b.age)}</div>${print?`<b class="cname">${esc(c.full)}</b>`:`<a class="cname" href="#card-${b.id}">${esc(c.full)}</a>`}<p class="cline">${esc(b.line)}</p>
   <div class="lays">${L.map((l,i)=>`<div class="lay l${i+1}"><i>${l[0]}</i><div><b>${l[1]}</b><small>${l[2]}</small><p>${esc(l[3])}</p></div></div>`).join('')}</div>
   ${views}
   <div class="cpos"><b>放在不同位置</b><div>${b.pos.map(p=>`<span><em>${esc(p[0])}</em>${esc(p[1])}</span>`).join('')}</div></div>
   <div class="cadv"><b>建議時</b>${esc(b.adv)}</div>
   ${print?`<div class="crev open"><b>逆位</b>${rev}</div>`:`<details class="crev"><summary>逆位</summary>${rev}</details>`}
   </div></div>`;
}
function bindCards(){
  app.querySelectorAll('.cblock').forEach(cb=>{
    const t=cb.querySelector('.hpt');if(t)t.onclick=()=>{const on=cb.classList.toggle('nohp');t.setAttribute('aria-pressed',String(!on));t.textContent=on?'顯示標號':'隱藏標號，看原圖'};
    const pick=h=>cb.querySelectorAll('[data-h]').forEach(e=>e.classList.toggle('hl',e.dataset.h===h));
    cb.querySelectorAll('[data-h]').forEach(e=>{e.onclick=()=>pick(e.classList.contains('hl')?'':e.dataset.h)});
  });
}
/* ---------- 每堂課的練習：三張牌陣，從學過的牌裡抽 ---------- */
function learnedPool(l){
  const same=LESSONS.filter(x=>x.lv===l.lv&&x.n<=l.n).flatMap(x=>x.cards);
  return [...new Set(same)];
}
function practiceSec(l,key,print){
  const hw=l.homework&&l.homework!=='—'?`<div class="hw"><b>回家作業</b>${esc(l.homework)}</div>`:'';
  if(l.practice==='fairy'||key==='l1-1')return print?`<div class="ppract"><h2 class="bsec"><span class="bic">${ICON.book}</span>練習：童話卡</h2>${fairyPrint()}${hw}</div>`
    :sec('練習',`<p>童話故事大家都聽過，不用先背牌義，就能直接練三層次。從 7 張童話卡裡隨機抽 3 張，排成三張牌陣，再一層一層往下讀。</p><div class="fairy" id="fairy"></div>${hw}`,true);
  const pool=learnedPool(l);if(pool.length<3)return hw?sec('練習',hw,true):'';
  const nm=pool.length===22?'22 張大牌':`學過的 ${pool.length} 張（${esc(cname(pool[0]))}～${esc(cname(pool[pool.length-1]))}）`;
  if(print)return `<div class="ppract"><h2 class="bsec"><span class="bic">${ICON.cards}</span>練習：三張牌陣</h2><p class="bp">從${nm}裡隨機抽三張，排成過去・現在・未來，寫下你的想法。</p>
   <div class="pslots">${['過去','現在','未來'].map(p=>`<div><div class="pframe"></div><b>${p}</b></div>`).join('')}</div>
   <div class="pline"><b>我的問題</b><i></i></div>${['過去','現在','未來'].map(p=>`<div class="pline"><b>${p}這張牌，我的想法</b><i></i><i></i></div>`).join('')}<div class="pline"><b>總結與建議</b><i></i><i></i></div>${hw}</div>`;
  return sec('練習',`<p>從${nm}裡隨機抽三張，排成過去・現在・未來，寫下你的想法。寫完可以交給老師。</p>
   <div class="row"><button class="btn solid" id="lpgo">${draw&&draw.lesson===key?'重新抽三張':'抽三張'}</button><label><input type="checkbox" id="lprev" ${store.get('userev',true)?'checked':''}> 含逆位</label></div>
   <div id="lpsp">${draw&&draw.lesson===key?spreadHTML('sp002',draw.cards,460):spreadHTML('sp002',null,460)}</div><div id="rd"></div>${hw}`,true);
}
function bindPractice(l,key){
  const go=$('#lpgo');if(!go)return;
  $('#lprev').onchange=e=>store.set('userev',e.target.checked);
  go.onclick=()=>{const ids=learnedPool(l).slice();for(let i=ids.length-1;i>0;i--){const j=Math.floor(Math.random()*(i+1));[ids[i],ids[j]]=[ids[j],ids[i]]}
    draw={sid:'sp002',lesson:key,cards:ids.slice(0,3).map(id=>[id,$('#lprev').checked&&Math.random()<.3?1:0]),notes:['','',''],q:'',sum:''};
    $('#lpsp').innerHTML=spreadHTML('sp002',draw.cards,460);go.textContent='重新抽三張';reading(spreadDef('sp002'),'sp002');$('#rd').scrollIntoView({behavior:'smooth',block:'start'})};
  if(draw&&draw.lesson===key)reading(spreadDef('sp002'),'sp002');
}
/* ---------- 童話卡練習：7 張裡抽 3 張，同一個故事只出一張 ---------- */
const POSDEF=[['過去','現在','未來'],['身','心','靈'],['因為','所以','結果'],['現況','想法','行動']];
const fimg=id=>`fairy/${id}.jpg`, fc=id=>FY.cards.find(c=>c.id===id);
function fairyDraw(){
  const groups={};FY.cards.forEach(c=>(groups[c.s]=groups[c.s]||[]).push(c.id));
  const ss=Object.keys(groups).sort(()=>Math.random()-.5).slice(0,3);
  return ss.map(s=>{const g=groups[s];return g[Math.floor(Math.random()*g.length)]});
}
function bindFairy(){
  const box=$('#fairy');if(!box||!FY)return;
  let st=store.get('fairy',null);
  const save=()=>store.set('fairy',st);
  let fresh=false;
  const render=()=>{
    const pd=POSDEF[st?.pd||0];
    const slots=[0,1,2].map(i=>{const id=st?.cards?.[i];return `<div class="fslot"><div class="fpos">${i+1}・${pd[i]}</div><div class="fcard${id?' up':''}${id&&fresh?' anim':''}" style="--d:${i*.18}s">${id?`<img src="${fimg(id)}" alt="${esc(fc(id).t)}">`:'<span>?</span>'}</div>${id?`<small>${esc(fc(id).t)}</small>`:''}</div>`}).join('');
    let steps='';
    if(st?.cards){
      const L=FY.layers,cur=st.step||0;
      steps=`<div class="fsteps" role="tablist">${L.map((l,i)=>`<button role="tab" aria-selected="${i===cur}" class="${i===cur?'on':''}${i<cur?' past':''}" data-s="${i}"><i>${i+1}</i>${l.n}<small>${l.t}</small></button>`).join('')}</div>
      <div class="fpanel"><p class="prompt">${esc(L[cur].q)}</p>
      ${cur<2?`<div class="fwrite">${st.cards.map((id,i)=>`<div><label for="fw${i}"><b>${i+1}・${pd[i]}</b>　${esc(fc(id).t)}</label><textarea id="fw${i}" data-i="${i}" maxlength="300" placeholder="${cur===0?'我看到……':'接著發生……'}">${esc(st.w?.[cur]?.[i]||'')}</textarea><details><summary>${cur===0?'看不出來？提示':'這張的童話情節'}</summary><p class="demo">${esc(cur===0?fc(id).see:fc(id).plot)}</p></details></div>`).join('')}</div>`
      :`<label for="fq"><b>你的問題</b></label><input type="text" id="fq" maxlength="80" placeholder="例：我該不該換工作？" value="${esc(st.q||'')}"><label for="fw0" style="display:block;margin-top:10px"><b>三張牌在說什麼？給自己一句建議</b></label><textarea id="fw0" data-i="0" maxlength="500">${esc(st.w?.[2]?.[0]||'')}</textarea>`}
      <div class="row">${cur>0?`<button class="btn" data-go="${cur-1}">← 上一層</button>`:''}${cur<2?`<button class="btn solid" data-go="${cur+1}">下一層 →</button>`:''}</div>${cur===2?workBar('fy'):''}</div>`;
    }
    box.innerHTML=`<div class="fbar"><label for="fpd">位置</label><select id="fpd" style="width:auto">${POSDEF.map((p,i)=>`<option value="${i}"${(st?.pd||0)===i?' selected':''}>${p.join('・')}</option>`).join('')}</select>
      <button class="btn solid" id="fgo">${st?.cards?'重新抽三張':'抽三張'}</button></div>
      <div class="fslots">${slots}</div>${steps}
      <details class="fpool"><summary>看全部 7 張童話卡</summary><div class="fgal">${FY.cards.map(c=>`<figure><img src="${fimg(c.id)}" alt="" loading="lazy"><figcaption>${esc(c.t)}</figcaption></figure>`).join('')}</div></details>`;
    $('#fpd').onchange=e=>{st=st||{};st.pd=+e.target.value;save();render()};
    $('#fgo').onclick=()=>{if(st?.cards&&st.w&&Object.keys(st.w).length&&!confirmRedo())return;st={pd:st?.pd||0,cards:fairyDraw(),step:0,w:{}};save();fresh=true;render();fresh=false};
    box.querySelectorAll('[data-s],[data-go]').forEach(b=>b.onclick=()=>{st.step=+(b.dataset.s??b.dataset.go);save();render();box.querySelector('.fsteps')?.scrollIntoView({block:'nearest',behavior:'smooth'})});
    box.querySelectorAll('textarea[data-i]').forEach(t=>t.oninput=()=>{const c=st.step||0;st.w[c]=st.w[c]||[];st.w[c][+t.dataset.i]=t.value;save()});
    const q=$('#fq');if(q)q.oninput=()=>{st.q=q.value;save()};
    if(st?.cards&&(st.step||0)===2)bindWorkBar('fy',()=>{const w=st.w||{},pd=POSDEF[st.pd||0];return {k:'fairy',sp:'sp002',q:(st.q||'').slice(0,LIM.q),c:[],f:st.cards.slice(),pd:st.pd||0,n:st.cards.map((_,i)=>`看到：${w[0]?.[i]||''}\n故事：${w[1]?.[i]||''}`.slice(0,LIM.note)),s:(w[2]?.[0]||'').slice(0,LIM.sum)}});
  };
  render();
}
let redoArm=0;
function confirmRedo(){const now=Date.now();if(now-redoArm<4000)return true;redoArm=now;toast('重抽會清掉這次寫的內容，再按一次就重抽');return false}
function fairyPrint(){
  const L=FY.layers;
  return `<div class="pfairy"><div class="fgal small">${FY.cards.map(c=>`<figure><img src="${fimg(c.id)}" alt=""><figcaption>${esc(c.t)}</figcaption></figure>`).join('')}</div>
  <p class="demo">課堂上從這 7 張抽 3 張（同一個故事只抽一張），貼或畫在下面的格子裡，再一層一層寫。</p>
  <div class="pslots">${['過去','現在','未來'].map(p=>`<div><div class="pframe"></div><b>${p}</b></div>`).join('')}</div>
  ${L.map(l=>`<div class="pline"><b>${l.n}・${l.t}</b><span class="demo">${esc(l.q)}</span>${'<i></i>'.repeat(3)}</div>`).join('')}</div>`;
}
/* ---------- 紙本講義（同一份資料排成 A4） ---------- */
function printView(key){
  const l=LESSONS.find(x=>x.key===key);if(!l||!BODY[key])return home();
  if(!isOpen(l.lv)){app.innerHTML=lockBox(l.lv);return}
  const L=K.LEVELS[l.lv-1];
  /* 先把內容切成一塊一塊：小標題黏著下一塊；每張牌、練習都另起一頁 */
  const items=[{h:`<section class="lbanner"><span class="bigno">${l.n}</span><div><div class="eyebrow">第${ZH[l.lv-1]}階・第 ${l.n} 堂</div><h1>${esc(l.t)}</h1></div></section>
   <div class="goalrow">${l.goals.map((g,i)=>`<div class="goal"><i>${i+1}</i><span>${esc(g)}</span></div>`).join('')}</div>`}];
  if(l.lv===1&&l.n>=2&&l.n<=7)items.push({h:`<h2 class="bsec"><span class="bic">${ICON.flow}</span>這堂課在大牌旅程的哪裡</h2>${journeyMap(key,true)}`});
  /* 小標題、緊接在圖前面的一段說明，都黏著下一塊，不會被拆到兩頁 */
  const B=BODY[key],FIG=['fig','table','pair','rev4','chain','cycle'];
  let held=[];
  B.forEach((b,i)=>{
    const nx=B[i+1];
    if(b.k==='sec'||((b.k==='p'||b.k==='tip')&&nx&&FIG.includes(nx.k))){held.push(b);return}
    const pb=held.some(x=>x.pb);
    items.push({h:held.map(x=>blockHTML(x,true)).join('')+blockHTML(b,true),newPage:b.k==='card'||pb});held=[];
  });
  /* 旅程地圖窄而長：把緊接著的那段導言放在地圖右邊，同一頁讀完 */
  if(items[1]&&/jmap/.test(items[1].h)&&items[2]&&!items[2].newPage&&!/<(img|table)\b|class="(bfig|pairb|rev4|chain|cycle)/.test(items[2].h)){
    items.splice(1,2,{h:`<div class="pside"><div class="pside-a">${items[1].h}</div><div class="pside-b">${items[2].h}</div></div>`});
  }
  items.push({h:practiceSec(l,key,true),newPage:true});
  app.innerHTML=`<div class="noprint row"><a class="btn" href="#${key}">← 回課堂頁</a><span class="demo">這是紙本講義的版面預覽。網頁裡不能直接列印，PDF 檔由這份資料另外產出。</span></div>
  <div class="paper" id="paper"></div>`;
  const srcs=[...new Set(items.flatMap(it=>[...it.h.matchAll(/(?:src|href)="((?:cards|fairy)\/[^"]+)"/g)].map(m=>m[1])))];
  Promise.all(srcs.map(s=>new Promise(r=>{const im=new Image();im.onload=im.onerror=r;im.src=s}))).then(()=>{
    paginate($('#paper'),items,`角爸塔羅・第${ZH[l.lv-1]}階 ${L.name}`,`第 ${l.n} 堂`);document.body.dataset.paged='1'});
}
/* 紙本排版：A4 內容區 182×268mm。依序放進頁面，放不下就換頁；
   最後把每一頁放大到剛好填滿（最多放大 1.35 倍），避免下方大片空白。 */
function paginate(root,items,left,right){
  const MM=96/25.4,W=Math.round(182*MM),H=Math.round(262*MM);
  const pages=[];
  const newPage=()=>{const p=document.createElement('div');p.className='ppage';p.innerHTML=`<header class="phead"><span>${esc(left)}</span><span>${esc(right)}・${pages.length+1}</span></header><div class="pin"></div>`;root.appendChild(p);pages.push(p);return p.querySelector('.pin')};
  let cur=newPage();
  items.forEach(it=>{
    if(it.newPage&&cur.children.length)cur=newPage();
    const w=document.createElement('div');w.className='pit';w.innerHTML=it.h;cur.appendChild(w);
    if(cur.scrollHeight>H&&cur.children.length>1){cur.removeChild(w);cur=newPage();cur.appendChild(w)}
  });
  const search=(f,lo,hi)=>{if(f(hi)<=H)return hi;for(let k=0;k<12;k++){const m=(lo+hi)/2;if(f(m)<=H)lo=m;else hi=m}f(lo);return lo};
  root.querySelectorAll('img').forEach(i=>i.loading='eager');
  pages.forEach(p=>{
    const pin=p.querySelector('.pin');
    /* 放大後若有東西超出頁寬（圖被切、字擠在一起），就當作放不下 */
    const wide=()=>{const R=pin.getBoundingClientRect().right+2;
      for(const e of pin.querySelectorAll('*')){if(e.closest('svg')&&e.tagName.toLowerCase()!=='svg')continue;
        if(e.getBoundingClientRect().right>R)return true;
        if(e.clientWidth>0&&e.scrollWidth>e.clientWidth+2&&getComputedStyle(e).display!=='inline')return true}
      return false};
    const fit=z=>{pin.style.zoom=z;pin.style.width=(W/z)+'px';return wide()?H*9:pin.scrollHeight*z};
    if(fit(1)>H){search(fit,0.8,1);return}
    const z=search(fit,1,1.25);
    /* 還很空的頁面（多半只有一張圖），整頁再放大一點 */
    if(pin.scrollHeight*z<H*0.8)search(fit,z,1.6);
  });
}
/* ---------- 大牌旅程地圖：愚人在最上面，下面身、心、靈三排各 7 張 ---------- */
const JROWS=[['身','身的旅程','1～7 歲',1],['心','心的旅程','8～14 歲',8],['靈','靈的旅程','15～21 歲',15]];
const mid=n=>'M'+String(n).padStart(2,'0');
function journeyMap(cur,print){
  const L1=LESSONS.filter(l=>l.lv===1),lessOf=n=>L1.find(l=>l.cards.includes(mid(n)));
  const jc=n=>{const l=lessOf(n),on=cur&&l?.key===cur,c=C[mid(n)];
    const inner=`<img src="${img(mid(n))}" alt=""><span><b>${n}</b> ${esc(c.name)}</span>`;
    return print?`<div class="jc${on?' on':''}${cur&&!on?' dim':''}">${inner}</div>`:`<a class="jc${on?' on':''}${cur&&!on?' dim':''}" href="#${on?'card-'+mid(n):l.key}" title="${on?'看這張牌':'第 '+l.n+' 堂：'+esc(l.t)}">${inner}</a>`};
  const seg=(a,b)=>{const out=[];let s=a;for(let n=a;n<=b+1;n++){if(n>b||lessOf(n)!==lessOf(s)){const l=lessOf(s);out.push(`<span class="jseg${cur===l.key?' on':''}" style="grid-column:${s-a+1}/${n-a+1}">${print?`第 ${l.n} 堂`:`<a href="#${l.key}">第 ${l.n} 堂</a>`}</span>`);s=n}}return out.join('')};
  return `<div class="jmap${print?' print':''}">
   <div class="jrow jstart"><div class="jlab"><b>啟程</b><small>0 歲</small></div><div class="jone">${jc(0)}<span class="jseg one${cur===lessOf(0).key?' on':''}">${print?'第 2 堂':`<a href="#${lessOf(0).key}">第 2 堂</a>`}</span></div></div>
   ${JROWS.map(([k,t,age,a])=>`<div class="jrow"><div class="jlab"><b>${k}</b><small>${t}<br>${age}</small></div><div><div class="jcards">${[0,1,2,3,4,5,6].map(i=>jc(a+i)).join('')}</div><div class="jsegs">${seg(a,a+6)}</div></div></div>`).join('')}
  </div>`;
}
function journeyPage(){
  if(!isOpen(1)){app.innerHTML=lockBox(1);return}
  document.body.dataset.lv=1;
  app.innerHTML=`<section class="lvbanner"><div class="eyebrow"><a href="#lv1">第一階</a>・總圖</div><h1>大牌旅程地圖</h1>
  <p class="lead">22 張大牌是愚人長大的故事：他從 0 歲出發，一張牌長大一歲。先走「身」的旅程，在外面的世界站穩自己；再走「心」的旅程，往內認識自己；最後走「靈」的旅程。點一張牌，就會跳到講那張牌的課。</p></section>
  ${journeyMap()}
  <div class="row">${TEACHER()?'<a class="btn" href="#print-journey">預覽紙本頁</a>':''}<a class="btn solid" href="#l1-2">從第 2 堂開始一堂一堂看 →</a></div>`;
}
function journeyPrint(){
  if(!isOpen(1)){app.innerHTML=lockBox(1);return}
  app.innerHTML=`<div class="noprint row"><a class="btn" href="#journey">← 回地圖</a><span class="demo">紙本頁預覽</span></div>
  <div class="paper jpaper"><header class="phead"><span>角爸塔羅・第一階 塔羅語言學入門</span><span>大牌旅程地圖</span></header><h1>大牌旅程</h1>${journeyMap(null,true)}
  <p class="demo">愚人從 0 歲出發，一張牌長大一歲：身的旅程 1～7 歲、心的旅程 8～14 歲、靈的旅程 15～21 歲。</p></div>`;
}
/* ---------- 試作：同一張牌的第一階與第三階版面 ---------- */
const POSL={now:'現況',why:'原因',block:'阻礙',excess:'過度',do:'行動',become:'將成為',partner:'對方',outcome:'結果'};
function l3Block(id){
  const b=bodyCard(id),c=C[id],U=mn(id,0),R=mn(id,1),cases=['u','r'].flatMap(r=>(LD[id+r]||[]).map((x,i)=>({...x,r,i})));
  const one=s=>esc(String(s||'').split(/[。；]/)[0]);
  const views=[...U.facets.map(f=>[f,0]),...R.facets.map(f=>[f,1])].sort((x,y)=>y[0][3]-x[0][3]).slice(0,5);
  const posGrid=(m,r)=>Object.entries(POSL).filter(([k])=>m.as&&m.as[k]).map(([k,l])=>`<div class="p3"><b>${l}</b><textarea rows="2" placeholder="${c.name}${r?'逆位':''}在「${l}」，我會說……" data-k="${id}${r}${k}"></textarea><details><summary>老師的答案</summary><p>${esc(m.as[k])}</p></details></div>`).join('');
  return `<div class="cblock l3 nohp" data-card="${id}"><div class="chot">
   <button class="btn hpt" type="button" aria-pressed="false">顯示標號</button>
   <div class="hotimg"><img src="${img(id)}" alt="${esc(c.full)}">${hotLayer(b.hot)}</div>
   <div class="l3sum"><div><i>看</i>${one(b.see)}</div><div><i>說</i>${one(b.story)}</div><div><i>用</i>${one(b.use)}</div></div></div>
   <div class="cinfo"><div class="cage">第三階・複習與延伸</div><a class="cname" href="#card-${id}">${esc(c.full)}</a>
   <div class="cviews big"><b>同一張牌，不同觀點</b><p class="demo">從老師的案例統計出來的幾種用法，數字是用過的次數。先寫你自己的聯想，再打開老師的例子。</p>
    ${views.map(([f,r],i)=>`<div class="v3"><div class="vh"><i>${i+1}</i><em>${esc(f[0])}</em>${r?'<span class="rt rt-逆轉">逆位</span>':''}<span class="vn">${f[3]} 次</span></div>
     <textarea rows="2" placeholder="什麼樣的人、什麼樣的處境，會是這一種？"></textarea><details><summary>老師的例子</summary><p>${esc(f[1])}${f[2]&&f[2]!=='待補'?`<br><span class="demo">建議時：${esc(f[2])}</span>`:''}</p></details></div>`).join('')}</div>
   <div class="pos3"><div class="p3head"><b>放在不同位置</b><span class="seg"><button class="on" data-r="0">正位</button><button data-r="1">逆位</button></span></div>
    <div class="p3grid" data-r="0">${posGrid(U,'')}</div><div class="p3grid" data-r="1" hidden>${posGrid(R,1)}</div></div>
   <div class="crev"><b style="color:var(--rose)">逆位四種解法</b>${revHTML(b.rev,1)}</div>
   <div class="cases3"><b>塔羅案例課堂</b><p class="demo">先看問題和位置，自己說一次，再打開老師的解讀。</p>
    ${cases.map(x=>`<details class="case3"><summary><span class="rt ${x.r==='r'?'rt-逆轉':'rt-延遲'}">${x.r==='r'?'逆位':'正位'}</span>${esc(x.q)}<small>${esc(posShort(x))}</small></summary><p>${esc(x.line)}</p><a href="${CASEPAGE}#k-${esc(x.case)}" target="_blank" rel="noopener">在案例課堂打開 ${esc(x.case)}</a></details>`).join('')}</div>
   </div></div>`;
}
function protoPage(id){
  if(!TEACHER())return home();
  const b=bodyCard(id);if(!b){app.innerHTML='<p>這張牌還沒有講義資料。</p>';return}
  const l1={...b,rev:[['逆轉','從獨立變成依賴：沒辦法一個人。'],['否定','缺乏自信，覺得自己做不到。']]};
  const rows=[['三層次（看、說、用）','完整三個色塊','縮成三行摘要，放在牌圖下面'],['符號標號圖','預設打開，附「代表什麼」','預設關閉，需要時再開'],['同一張牌，不同觀點','三個觀點加一個問題','五種用法（依案例次數排序），每種先寫聯想，再看老師的例子'],['放在不同位置','列出四個位置的說法','八個位置空白，先寫再看老師的答案，正逆位可切換'],['逆位','舉兩個最常用的例子','四種解法完整標記'],['牌義落地／案例','不放','列出塔羅案例課堂的案例，先猜再看']];
  app.innerHTML=`<section class="lvbanner"><div class="eyebrow">試作・只有講師版看得到</div><h1>${esc(C[id].full)}：第一階和第三階的版面</h1><p class="lead">同一個版面骨架，第三階把原則縮短，把聯想和練習放大。</p></section>
  <div class="scroll"><table class="btable cmp"><thead><tr><th>區塊</th><th>第一階・剛認識這張牌</th><th>第三階・實戰聯想</th></tr></thead><tbody>${rows.map(r=>`<tr><th scope="row">${r[0]}</th><td>${r[1]}</td><td>${r[2]}</td></tr>`).join('')}</tbody></table></div>
  <div class="seg big" role="tablist"><button class="on" data-v="1">第一階版面</button><button data-v="3">第三階版面</button></div>
  <div class="pv" data-lv="1" id="pv1">${cardBlock(l1)}</div>
  <div class="pv" data-lv="3" id="pv3" hidden>${l3Block(id)}</div>`;
  app.querySelectorAll('.seg.big button').forEach(x=>x.onclick=()=>{app.querySelectorAll('.seg.big button').forEach(y=>y.classList.toggle('on',y===x));$('#pv1').hidden=x.dataset.v!=='1';$('#pv3').hidden=x.dataset.v!=='3'});
  app.querySelectorAll('.pos3 .seg button').forEach(x=>x.onclick=()=>{const p=x.closest('.pos3');p.querySelectorAll('.seg button').forEach(y=>y.classList.toggle('on',y===x));p.querySelectorAll('.p3grid').forEach(g=>g.hidden=g.dataset.r!==x.dataset.r)});
  bindCards();
  const t3=app.querySelector('#pv3 .hpt');if(t3)t3.onclick=()=>{const cb=t3.closest('.cblock'),off=cb.classList.toggle('nohp');t3.textContent=off?'顯示標號':'隱藏標號，看原圖'};
}
/* ---------- 課堂頁 ---------- */
const BLK=['#b23f66','#4b2c6e','#d98aa5','#7b5ba3','#c7b3dd','#e9b6c6','#8e6bb3'];
function lesson(key){
  const l=LESSONS.find(x=>x.key===key);if(!l)return home();
  if(!isOpen(l.lv)){app.innerHTML=lockBox(l.lv);return}
  const L=K.LEVELS[l.lv-1],done=store.get('done',{}),T=TEACHER();
  let t=0;const hh=x=>`${Math.floor(x/60)}:${String(x%60).padStart(2,'0')}`;
  const sched=l.blocks.map(b=>{const s=t;t+=b.m;return `<li><span class="tm">${hh(s)}–${hh(t)}<small>${b.m} 分鐘</small></span><span><b>${esc(b.t)}</b>${b.d?`<span class="d">${esc(b.d)}</span>`:''}</span></li>`}).join('');
  const bar=l.blocks.map((b,i)=>`<span title="${esc(b.t)} ${b.m} 分" style="width:${b.m/1.2}%;background:${b.t==='休息'?'var(--line)':BLK[i%7]}"></span>`).join('');
  let cardsBlock='';
  if(l.cards.length){
    if(l.lv===2&&l.cards.every(id=>C[id].type==='pip')){const nums=[...new Set(l.cards.map(id=>C[id].rank))];cardsBlock=nums.map(n=>`<h3>${n===1?'王牌':'數字 '+n}</h3><div class="cards">${l.cards.filter(id=>C[id].rank===n).map(id=>cardTile(id)).join('')}</div>`).join('');}
    else if(l.lv===2){const rs=[...new Set(l.cards.map(id=>C[id].rank))];cardsBlock=rs.map(r=>`<h3>${K.RANK[r]}：${esc(K.COURT[r].el)}・${esc(K.COURT[r].stage)}</h3><div class="cards">${l.cards.filter(id=>C[id].rank===r).map(id=>cardTile(id)).join('')}</div>`).join('');}
    else cardsBlock=`<div class="cards">${l.cards.map(id=>cardTile(id,C[id].type==='major'?journey(mn(id)).replace('大牌旅程：','').slice(0,10):'')).join('')}</div>`;
  }
  const lands=landOf(l.cards).sort((a,b)=>(l.lv===1?simpleSp(b)-simpleSp(a):0)||(b.gap-a.gap)).slice(0,4);
  const up=unlocked(),pr=(l.principles||[]).filter(p=>PRIN[p]);
  app.innerHTML=`<div class="wrap"><aside class="toc"><a class="lvname" href="#lv${l.lv}">第${ZH[l.lv-1]}階・${esc(L.name)}</a>${L.lessons.map((x,i)=>`<a href="#l${l.lv}-${i+1}" class="${i+1===l.n?'on':''} ${done[`l${l.lv}-${i+1}`]?'done':''}"><span class="n">${i+1}</span><span>${esc(x.t)}</span></a>`).join('')}</aside>
  <article><section class="lbanner"><span class="bigno">${l.n}</span><div><div class="eyebrow">第${ZH[l.lv-1]}階・第 ${l.n} 堂${l.stage?'・'+esc(l.stage):''}</div><h1>${esc(l.t)}</h1></div></section>
  <div class="goalrow"><div class="eyebrow">這堂課結束時，你能夠</div>${l.goals.map((g,i)=>`<div class="goal"><i>${i+1}</i><span>${esc(g)}</span></div>`).join('')}</div>
  ${T&&BODY[key]?`<div class="row"><a class="btn" href="#print-${key}">預覽紙本講義</a></div>`:''}
  ${T?sec('時間配置',`<div class="tbar">${bar}</div><ol class="sched">${sched}</ol><p class="demo">講義出處：${esc(l.src)}</p>`):''}
  ${l.lv===1&&l.n>=2&&l.n<=7?`<h2 class="bsec"><span class="bic">${ICON.flow}</span>這堂課在大牌旅程的哪裡</h2>${journeyMap(key)}<p class="demo">亮起來的是這堂課的牌，點它看牌義；點其他的牌會跳到那一堂。<a href="#journey">看大牌旅程總圖</a></p>`:''}
  ${l.cards.length&&!(BODY[key]||[]).some(b=>b.k==='card')?`<h2>這堂課的牌</h2>${cardsBlock}`:''}
  ${l.tool==='soul'?sec('性格靈魂牌',soulGroups()+`<div class="row"><a class="btn solid" href="#soul">算算看</a></div>`,true):''}
  ${BODY[key]?renderBody(BODY[key]):''}
  ${BODY[key]?practiceSec(l,key):''}
  ${!BODY[key]&&l.spreads.length?sec('牌陣',l.spreads.map(s=>`<h3>${esc(spName(s))}</h3>${spreadHTML(s,null,460)}<div class="row"><a class="btn" href="#spread-${s}">用這個牌陣抽牌</a></div>`).join('')):''}
  ${l.lv>2&&lands.length?sec('牌義落地',`<p>這堂課的牌，在老師的真實案例裡是怎麼說的？看完一則就可能解鎖新的解牌原則。</p><div class="grid">${lands.map(landTile).join('')}</div>`):''}
  ${BODY[key]?'':sec('課堂練習',`<p>${esc(l.activity)}</p>${l.homework!=='—'?`<p><b>回家作業：</b>${esc(l.homework)}</p>`:''}`)}
  ${pr.length?sec('這堂課的解牌原則',`<p class="demo">完成這堂課就會解鎖。</p><ul class="goals">${pr.map(p=>`<li>${up.has(p)?`<a href="#tools">${esc(PRIN[p])}</a>`:'（完成這堂課後解鎖）'}</li>`).join('')}</ul>`):''}
  ${l.quiz?`<div class="row"><a class="btn" href="#quiz-${l.quiz}">第${ZH[l.quiz-1]}階小測</a></div>`:''}
  ${T?sec('備課筆記','<textarea id="lnote" placeholder="逐字稿段落、要舉的案例……"></textarea><div class="demo" id="lnst"></div>'):''}
  <div class="row"><button class="btn ${done[key]?'done':''}" id="done">${done[key]?'已完成這堂課 ✓':'完成這堂課'}</button></div>
  <div class="pager">${pg(LESSONS.indexOf(l)-1,1)}${pg(LESSONS.indexOf(l)+1,0)}</div></article></div>`;
  $('#done').onclick=()=>{markDone(key,!done[key]);lesson(key)};
  bindFairy();bindCards();bindPractice(l,key);
  if(T)bindNote('lnote','lnst',`ln/${key}`);
}
const pg=(i,back)=>{const l=LESSONS[i];return l&&isOpen(l.lv)?`<a class="btn" href="#${l.key}">${back?'← ':''}第${ZH[l.lv-1]}階第 ${l.n} 堂${back?'':' →'}</a>`:'<span></span>'};
function bindNote(tid,sid,path){
  const t=$('#'+tid),s=$('#'+sid);if(!t)return;
  if(!db){s.textContent='發布後的頁面才能儲存。';return}
  db.doc(path).get().then(d=>{if(d.exists&&t.value==='')t.value=d.data().text||''}).catch(()=>{});
  let tm;t.oninput=()=>{clearTimeout(tm);s.textContent='…';tm=setTimeout(async()=>{try{await db.doc(path).set({text:t.value,at:Date.now()});s.textContent='已儲存'}catch(e){s.textContent='沒存成功'}},800)};
}
async function getText(path){if(!db)return '';try{const d=await db.doc(path).get();return d.exists?(d.data().text||''):''}catch(e){return ''}}

/* ---------- 牌頁 ---------- */
const splitSigns=m=>{const out=[];[...m.img].forEach(t=>t.split(/[；;。，]/).forEach(s=>{s=s.trim();if(s&&!out.includes(s))out.push(s)}));return out};
function pairsBlock(id,rev,m,slot){
  /* 能指 → 所指：老師整理過的對照表優先；沒有就並列「看到的」與「指向的」 */
  const sz=SZ[id];
  if(sz&&sz.length)return `<div>${sz.map(([a,b])=>`<div class="pair"><span>${esc(a)}</span><span class="ar">→</span><b style="color:var(--plum)">${esc(b)}</b></div>`).join('')}</div>`;
  return `<div class="cols2"><div><div class="eyebrow">能指：牌面上看到的</div><ul class="goals">${splitSigns(m).map(x=>`<li>${esc(x)}</li>`).join('')}</ul></div><div><div class="eyebrow">所指：這些符號指向的意思</div><ul class="goals">${nonJourney(mn(id,0).mean).map(x=>`<li>${esc(x)}</li>`).join('')||'<li class="demo">（課堂補充）</li>'}</ul></div></div>`;
}
let SZ={};
async function loadSZ(id){if(!db||SZ[id]!==undefined)return;try{const d=await db.doc('sz/'+id).get();SZ[id]=d.exists?(d.data().pairs||[]):[]}catch(e){SZ[id]=[]}}
async function card(id,rev){
  const c=C[id];if(!c)return cards();if(!isOpen(cardLv(id))){app.innerHTML=lockBox(cardLv(id));return}
  await loadSZ(id);
  const m=mn(id,rev),mu=mn(id,0),T=TEACHER(),info=K.INFO[id];
  const idx=K.CARDS.findIndex(x=>x.id===id),nav2=[K.CARDS[idx-1],K.CARDS[idx+1]].map(x=>x&&isOpen(cardLv(x.id))?x:null),l=cardLesson[id];
  const list=a=>a.length?`<ul class="goals">${a.map(x=>`<li>${esc(x)}</li>`).join('')}</ul>`:'<p class="demo">（課堂補充）</p>';
  const A=m.as,pos=[['現況',A.now],['停在這裡的原因',A.why],['阻礙',A.block],['用過頭',A.excess],['對方',A.partner],['結果',A.outcome]].filter(x=>x[1]);
  const lands=(LD[id+(rev?'r':'u')]||[]).map((x,i)=>({...x,k:id+(rev?'r':'u'),i}));
  const story=c.type==='major'?journey(mu):c.type==='court'?`${K.SUIT[c.suit].name}（${K.SUIT[c.suit].el}）家族的${K.RANK[c.rank]}：${K.SUIT[c.suit].el}中之${K.COURT[c.rank].el}，${K.COURT[c.rank].stage}`:`${K.SUIT[c.suit].name}（${K.SUIT[c.suit].el}）的${c.rank===1?'王牌':'數字 '+c.rank}`;
  app.innerHTML=`<div class="cardpage"><div class="big"><img src="${img(id)}" class="${rev?'rev':''}" alt="${esc(cname(id))}">
   <div class="row"><div class="seg" role="group" aria-label="正逆位"><button class="${rev?'':'on'}" data-r="0">正位</button><button class="${rev?'on':''}" data-r="1">逆位</button></div></div>
   ${T?`<a class="btn" href="${CASEPAGE}#c-${code(id,rev)}" target="_blank" rel="noopener">在案例課堂打開</a>`:''}</div>
  <div><div class="eyebrow">${c.type==='major'?'大阿爾克那':c.type==='court'?'宮廷牌':'數字牌'}${l?`・<a href="#${l.key}">第${ZH[l.lv-1]}階第 ${l.n} 堂</a>`:''}</div>
  <h1>${rev?'逆位 ':''}${esc(cname(id))}</h1>
  <div class="tnote" id="tn" hidden></div>
  <h3>牌面故事</h3><p>${esc(story)}</p><p class="demo">${esc(mu.img.join('；'))}</p>
  <h3>能指與所指</h3>${pairsBlock(id,rev,mu)}
  <h3>${rev?'逆位的現代牌義':'現代牌義'}</h3>${list(rev?m.rev:m.up)}
  ${m.use.length?sec('占卜時的用法',list(m.use)):''}
  ${pos.length?sec('放在不同位置',`<ul class="goals">${pos.map(([a,b])=>`<li><b>${a}</b>：${esc(b)}</li>`).join('')}</ul>`):''}
  ${A.do||A.become?sec('在建議位置',`<ul class="goals">${A.do?`<li>去做：${esc(A.do)}</li>`:''}${A.become?`<li>成為：${esc(A.become)}</li>`:''}</ul>`):''}
  ${m.facets.length?sec('案例裡最常的講法',`<p class="demo">從 ${m.n} 則案例整理，右邊是出現次數。</p>`+m.facets.map(f=>`<div class="facet"><b>${esc(f[0])}</b><span>${esc(f[1])}</span><span class="demo">${f[2]?'建議：'+esc(f[2]):''}</span><span class="n">${f[3]} 次</span></div>`).join('')):''}
  ${lands.length&&(TEACHER()||OPEN().includes(3))?sec(`牌義落地（${lands.length} 則案例）`,`<div class="grid">${lands.map(landTile).join('')}</div>`):''}
  ${T&&info?sec('舊講義資訊圖核對',`<p>資訊圖寫：${esc(info[0])}</p><p>${esc(info[2])}</p>`):''}
  ${T?sec('整理能指 → 所指',`<p class="demo">一行一組，用「→」分開，例：石榴 → 智慧。存好後學員看到的就是這張對照表。</p><textarea id="szt" style="min-height:160px">${esc((SZ[id]&&SZ[id].length?SZ[id]:(mu.pairs||[]).filter(p=>p[1])).map(p=>p.join(' → ')).join('\n'))}</textarea><div class="row"><button class="btn solid" id="szs">儲存對照表</button><span class="demo" id="szm"></span></div>`):''}
  ${T?sec('講師補充（學員看得到）','<textarea id="tnote"></textarea><div class="demo" id="tnst"></div>'):''}
  <div class="pager">${nav2[0]?`<a class="btn" href="#card-${nav2[0].id}">← ${esc(cname(nav2[0].id))}</a>`:'<span></span>'}${nav2[1]?`<a class="btn" href="#card-${nav2[1].id}">${esc(cname(nav2[1].id))} →</a>`:''}</div></div></div>`;
  app.querySelectorAll('.seg button').forEach(b=>b.onclick=()=>location.hash=`card-${id}${b.dataset.r==='1'?'-r':''}`);
  const p=`tn/${id}${rev?'r':'u'}`;
  if(T){bindNote('tnote','tnst',p);$('#szs').onclick=async()=>{const pairs=$('#szt').value.split('\n').map(x=>x.split(/→|->/).map(s=>s.trim())).filter(x=>x[0]&&x[1]).slice(0,20);
    if(!db){$('#szm').textContent='發布後才能儲存';return}try{await db.doc('sz/'+id).set({pairs});SZ[id]=pairs;$('#szm').textContent='已儲存'}catch(e){$('#szm').textContent='沒存成功'}}}
  else getText(p).then(t=>{const e=$('#tn');if(t&&e){e.hidden=false;e.innerHTML=`<div class="eyebrow">老師補充</div><div style="white-space:pre-wrap">${esc(t)}</div>`}});
}
function cards(){
  const s=(t,ids)=>`<h2>${t}</h2><div class="cards">${ids.map(id=>cardTile(id)).join('')}</div>`;
  app.innerHTML=`<h1>牌</h1>${isOpen(1)?s('大阿爾克那',K.CARDS.filter(c=>c.type==='major').map(c=>c.id)):''}${isOpen(2)?['W','C','S','P'].map(x=>s(`${K.SUIT[x].name}・${K.SUIT[x].el}`,K.CARDS.filter(c=>c.suit===x).map(c=>c.id))).join(''):'<p class="demo">小牌 56 張在第二階開放。</p>'}`;
}

/* ---------- 牌義落地：牌面故事 → 能指所指 → 現代牌義 → 解牌 ---------- */
function land(){
  const open=K.CARDS.filter(c=>isOpen(cardLv(c.id)));const pick=open.find(c=>c.id===store.get('landpick','M02'))?.id||open[0]?.id;
  app.innerHTML=`<h1>牌義落地</h1>
  <p class="lead">現代牌義隨時查得到，但它從哪裡來？這一頁用老師的真實案例（已去識別），把一張牌從牌面一路走到對問卜者說的那句話。</p>
  ${sec('落地的四步',`<ol class="goals"><li><b>牌面故事</b>：這張牌在人生旅程裡的位置、牌面上發生的事。用來理解人生，還不能直接拿來解牌。</li><li><b>能指與所指</b>：牌面上的符號（能指），各自指向什麼特質（所指）。例：女祭司的石榴、冷靜的色調、布簾後的代言人，指向冷靜、理性與智慧。</li><li><b>現代牌義</b>：由能指收斂出來的關鍵字，就是現在書上查得到的牌義。</li><li><b>解牌</b>：問自己「為什麼這個位置會出現需要冷靜與理性的象徵？為什麼這裡會是女祭司？」再落到這個人身上。</li></ol>`,!store.get('landintro',0))}
  <label for="lp"><b>選一張牌</b></label><select id="lp">${open.map(c=>`<option value="${c.id}"${c.id===pick?' selected':''}>${esc(cname(c.id))}</option>`).join('')}</select><div id="lo"></div>`;
  store.set('landintro',1);
  const show=()=>{const id=$('#lp').value;store.set('landpick',id);const xs=landOf([id]),n=xs.filter(x=>seen()[x.k+'|'+x.i]).length;
    $('#lo').innerHTML=`<p class="demo" style="margin-top:12px">看過 ${n} / ${xs.length} 則</p><div class="grid">${xs.map(landTile).join('')}</div>`};
  if(pick){$('#lp').onchange=show;show()}
}
function courseList(id,rev,m){
  const bc=bodyCard(id);
  if(rev&&bc&&Array.isArray(bc.rev))return bc.rev.map((x,i)=>`${i+1}. 【${x[0]}】${x[1]}`).join('\n');
  const xs=(rev?m.rev:m.up)||[];return xs.length?xs.map((x,i)=>`${i+1}. ${x}`).join('\n'):m.core;
}
async function stage(k,i){
  const x=(LD[k]||[])[+i];if(!x)return land();const id=k.slice(0,3),rev=k.endsWith('r');
  if(!isOpen(cardLv(id))){app.innerHTML=lockBox(cardLv(id));return}
  await loadSZ(id);
  const m=mn(id,rev),mu=mn(id,0),c=C[id],T=TEACHER();
  const story=c.type==='major'?journey(mu).replace('大牌旅程：',''):'';
  const signs=SZ[id]&&SZ[id].length?SZ[id].map(p=>`${p[0]} → ${p[1]}`).join('\n'):splitSigns(mu).slice(0,4).join('\n')+'\n→ '+nonJourney(mu.mean).slice(0,2).join('；');
  const kw=m.kw||m.core;
  const steps=[
   {who:'① 牌面故事',cls:'course',t:(story?story+'\n':'')+(mu.img[0]||'')},
   {who:'② 能指 → 所指',cls:'course',t:signs},
   {who:`③ 課堂牌義：${rev?'逆位':'正位'}的幾種可能`,cls:'course',t:courseList(id,rev,m)},
   {who:`④ 碰到這個人${x.profile?'・'+x.profile:''}`,cls:'client',t:(x.multi>1&&x.bg?`這個案例占了 ${x.multi} 組牌。這張牌所在的這一組，問卜者說：${x.bg.length>110?x.bg.slice(0,110)+'…':x.bg}`:`問：${x.q}`)+`\n${plainPos(x)}`},
   {who:'換你說說看',cls:'bridge',t:`如果你是占卜師，${C[id].name}${rev?'逆位':''}出現在這裡，你會對他說什麼？先想一想，再看老師怎麼說。`,prompt:1,try:1},
   {who:'老師的解讀',cls:'mine',t:x.line},
   {who:'對照',cls:'course',t:`老師這次說的是：${x.gist}\n它比較接近上面③的哪一種？還是課堂牌義沒有列到的新說法？`,bridge:1}];
  const pr=(x.p||[]).filter(p=>CASE_P.includes(p));
  app.innerHTML=`<div class="eyebrow"><a href="#land">牌義落地</a>・<a href="#card-${id}${rev?'-r':''}">${esc(cname(id))}${rev?' 逆位':''}</a></div><h1>落地劇場</h1>
  <div class="stage"><div class="floor"><div class="actor"><img id="act" class="${rev?'rev':''}" src="${img(id)}" alt="${esc(cname(id))}"></div>
   <div class="lines">${steps.map((s,j)=>`<div class="say ${s.cls}" data-j="${j}"><span class="who">${esc(s.who)}</span><span class="tx ${s.prompt?'prompt':''}" style="white-space:pre-wrap">${esc(s.t)}</span>${s.bridge?'<div class="demo" id="bx" style="margin-top:6px;white-space:pre-wrap" hidden></div>':''}${s.try?`<textarea id="mytry" maxlength="200" placeholder="我會說……" style="margin-top:8px">${esc(store.get('try',{})[x.case+'|'+k]||'')}</textarea>${workBar('lt')}`:''}</div>`).join('')}</div></div>
   <div class="steps">${steps.map(()=>'<span></span>').join('')}</div></div>
  <div class="row"><button class="btn" id="pv2">上一步</button><button class="btn solid" id="nx">下一步</button><button class="btn" id="pl">自動播放</button>
   ${T?`<a class="btn" href="${CASEPAGE}#k-${esc(x.case)}-${code(id,rev)}" target="_blank" rel="noopener">在案例課堂打開</a>`:''}</div>
  <div id="after" hidden>${pr.length?`<p class="demo">這則案例用到的解牌原則：${pr.map(p=>`<a href="#tools">${esc(PRIN[p])}</a>`).join('、')}</p>`:''}</div>
  ${T?sec('寫下中間那一步（學員會看到）',`<p class="demo">從「${esc(kw)}」到「${esc(x.gist)}」，你想到了什麼？</p><ul class="goals"><li>是牌面上哪個細節？</li><li>想到了自己或別人的哪段經驗？</li><li>為什麼對這個人要這樣說？換一個人你會怎麼說？</li></ul><textarea id="bnote"></textarea><div class="demo" id="bnst"></div>`):''}
  <div class="pager">${+i>0?`<a class="btn" href="#stage-${k}-${+i-1}">← 上一則</a>`:'<span></span>'}${LD[k][+i+1]?`<a class="btn" href="#stage-${k}-${+i+1}">下一則 →</a>`:''}</div>`;
  let at=-1,timer=null;const says=[...app.querySelectorAll('.say')],bars=[...app.querySelectorAll('.steps span')];
  const go=n=>{if(!says[0].isConnected){clearInterval(timer);return}at=Math.max(-1,Math.min(steps.length-1,n));$('#act').classList.toggle('up',at>=0);says.forEach((s,j)=>s.classList.toggle('on',j<=at));bars.forEach((b,j)=>b.classList.toggle('on',j<=at));
    if(at===steps.length-1){$('#after').hidden=false;if(!T)markSeen(k,i)}};
  $('#nx').onclick=()=>go(at+1);$('#pv2').onclick=()=>go(at-1);
  $('#pl').onclick=()=>{clearInterval(timer);go(-1);let n=0;timer=setInterval(()=>{go(n++);if(n>=steps.length)clearInterval(timer)},2200)};
  const path=`ld/${x.case}-${k}`,bx=$('#bx');
  getText(path).then(t=>{if(t){bx.hidden=false;bx.textContent='老師說明：'+t;if(T&&$('#bnote'))$('#bnote').value=t}});
  if(T){bindNote('bnote','bnst',path);$('#bnote').addEventListener('input',e=>{bx.hidden=!e.target.value;bx.textContent='老師說明：'+e.target.value})}
  const mt=$('#mytry');if(mt)mt.oninput=()=>{const t=store.get('try',{});t[x.case+'|'+k]=mt.value;store.set('try',t)};
  bindWorkBar('lt',()=>{const t=($('#mytry').value||'').trim();if(!t){toast('先寫下你會怎麼說');return null}return {k:'land',sp:'sp002',ref:`${k}|${i}`,q:x.q.slice(0,LIM.q),c:[[id,rev?1:0]],n:[t.slice(0,LIM.note)],s:''}});
  setTimeout(()=>go(0),300);
}

/* ---------- 解牌原則圖鑑：看案例、上完課才解鎖 ---------- */
function tools(){
  const u=unlocked(),T=TEACHER(),openIds=K.CARDS.filter(c=>isOpen(cardLv(c.id))).map(c=>c.id),all=landOf(openIds),s=seen();
  const caseOf=p=>all.filter(x=>x.p.includes(p));
  const keys=Object.keys(PRIN).filter(p=>CASE_P.includes(p)?caseOf(p).length:LESSONS.some(l=>isOpen(l.lv)&&(l.principles||[]).includes(p)));
  const shown=keys.filter(p=>u.has(p)),hidden=keys.length-shown.length;
  app.innerHTML=`<h1>解牌原則</h1><p class="lead">把牌義落到一個人身上時，老師反覆用到的方法。看案例、上完課，就會一條條解鎖。</p>
  <div class="grid" style="grid-template-columns:repeat(auto-fill,minmax(180px,1fr))"><div class="tile"><div class="eyebrow">已解鎖</div><b class="result">${shown.length}</b> 條</div><div class="tile"><div class="eyebrow">看過的案例</div><b class="result">${all.filter(x=>s[x.k+'|'+x.i]).length}</b> / ${all.length} 則</div></div>
  ${shown.map(p=>{const cs=caseOf(p),n=cs.filter(x=>s[x.k+'|'+x.i]).length;return sec(`${esc(PRIN[p])}${T?` <span class="demo">${p}</span>`:''}`,
    `<div style="white-space:pre-wrap">${esc(prDesc(p))}</div>${cs.length?`<h3>用到這條原則的案例（看過 ${n} / ${cs.length}）</h3><div class="grid">${cs.map(landTile).join('')}</div>`:`<p class="demo">這條原則在課堂上講解。</p>`}`)}).join('')}
  ${hidden?`<div class="lockbox">還有 ${hidden} 條原則藏在案例和課堂裡。</div>`:''}
  ${!shown.length?`<p><a class="btn solid" href="#land">去看第一則案例</a></p>`:''}`;
}

/* ---------- 牌陣與抽牌（交作業） ---------- */
function spreads(){
  const list=ALLSP.filter(s=>isOpen(SPLV[s]));
  app.innerHTML=`<h1>牌陣</h1><p class="lead">牌陣配置照老師的牌陣範例圖。</p>
  <div class="grid" style="grid-template-columns:repeat(auto-fill,minmax(300px,1fr))">${list.map(k=>{const s=spreadDef(k);return `<a class="tile" href="#spread-${k}"><b class="wk" style="font-size:19px;color:var(--plum)">${esc(spName(k))}</b>${spreadHTML(k,null,270)}<div class="demo">${s.pos.map((p,i)=>(i+1)+' '+esc(p[1])).join('・')}</div></a>`}).join('')}</div>`;
}
let draw=null;const LIM={q:100,note:300,sum:300,total:1000};
function spread(sid){
  const S0=spreadDef(sid);if(!S0)return spreads();if(!isOpen(SPLV[sid])){app.innerHTML=lockBox(SPLV[sid]);return}
  const d=draw&&draw.sid===sid?draw:null,n=d?d.n:store.get('choiceN',2),S=spreadDef(sid,n),pool=store.get('pool',isOpen(2)?'all':'major');
  app.innerHTML=`<div class="eyebrow"><a href="#spreads">牌陣</a></div><h1>${esc(spName(sid))}</h1>${S.note?`<p class="demo">${esc(S.note)}</p>`:''}
  <div class="row">${sid==='choice'?`<label>選項數 <select id="cn" style="width:auto">${[2,3,4,5].map(x=>`<option${x===n?' selected':''}>${x}</option>`).join('')}</select></label>`:''}
  <select id="pool" style="width:auto"><option value="major"${pool==='major'?' selected':''}>大牌 22 張</option>${isOpen(2)?`<option value="all"${pool==='all'?' selected':''}>全部 78 張</option><option value="minor"${pool==='minor'?' selected':''}>小牌 56 張</option>`:''}</select>
  <label><input type="checkbox" id="userev" ${store.get('userev',true)?'checked':''}> 含逆位</label><button class="btn solid" id="go">${d?'重新抽牌':'抽牌'}</button></div>
  ${spreadHTML(sid,d&&d.cards,null,n)}
  ${TEACHER()&&S.ex?.length?sec('案例課堂裡用這個牌陣的案例',`<ul>${S.ex.map(e=>`<li><a href="${CASEPAGE}#k-${esc(e[0])}" target="_blank" rel="noopener">${esc(e[1])}</a>（${esc(e[2])}）</li>`).join('')}</ul>`):''}
  <div id="rd"></div>`;
  if($('#cn'))$('#cn').onchange=e=>{store.set('choiceN',+e.target.value);draw=null;spread(sid)};
  $('#pool').onchange=e=>store.set('pool',e.target.value);$('#userev').onchange=e=>store.set('userev',e.target.checked);
  $('#go').onclick=()=>{const p=$('#pool').value,ids=K.CARDS.filter(c=>p==='all'||(p==='major'?c.type==='major':c.type!=='major')).map(c=>c.id);
    for(let i=ids.length-1;i>0;i--){const j=Math.floor(Math.random()*(i+1));[ids[i],ids[j]]=[ids[j],ids[i]]}
    draw={sid,n,cards:S.pos.map((_,i)=>[ids[i],$('#userev').checked&&Math.random()<.3?1:0]),notes:S.pos.map(()=>''),q:'',sum:''};spread(sid)};
  if(d)reading(S,sid);
}
/* ---------- 學員作業：交給老師，或只存在自己這裡 ---------- */
const KINDS={fairy:'童話卡練習',land:'落地劇場練習'};
const subLabel=s=>KINDS[s.k]||spName(s.sp);
const subCards=s=>s.k==='fairy'&&FY?(s.f||[]).map(id=>FY.cards.find(c=>c.id===id)?.t||'').join('、'):s.c.map(([id,r])=>esc(cname(id))+(r?'（逆）':'')).join('、');
function workBar(pre){return `<div class="row workbar"><button class="btn solid" id="${pre}send">交給老師</button><button class="btn" id="${pre}keep">只儲存，不交</button>${TEACHER()?'':`<span class="live ${classRoom?'on':''}"><i></i><span>${classRoom?'已連上教室':'還沒連上教室'}</span></span>`}</div><div id="${pre}out"></div>`}
function bindWorkBar(pre,make){
  const out=$('#'+pre+'out');
  const go=send=>{const body=make();if(!body)return;
    if(send&&TEACHER()){out.innerHTML='<div class="tnote">講師版不用交，學員版才會出現在收件匣。</div>';return}
    if(send&&(!uid||!ROSTER)){out.innerHTML='<div class="tnote">要先登入並由老師開通，才能交給老師。可以先按「只儲存」。</div>';return}
    const sub={id:'s'+Date.now().toString(36)+Math.random().toString(36).slice(2,5),ts:Date.now(),...body};if(!send)sub.unsent=1;
    const mine=store.get('mine',[]);mine.unshift(sub);store.set('mine',mine.slice(0,80));
    if(send){const q=store.get('queue',[]);q.push(sub);store.set('queue',q);sendPresence()}
    out.innerHTML=send?`<div class="tnote"><div class="eyebrow">已交出</div>${classRoom?'老師在線時會馬上收到；':'連上教室、老師在線時就會送達；'}老師的回饋會出現在<a href="#mine">我的練習</a>。請先別清除瀏覽器資料。</div>`
      :`<div class="tnote"><div class="eyebrow">已儲存</div>存在這支手機／這台電腦的<a href="#mine">我的練習</a>，之後想交也可以在那裡交。</div>`};
  const s=$('#'+pre+'send'),k=$('#'+pre+'keep');if(s)s.onclick=()=>go(1);if(k)k.onclick=()=>go(0);
}
function reading(S,sid){
  const T=TEACHER();
  $('#rd').innerHTML=`<h2>寫下你的解讀</h2><label for="q"><b>問題</b></label><input type="text" id="q" maxlength="${LIM.q}" value="${esc(draw.q)}" placeholder="例：這份工作接下來半年的發展？">
  <div class="reading">${S.pos.map((p,i)=>{const [id,r]=draw.cards[i];return `<div class="rd"><div class="eyebrow">${i+1}・${esc(p[1])}</div><a href="#card-${id}${r?'-r':''}"><b>${esc(cname(id))}</b></a> <span class="chip">${r?'逆位':'正位'}</span>
   <textarea data-i="${i}" maxlength="${LIM.note}" placeholder="為什麼「${esc(p[1])}」會出現這張牌？">${esc(draw.notes[i])}</textarea>
   <details><summary>提示</summary><p class="demo">${esc(mn(id,r).kw||mn(id,r).core)}</p></details></div>`}).join('')}</div>
  <h3>總結與建議</h3><textarea id="sum" maxlength="${LIM.sum}">${esc(draw.sum)}</textarea><div class="cnt" id="cnt"></div>
  ${workBar('rd')}`;
  const total=()=>[draw.q,draw.sum,...draw.notes].join('').length;
  const upd=()=>{const n=total();$('#cnt').textContent=`${n} / ${LIM.total} 字`;$('#cnt').classList.toggle('over',n>LIM.total);if($('#rdsend'))$('#rdsend').disabled=n>LIM.total};
  app.querySelectorAll('#rd textarea[data-i]').forEach(t=>t.oninput=()=>{draw.notes[+t.dataset.i]=t.value;upd()});
  $('#q').oninput=e=>{draw.q=e.target.value;upd()};$('#sum').oninput=e=>{draw.sum=e.target.value;upd()};upd();
  bindWorkBar('rd',()=>{if(total()>LIM.total){toast('字數超過上限');return null}return {k:'draw',sp:sid,lesson:draw.lesson||'',q:draw.q.slice(0,LIM.q),c:draw.cards,n:draw.notes.map(x=>x.slice(0,LIM.note)),s:draw.sum.slice(0,LIM.sum)}});
}
function mine(){
  const list=store.get('mine',[]),q=store.get('queue',[]).map(s=>s.id),fb=FBK.fb||{},ack=FBK.acks||{};
  app.innerHTML=`<h1>我的練習</h1>
  ${list.length?list.map(s=>`<div class="tile" style="margin:12px 0"><div class="eyebrow">${new Date(s.ts).toLocaleString('zh-TW')}・${esc(subLabel(s))}・${ack[s.id]?'<span class="seen">老師已收到</span>':q.includes(s.id)?'等待送達':s.unsent?'只存在這裡，還沒交':''}</div><b>${esc(s.q||'（沒寫問題）')}</b><div class="demo">${subCards(s)}</div>
   <details><summary>我寫的內容</summary>${(s.n||[]).map(x=>`<p style="white-space:pre-wrap;margin:6px 0">${esc(x)}</p>`).join('')}${s.s?`<p style="white-space:pre-wrap"><b>總結：</b>${esc(s.s)}</p>`:''}</details>
   ${s.unsent&&!q.includes(s.id)&&!ack[s.id]?`<div class="row"><button class="btn solid" data-send="${esc(s.id)}">交給老師</button></div>`:''}${fb[s.id]?`<div class="tnote"><div class="eyebrow">老師的回饋</div><div style="white-space:pre-wrap">${esc(fb[s.id])}</div></div>`:''}</div>`).join(''):'<p class="demo">還沒有練習紀錄。每堂課最下面的「練習」寫完，可以交給老師或只儲存。</p>'}`;
  app.querySelectorAll('[data-send]').forEach(b=>b.onclick=()=>{if(!uid||!ROSTER){toast('要先登入並由老師開通，才能交給老師');return}const all=store.get('mine',[]),s=all.find(x=>x.id===b.dataset.send);if(!s)return;delete s.unsent;store.set('mine',all);const qq=store.get('queue',[]);qq.push(s);store.set('queue',qq);sendPresence();mine()});
}

/* ---------- 教室連線：學員的 presence ---------- */
function sendPresence(){
  if(!classRoom||TEACHER()||OWNER)return;
  const reg=store.get('reg',null),q=store.get('queue',[]),s=seen();
  const prog={c:Object.keys(s).length,p:unlocked().size,d:Object.values(store.get('done',{})).filter(Boolean).length};
  classRoom.presence({reg:reg?{name:String(reg.name).slice(0,20),cls:String(reg.cls||'').slice(0,24)}:null,prog,sub:q[0]||null}).catch(()=>{});
}
function onFbk(d){FBK=d||{};const q=store.get('queue',[]).filter(s=>!(FBK.acks||{})[s.id]);store.set('queue',q);sendPresence();if(location.hash==='#mine')mine()}

/* ---------- 老師：收件匣、學生 ---------- */
let INBOX={},ROSTERS={},PEERS=[];const chains={};
const chain=(k,f)=>chains[k]=(chains[k]||Promise.resolve()).then(f).catch(()=>{});
const fbkWrite=(by,patch)=>chain('fbk'+by,async()=>{const ref=db.doc('fbk/'+by),d=await ref.get(),cur=d.exists?d.data():{};await ref.set({acks:{...(cur.acks||{}),...(patch.acks||{})},fb:{...(cur.fb||{}),...(patch.fb||{})}})});
function saveSub(sub,by){
  if(!db||!by||!sub||typeof sub.id!=='string'||!/^s[a-z0-9]{4,20}$/.test(sub.id)||!Array.isArray(sub.c)||!spreadDef(sub.sp))return;
  const kind=['fairy','land','draw'].includes(sub.k)?sub.k:'draw';
  if(INBOX[sub.id]){if(!INBOX[sub.id]._acked){INBOX[sub.id]._acked=1;fbkWrite(by,{acks:{[sub.id]:1}})}return}
  const clean={id:sub.id,ts:+sub.ts||Date.now(),sp:sub.sp,q:String(sub.q||'').slice(0,LIM.q),c:sub.c.slice(0,15).map(x=>[String(x[0]).slice(0,3),x[1]?1:0]).filter(x=>C[x[0]]),n:(sub.n||[]).slice(0,15).map(x=>String(x).slice(0,LIM.note)),s:String(sub.s||'').slice(0,LIM.sum),by,done:false,k:kind,lesson:String(sub.lesson||'').slice(0,8),ref:String(sub.ref||'').slice(0,40),pd:+sub.pd||0,f:kind==='fairy'&&Array.isArray(sub.f)?sub.f.slice(0,3).map(String).filter(x=>FY&&FY.cards.some(c=>c.id===x)):[]};
  INBOX[clean.id]={...clean,_acked:1};db.doc('inbox/'+clean.id).set(clean).then(()=>fbkWrite(by,{acks:{[clean.id]:1}})).catch(()=>{});
}
function onPeers(ch){
  PEERS=ch.peers.filter(p=>!p.isMe&&p.kind==='viewer');
  PEERS.forEach(p=>{const pr=p.presence||{};if(!p.by)return;
    if(pr.sub&&ROSTERS[p.by])saveSub(pr.sub,p.by);
    const r=ROSTERS[p.by],g=pr.prog;if(r&&g&&JSON.stringify(r.prog||{})!==JSON.stringify(g))chain('ro'+p.by,()=>db.doc('roster/'+p.by).update({prog:{c:+g.c||0,p:+g.p||0,d:+g.d||0},seenAt:Date.now()}))});
  badge();if(['#inbox','#students'].includes(location.hash))route();
}
const nameOf=by=>ROSTERS[by]?.name||'（未登記）';
const badge=()=>{const b=$('#nb');if(!b)return;const n=Object.values(INBOX).filter(x=>!x.done).length;b.hidden=!n;b.textContent=n};
function inbox(){
  if(!TEACHER())return home();
  const items=Object.values(INBOX).sort((a,b)=>b.ts-a.ts),todo=items.filter(x=>!x.done),done=items.filter(x=>x.done);
  const tile=s=>`<a class="tile" href="#sub-${s.id}"><div class="eyebrow">${esc(nameOf(s.by))}・${new Date(s.ts).toLocaleString('zh-TW',{month:'numeric',day:'numeric',hour:'2-digit',minute:'2-digit'})}・${esc(subLabel(s))}</div><b>${esc(s.q||'（沒寫問題）')}</b><div class="demo">${subCards(s)}</div></a>`;
  app.innerHTML=`<h1>收件匣</h1><div class="row"><span class="live ${classRoom?'on':''}"><i></i>${classRoom?`教室連線中・${PEERS.length} 人在線`:'教室沒有連線'}</span></div>
  ${todo.length?`<div class="grid">${todo.map(tile).join('')}</div>`:'<p class="demo">目前沒有待講解的作業。</p>'}
  ${done.length?sec(`已講解（${done.length}）`,`<div class="grid">${done.map(tile).join('')}</div>`):''}
  ${sec('作業是怎麼送來的',`<p>學員按「交給老師」後，作業會留在學員的手機裡，直到你的這個頁面在線時收到。課堂上你開著這頁就會即時收到；學員在家寫的作業，下一次你們同時在線時才會送到。收到後學員那邊會顯示「老師已收到」。</p>`)}`;
}
function subView(id){
  const s=INBOX[id];if(!TEACHER())return home();if(!s){app.innerHTML='<p>找不到這份，<a href="#inbox">回收件匣</a>。</p>';return}
  const S=spreadDef(s.sp,s.c.length/3);
  const pdn=POSDEF[s.pd||0]||POSDEF[0];
  const body=s.k==='fairy'?`<div class="fslots">${(s.f||[]).map((fid,i)=>`<div class="fslot"><div class="fpos">${i+1}・${pdn[i]}</div><div class="fcard up"><img src="${fimg(fid)}" alt=""></div><small>${esc(FY.cards.find(c=>c.id===fid)?.t||'')}</small><p style="white-space:pre-wrap;text-align:left">${esc(s.n[i]||'（沒寫）')}</p></div>`).join('')}</div>`
   :s.k==='land'?(()=>{const [lk,li]=(s.ref||'').split('|'),x=(LD[lk]||[])[+li],c=s.c[0];return `<div class="panel"><div class="eyebrow">落地劇場・${c?esc(cname(c[0]))+(c[1]?' 逆位':''):''}</div>${x?`<p>${esc(plainPos(x))}</p>`:''}<div class="eyebrow">學員說</div><p style="white-space:pre-wrap">${esc(s.n[0]||'')}</p>${x?`<details><summary>你當時的解讀</summary><p class="demo">${esc(x.line)}</p></details>`:''}${x?`<a class="btn" href="#stage-${lk}-${li}">打開這則落地劇場</a>`:''}</div>`})():null;
  app.innerHTML=`<div class="eyebrow"><a href="#inbox">收件匣</a>・${esc(nameOf(s.by))}・${esc(subLabel(s))}</div><h1>${esc(s.q||'（沒寫問題）')}</h1>
  ${body!==null?body:spreadHTML(s.sp,s.c,760)}
  ${s.lesson?`<p class="demo">來自第${ZH[+s.lesson[1]-1]}階第 ${s.lesson.slice(3)} 堂的練習</p>`:''}
  <div class="reading" ${body!==null?'hidden':''}>${S.pos.map((p,i)=>{const c=s.c[i];if(!c)return'';const m=mn(c[0],c[1]);return `<div class="rd"><div class="eyebrow">${i+1}・${esc(p[1])}</div><b>${esc(cname(c[0]))}${c[1]?'（逆位）':''}</b><p style="margin:6px 0">${esc(s.n[i]||'（沒寫）')}</p><details><summary>你的說法</summary><p class="demo">${esc(m.kw)}</p>${m.facets.slice(0,2).map(f=>`<p class="demo">・${esc(f[1])}</p>`).join('')}</details></div>`}).join('')}</div>
  ${s.s?`<div class="panel"><div class="eyebrow">學員的總結</div><p style="margin:0">${esc(s.s)}</p></div>`:''}
  <h2>給學員的回饋</h2><textarea id="fbt"></textarea><div class="row"><button class="btn solid" id="fbs">送出回饋</button><button class="btn ${s.done?'done':''}" id="dn">${s.done?'已講解 ✓':'標記為已講解'}</button><span class="demo" id="fbm"></span></div>`;
  db&&db.doc('fbk/'+s.by).get().then(d=>{const t=d.exists&&d.data().fb?.[id];if(t)$('#fbt').value=t}).catch(()=>{});
  $('#fbs').onclick=()=>{if(!db)return;fbkWrite(s.by,{fb:{[id]:$('#fbt').value.slice(0,1500)}}).then(()=>$('#fbm').textContent='已送出，學員在「我的練習」看得到')};
  $('#dn').onclick=async()=>{s.done=!s.done;if(db)await db.doc('inbox/'+id).update({done:s.done}).catch(()=>{});badge();subView(id)};
}
function students(){
  if(!TEACHER())return home();
  const online=new Set(PEERS.map(p=>p.by).filter(Boolean));
  const waiting=PEERS.filter(p=>p.by&&!ROSTERS[p.by]&&p.presence?.reg);
  const rs=Object.entries(ROSTERS).sort((a,b)=>(a[1].cls||'').localeCompare(b[1].cls||'')||(a[1].name||'').localeCompare(b[1].name||''));
  const subs=by=>Object.values(INBOX).filter(x=>x.by===by).length;
  app.innerHTML=`<h1>學生</h1>
  <h2>等待開通${waiting.length?`（${waiting.length}）`:''}</h2>
  ${waiting.length?`<div class="scroll"><table class="stack"><thead><tr><th>姓名</th><th>班別</th><th>開通</th></tr></thead><tbody>${waiting.map(p=>`<tr><td>${esc(p.presence.reg.name)}</td><td>${esc(p.presence.reg.cls)}</td><td><div class="row" style="margin:0">${[1,2,3].map(n=>`<button class="btn" data-add="${esc(p.by)}" data-lv="${n}">開到第${ZH[n-1]}階</button>`).join('')}</div></td></tr>`).join('')}</tbody></table></div>`:'<p class="demo">學員登入、填好姓名後，只要你這頁開著，就會出現在這裡。</p>'}
  <h2>名冊（${rs.length}）</h2>
  ${rs.length?`<div class="scroll"><table class="stack"><thead><tr><th>姓名</th><th>班別</th><th>第一階</th><th>第二階</th><th>第三階</th><th>進度</th><th>作業</th></tr></thead><tbody>${rs.map(([by,r])=>`<tr><td>${online.has(by)?'<span class="live on"><i></i></span> ':''}<b>${esc(r.name)}</b></td><td>${esc(r.cls||'')}</td>${[1,2,3].map(n=>`<td><input type="checkbox" data-by="${esc(by)}" data-lv="${n}" ${(r.levels||[]).includes(n)?'checked':''} aria-label="${esc(r.name)} 第${ZH[n-1]}階"></td>`).join('')}<td class="demo">${r.prog?`上完 ${r.prog.d} 堂・案例 ${r.prog.c} 則・原則 ${r.prog.p} 條`:'—'}</td><td>${subs(by)}</td></tr>`).join('')}</tbody></table></div>`:'<p class="demo">還沒有學員。</p>'}
  ${sec('學員怎麼加入',`<ol class="goals"><li>在這個頁面的分享選單，用 email 邀請學員（檢視權限就夠）。</li><li>學員用邀請信打開、登入 claude.ai，在總覽填姓名與班別。</li><li>你這頁開著時，學員會出現在「等待開通」，按下要開到哪一階。</li><li>之後在名冊勾選即可加開第二、三階，學員的頁面會立刻更新。</li></ol><p class="demo">階段開放是畫面上的管制：講義內容仍在頁面的程式檔案裡，懂技術的人看得到原始資料。</p>`)}`;
  app.querySelectorAll('[data-add]').forEach(b=>b.onclick=async()=>{const by=b.dataset.add,p=PEERS.find(x=>x.by===by),reg=p?.presence?.reg||{},lv=+b.dataset.lv;
    const r={name:String(reg.name||'').slice(0,20),cls:String(reg.cls||'').slice(0,24),levels:[1,2,3].filter(n=>n<=lv),at:Date.now()};
    try{await db.doc('roster/'+by).set(r);ROSTERS[by]=r;toast(`已開通 ${r.name}`);students()}catch(e){toast('沒有存成功')}});
  app.querySelectorAll('input[data-by]').forEach(cb=>cb.onchange=async()=>{const by=cb.dataset.by,r=ROSTERS[by],lv=+cb.dataset.lv,levels=new Set(r.levels||[]);cb.checked?levels.add(lv):levels.delete(lv);
    try{await db.doc('roster/'+by).update({levels:[...levels].sort()});r.levels=[...levels].sort()}catch(e){cb.checked=!cb.checked;toast('沒有存成功')}});
}

/* ---------- 性格靈魂 ---------- */
function soulGroups(){
  const rows=[1,2,3,4,5,6,7,8,9].map(n=>[n,n+9,n+18].filter(x=>x<=22));
  return `<div class="scroll"><table><thead><tr><th>靈魂</th><th>同組</th></tr></thead><tbody>${rows.map(r=>`<tr><td><a href="#card-M0${r[0]}">${esc(cname('M0'+r[0]))}</a></td><td>${r.slice(1).map(n=>n===22?'<a href="#card-M00">22 愚人</a>':`<a href="#card-M${String(n).padStart(2,'0')}">${esc(cname('M'+String(n).padStart(2,'0')))}</a>`).join('、')||'—'}</td></tr>`).join('')}</tbody></table></div>`;
}
function soul(){
  if(!isOpen(3)){app.innerHTML=lockBox(3);return}
  const S=window.TarotSoul,mid=n=>'M'+String(n).padStart(2,'0');
  const fix=n=>n.replace(/^杖/,'權杖').replace(/^杯/,'聖杯').replace(/^劍/,'寶劍'),byName=n=>Object.keys(C).find(k=>C[k].name===fix(n));
  app.innerHTML=`<h1>性格靈魂牌</h1>
  <p>西元出生年＋月＋日，得到一個四位數，再把各位相加。10～22 是外在性格牌，再加到個位數是內在靈魂牌，同組剩下的是導師（陰影）牌；≤9 或超過 22 就是內外合一。</p>
  <label for="bd"><b>出生日期</b></label><input type="date" id="bd" value="${esc(store.get('bd','1990-05-12'))}" style="max-width:260px"><div id="out"></div>
  ${sec('九個靈魂組',soulGroups())}`;
  const calc=()=>{const v=$('#bd').value;if(!v||!S)return;store.set('bd',v);const [y,m,d]=v.split('-').map(Number);let r;try{r=S.calc(y,m,d)}catch(e){$('#out').innerHTML='<p>日期不正確</p>';return}
    const z=byName(r.zodiac.court);
    $('#out').innerHTML=`<div class="panel"><div class="eyebrow">算法</div>${r.steps.map(x=>`<div>${esc(x)}</div>`).join('')}<div class="result" style="margin-top:10px">${r.unified?`內外合一：${esc(r.soul.n+' '+r.soul.name)}`:`外在 ${esc(r.outer.n+' '+r.outer.name)}　靈魂 ${esc(r.soul.n+' '+r.soul.name)}`}</div></div>
    <div class="cards" style="grid-template-columns:repeat(auto-fill,minmax(110px,140px))">${r.unified?cardTile(mid(r.soul.n),'內外合一'):cardTile(mid(r.outer.n),'外在性格')+cardTile(mid(r.soul.n),'內在靈魂')}${r.mentors.map(x=>cardTile(mid(x.n),'導師（陰影）')).join('')}</div>
    ${sec('星座牌與四種模式',`<div class="cards" style="grid-template-columns:repeat(auto-fill,minmax(96px,120px))">${cardTile(mid(r.zodiac.major.n),r.zodiac.sign+'・大牌')}${z?cardTile(z,r.zodiac.sign+'・宮廷牌'):''}${r.modes.flatMap(md=>md.cards.map(cn=>{const k=byName(cn);return k?cardTile(k,md.label):''})).join('')}</div>`)}`};
  $('#bd').oninput=calc;calc();
}

/* ---------- 小測 ---------- */
function quiz(n){
  const Q=K.QUIZ[n];if(!Q)return home();if(!isOpen(n)){app.innerHTML=lockBox(n);return}let score=0,ans=0;
  app.innerHTML=`<div class="eyebrow">第${ZH[n-1]}階</div><h1>第${ZH[n-1]}階小測</h1><p class="lead" id="sc">共 ${Q.length} 題。</p>
  ${Q.map(([q,o,a,ex],i)=>`<div class="q" data-a="${a}"><b>${i+1}. ${esc(q)}</b><div class="opts">${o.map((x,j)=>`<button data-j="${j}">${esc(x)}</button>`).join('')}</div><div class="ex">${esc(ex)}</div></div>`).join('')}
  <div class="pager"><a class="btn" href="#l${n}-8">← 回到第 8 堂</a></div>`;
  app.querySelectorAll('.q').forEach(q=>q.querySelectorAll('button').forEach(b=>b.onclick=()=>{if(q.classList.contains('answered'))return;q.classList.add('answered');const a=+q.dataset.a,j=+b.dataset.j;
    q.querySelectorAll('button')[a].classList.add('right');if(j!==a)b.classList.add('wrong');else score++;ans++;$('#sc').textContent=`已答 ${ans} / ${Q.length}，答對 ${score} 題`}));
}

/* ---------- 資源盤點（老師） ---------- */
function inventory(){
  if(!TEACHER())return home();
  const nL=Object.values(LD).reduce((a,b)=>a+b.length,0);
  const R=[['解牌資料庫','ok','78 張 × 正逆位：畫面、核心、正位、逆位、占卜用法＋案例最常的講法'],['案例課堂','ok',`${nL} 則去識別案例做牌義落地，標註用到的解牌原則`],['解牌原則','ok',`課堂用 ${Object.keys(PRIN).length} 條；拿掉給遊戲程式用的四條`],['牌陣','ok','依你的範例圖；選擇題改為每個選項一排三張'],['性格靈魂','ok','你口述的算法'],
   ['能指 → 所指對照表','todo','每張牌頁的「整理能指 → 所指」由你整理；沒整理前學員看到的是並列的兩欄'],['落地中間那一步','todo','劇場裡「老師說明」由你寫']];
  app.innerHTML=`<h1>資源盤點</h1><div class="scroll"><table class="stack"><thead><tr><th>資源</th><th>狀態</th><th>說明</th></tr></thead><tbody>${R.map(([a,s,d])=>`<tr><td><b>${esc(a)}</b></td><td><span class="st ${s}">${{ok:'已用上',todo:'待你補'}[s]}</span></td><td>${esc(d)}</td></tr>`).join('')}</tbody></table></div>
  ${sec('舊講義資訊圖核對',`<div class="scroll"><table class="stack"><thead><tr><th>牌</th><th>判定</th><th>資訊圖寫</th><th>你的說法</th></tr></thead><tbody>${Object.entries(K.INFO).map(([id,[a,b,c]])=>`<tr><td>${C[id]?`<a href="#card-${id}">${esc(cname(id))}</a>`:'逆位頁'}</td><td><span class="st ${b==='有出入'?'bad':'part'}">${esc(b)}</span></td><td>${esc(a)}</td><td>${esc(c)}</td></tr>`).join('')}</tbody></table></div>`)}`;
}

/* ---------- 路由 ---------- */
function route(){
  const h=(location.hash||'#home').slice(1);let k=h;
  if(TRIAL()&&!TRIAL_OK.includes(h)){app.innerHTML=trialBox();document.body.dataset.lv=/^l2|lv2/.test(h)?2:/^l3|lv3/.test(h)?3:1;document.body.classList.remove('printing');window.scrollTo(0,0);return}
  let lv=0;
  if(/^l[123]-[1-8]$/.test(h)){lesson(h);k=h.slice(0,2);lv=+h[1]}
  else if(/^lv[123]$/.test(h)){levelPage(+h[2]);k='l'+h[2];lv=+h[2]}
  else if(/^print-l[123]-[1-8]$/.test(h)){printView(h.slice(6));k='l'+h[7];lv=+h[7]}
  else if(h==='journey'){journeyPage();k='l1';lv=1}
  else if(/^proto-M\d\d$/.test(h)){protoPage(h.slice(6));k='l1';lv=0}
  else if(h==='print-journey'){journeyPrint();k='l1';lv=1}
  else if(/^card-[MWCSP]\d\d(-r)?$/.test(h)){card(h.slice(5,8),h.endsWith('-r'));k='cards'}
  else if(h.startsWith('spread-')){spread(h.slice(7));k='spreads'}
  else if(/^stage-[MWCSP]\d\d[ur]-\d+$/.test(h)){const m=h.match(/^stage-(\w{4})-(\d+)$/);stage(m[1],m[2]);k='land'}
  else if(h.startsWith('quiz-')){quiz(+h.slice(5));k='l'+h.slice(5)}
  else if(h.startsWith('sub-')){subView(h.slice(4));k='inbox'}
  else if(!OPEN().length&&h!=='home'){home();k='home'}
  else ({cards,spreads,land,tools,soul,mine,inbox,students,inventory}[h]||home)();
  document.body.dataset.lv=lv||'';document.body.classList.toggle('printing',h.startsWith('print-'));
  document.querySelectorAll('#nav a').forEach(a=>a.classList.toggle('on',a.dataset.k===k));
  window.scrollTo(0,0);
}
$('#cardlist').innerHTML=K.CARDS.map(c=>`<option value="${esc(cname(c.id))}">`).join('');
$('#find').onchange=e=>{const v=e.target.value.trim(),c=K.CARDS.find(x=>cname(x.id)===v)||K.CARDS.find(x=>cname(x.id).includes(v)||x.name.includes(v));if(c){location.hash='card-'+c.id;e.target.value=''}};
$('#pv').onchange=e=>{const v=e.target.value;PREVIEW=v===''?null:v==='0'?[]:v.split('').map(Number);nav();route()};
window.addEventListener('hashchange',route);
nav();route();

(async()=>{
  if(!window.claude){ready=true;if(location.protocol==='file:'){const dv=localStorage.getItem('qy3-dev');if(dv==='owner')OWNER=true;else if(dv){ROSTER={name:'測試學員',levels:dv.split('').map(Number)};uid='dev'}}nav();route();return}
  try{user=await claude.use('user');OWNER=user?!!(await user.isOwner()):false;uid=user?await user.id():null}catch(e){}
  try{db=await claude.use('db')}catch(e){}
  try{room=await claude.use('room');if(room)classRoom=await room.join('qy-class').catch(()=>null)}catch(e){}
  ready=true;
  if(OWNER&&db){
    db.collection('roster').onSnapshot(s=>{ROSTERS={};s.docs.forEach(d=>ROSTERS[d.id]=d.data());if(['#students','#inbox'].includes(location.hash))route()},()=>{});
    db.collection('inbox').orderBy('ts','desc').limit(500).onSnapshot(s=>{s.docs.forEach(d=>INBOX[d.id]={...INBOX[d.id],...d.data()});badge();if(location.hash==='#inbox')inbox()},()=>{});
    if(classRoom)classRoom.onPeers(onPeers,()=>{});
  }else if(uid&&db){
    let first=true;
    db.doc('roster/'+uid).onSnapshot(d=>{const was=JSON.stringify(ROSTER?.levels||[]);ROSTER=d.exists?d.data():null;if(!first&&JSON.stringify(ROSTER?.levels||[])!==was)toast('老師幫你開通了新的課程');first=false;nav();route()},()=>{});
    db.doc('fbk/'+uid).onSnapshot(d=>onFbk(d.exists?d.data():{}),()=>{});
    sendPresence();
  }
  nav();route();
})();
}
