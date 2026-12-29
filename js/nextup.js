"use strict";

// score = finish (0-40) + invested (0-20) + momentum (0-25) + quality (0-15) - rewatch (10) + priority (30)
const NU_DAY=DAY,NU_SKIP=12;
var view="plan",nuKind="a",nuDone=null,nuOpen=null,nuLast="",nuPace={},nuPaceFor="",nuSyncedAt=0,nuErr="";
function nuDef(){return{ov:{},pin:{a:null,m:null},skip:{a:[],m:[]},off:[],prio:[],seen:{},day:{d:"",a:{n:0,f:0},m:{n:0,f:0}},tab:"a"}}
function nuClean(o){
  const r=nuDef();if(!o||typeof o!=="object")return r;
  const K=/^(ANIME|MANGA)\d+$/,num=v=>Number.isFinite(+v)&&v!==null&&v!==""?+v:null;
  if(o.ov&&typeof o.ov==="object")Object.keys(o.ov).forEach(k=>{const v=o.ov[k];if(K.test(k)&&v&&num(v.p)!==null)r.ov[k]={p:Math.max(0,Math.round(+v.p)),base:num(v.base)||0,t:num(v.t)||Date.now()}});
  ["a","m"].forEach(t=>{
    if(o.pin&&K.test(o.pin[t]||""))r.pin[t]=o.pin[t];
    if(o.skip&&Array.isArray(o.skip[t]))r.skip[t]=o.skip[t].filter(x=>Array.isArray(x)&&K.test(x[0])&&num(x[1])!==null).slice(-50);
    const d=o.day&&o.day[t];if(d)r.day[t]={n:Math.max(0,num(d.n)||0),f:Math.max(0,num(d.f)||0)};
  });
  if(o.day&&typeof o.day.d==="string")r.day.d=o.day.d;
  if(Array.isArray(o.off))r.off=[...new Set(o.off.filter(k=>K.test(k)))];
  if(Array.isArray(o.prio))r.prio=[...new Set(o.prio.filter(k=>K.test(k)))];
  if(o.seen&&typeof o.seen==="object")Object.keys(o.seen).forEach(k=>{if(K.test(k)&&num(o.seen[k])!==null)r.seen[k]=+o.seen[k]});
  if(o.tab==="m")r.tab="m";
  return r;
}
const NU=()=>S.nu||(S.nu=nuDef());
const nuToday=()=>{const d=new Date();return d.getFullYear()+"-"+(d.getMonth()+1)+"-"+d.getDate()};
function nuCount(t,n,f){const s=NU(),d=nuToday();if(s.day.d!==d)s.day={d,a:{n:0,f:0},m:{n:0,f:0}};s.day[t].n+=n;s.day[t].f+=f}
const nuTab=i=>kind(i)==="a"?"a":"m";
const nuPl=(n,w)=>_n(n,`{0} ${w}`,`{0} ${w}s`);

function nuShow(i){
  const k=key(i),a=kind(i)==="a",inf=alInfo.get(k),ap=liveProg(i),o=NU().ov[k];
  const byVol=!a&&!i.ch&&!!i.vol,unitW=a?(i.fmt==="MOVIE"&&(i.eps||1)===1?"film":"episode"):byVol?"volume":"chapter";
  const total=a?(i.eps||(i.fmt==="MOVIE"?1:0)):byVol?i.vol:(i.ch||0);
  const alP=ap?(byVol?ap.v||0:ap.p||0):0;
  let p=alP;if(o&&o.p>p)p=o.p;
  const m=mins(i),per=total&&m?m/total:(a?(i.dur||24):byVol?120:6);
  const since=[inf&&inf.u?(Date.now()/1000-inf.u)/86400:1e9,o&&o.t?(Date.now()-o.t)/NU_DAY:1e9];
  const col=/^#[0-9a-f]{6}$/i.test(i.color||"")?i.color:"#e6007e";
  return{i,k,a,unitW,total,p,alP,per,unk:!total,title:i.title,img:i.cover||"",big:i.cover?bigCover(i.cover):"",color:col,ink:nuInk(col),
    rewatch:!!i.rw||(!!inf&&inf.st==="REPEATING"),idle:Math.max(0,Math.min(...since)),avg:i.score||0,fin:!!total&&p>=total,prio:NU().prio.includes(k),sd:i.sd||99999999};
}
function nuInk(c){const l=[1,3,5].map(j=>{let v=parseInt(c.slice(j,j+2),16)/255;return v<=.04045?v/12.92:((v+.055)/1.055)**2.4}),y=.2126*l[0]+.7152*l[1]+.0722*l[2];return 1.05/(y+.05)>=(y+.05)/.05?"#ffffff":"#000000"}
const nuLeft=s=>Math.max(0,s.total-s.p);
const nuUnit=s=>s.unitW==="film"?"episode":s.unitW;
function nuParts(s){
  const hrs=nuLeft(s)*s.per/60,share=s.total?s.p/s.total:0;
  return{finish:s.unk?10:40*Math.pow(.5,hrs/3),invested:s.unk?(s.p?10:0):20*Math.min(1,share),momentum:25*Math.pow(.5,s.idle/5),
    quality:s.avg?15*Math.min(1,Math.max(0,(s.avg-60)/30)):5,rewatch:s.rewatch?-10:0,priority:s.prio||s.lift?30:0};
}
const nuScore=s=>Object.values(nuParts(s)).reduce((a,b)=>a+b,0);
function nuPoints(s){
  const p=nuParts(s),r=Math.round,a=s.a;
  const bits=[[p.finish,_`close to the end`],[p.invested,a?_`already watched`:_`already read`],[p.momentum,a?_`watched recently`:_`read recently`],[p.quality,_`AniList score`],[p.rewatch,a?_`rewatch`:_`reread`],[p.priority,s.prio?_`priority`:_`a later part is a priority`]]
    .filter(b=>r(b[0])!==0).map(b=>`${b[1]} ${b[0]>0?"+":""}${r(b[0])}`);
  return _`${r(nuScore(s))} points: ${bits.join(_(", "))}`;
}
const prioText=k=>NU().prio.includes(k)?_`Remove priority`:_`Make it a priority`;
function togglePrio(k){
  const i=items()[inList(k)];if(!i)return;
  const st=NU(),snap=JSON.stringify(st),t=nuTab(i),on=!st.prio.includes(k),was=nuKind;let first=null;
  st.prio=st.prio.filter(x=>x!==k);
  if(on){
    st.prio.push(k);st.off=st.off.filter(x=>x!==k);
    nuKind=t;const q=nuQueue();nuKind=was;const up=[k];for(let p=q.par[k];p;p=q.par[p]){up.push(p);first=p}
    st.skip[t]=st.skip[t].filter(x=>!up.includes(x[0]));
  }
  save();nextIdx=0;afterChange();
  const f=first&&nuByKey(first);
  toast(!on?_`${i.title} isn't a priority anymore.`:f?_`${i.title} is a priority. ${f.title} comes before it, so that moved up too.`:_`${i.title} is a priority now.`,{action:_`Undo`,fn:()=>{S.nu=nuClean(JSON.parse(snap));save();afterChange()}});
}
const nuSkipped=()=>NU().skip[nuKind].filter(x=>Date.now()-x[1]<NU_SKIP*36e5).map(x=>x[0]);
function nuQueue(){
  const st=NU(),mine=items().filter(i=>nuTab(i)===nuKind);
  const done=mine.filter(i=>stateOf(i)!=="open"),open=mine.filter(i=>stateOf(i)==="open").map(nuShow);
  const out=open.filter(s=>st.off.includes(s.k)),act=open.filter(s=>!st.off.includes(s.k)),fin=act.filter(s=>s.fin);
  const pool=act.filter(s=>!s.fin);
  const g=seriesGroups(pool.map(s=>s.i)),grp=new Map(),par={};
  pool.forEach((s,j)=>{if(!grp.has(g[j]))grp.set(g[j],[]);grp.get(g[j]).push(s)});
  grp.forEach(arr=>{arr.slice().sort((a,b)=>a.sd-b.sd||a.i.id-b.i.id).forEach((s,j,l)=>{if(j&&s.p===0)par[s.k]=l[j-1].k})});
  const pin=st.pin[nuKind];delete par[pin];
  const by=new Map(pool.map(s=>[s.k,s]));
  pool.filter(s=>s.prio).forEach(s=>{for(let k=par[s.k];k;k=par[k])by.get(k).lift=true});
  pool.sort((a,b)=>nuScore(b)-nuScore(a)||a.i.id-b.i.id);
  const sk=nuSkipped(),rank=s=>s.k===pin?-1:sk.indexOf(s.k)+1;
  const heads=pool.filter(s=>!par[s.k]).sort((a,b)=>rank(a)-rank(b)),go=[],seen=new Set();
  const put=s=>{if(seen.has(s.k))return;seen.add(s.k);go.push(s);pool.filter(x=>par[x.k]===s.k).sort((a,b)=>a.sd-b.sd).forEach(put)};
  heads.forEach(put);pool.forEach(put);
  return{go,fin,out,done,par,heads,all:mine.length};
}
const nuByKey=k=>{const i=items().find(x=>key(x)===k);return i?nuShow(i):null};

function nuReconcile(){
  const st=NU(),keys=new Set(items().map(key));let ch=false;
  Object.keys(st.ov).forEach(k=>{const i=items().find(x=>key(x)===k);if(!i){delete st.ov[k];ch=true;return}
    const s=nuShow(i),o=st.ov[k];if(alSig&&(s.alP>=o.p||s.alP<o.base)){delete st.ov[k];ch=true}});
  const n0=st.off.length;st.off=st.off.filter(k=>keys.has(k));if(st.off.length!==n0)ch=true;
  const p0=st.prio.length;st.prio=st.prio.filter(k=>{const i=items().find(x=>key(x)===k);return i&&!(alSig&&stateOf(i)!=="open")});if(st.prio.length!==p0)ch=true;
  ["a","m"].forEach(t=>{if(st.pin[t]&&!keys.has(st.pin[t])){st.pin[t]=null;ch=true}
    const s0=st.skip[t].length;st.skip[t]=st.skip[t].filter(x=>keys.has(x[0])&&Date.now()-x[1]<NU_SKIP*36e5);if(st.skip[t].length!==s0)ch=true});
  if(alSig){
    const today=new Date().toDateString(),seen={};
    items().forEach(i=>{const s=nuShow(i),was=st.seen[s.k],inf=alInfo.get(s.k);
      if(was!==undefined&&s.p>was&&inf&&inf.u&&new Date(inf.u*1000).toDateString()===today){const d=s.p-was;nuCount(nuTab(i),d>30?1:d,s.fin?1:0);ch=true}
      seen[s.k]=s.p});
    if(JSON.stringify(seen)!==JSON.stringify(st.seen)){st.seen=seen;ch=true}
  }
  if(ch)save();
}

async function nuLoadPace(){
  const u=S.user;if(!u||nuPaceFor===u)return;nuPaceFor=u;
  try{
    const d=await memo(`pace:${u}`,async()=>{const x=await gql(`query($u:String){User(name:$u){id}}`,{u},{ttl:7*DAY});return gql(`query($id:Int){Page(perPage:50){activities(userId:$id,type:MEDIA_LIST,sort:ID_DESC){...on ListActivity{createdAt progress media{type}}}}}`,{id:x.User.id},{ttl:HOUR,pri:6})},HOUR);
    const acts=((d.Page&&d.Page.activities)||[]).filter(a=>a&&a.createdAt&&a.progress&&a.media);if(!acts.length)return;
    const span=Math.min(60,Math.max(7,(Date.now()/1000-acts[acts.length-1].createdAt)/86400)),r={};
    [["a","ANIME"],["m","MANGA"]].forEach(([k,t])=>{const a=acts.filter(x=>x.media.type===t);if(a.length<4)return;let n=0;
      a.forEach(x=>{const m=String(x.progress).match(/(\d+)\s*-\s*(\d+)/);n+=m?Math.max(1,+m[2]-+m[1]+1):1});
      r[k]=Math.min(k==="m"?40:8,Math.max(.4,n/span))});
    nuPace=r;if(view==="next")renderNU();
  }catch(e){nuPaceFor=""}
}
const nuPaceOf=t=>nuPace[t]||(t==="m"?3:1.5);

const nuPic=(u,i)=>`<img${is18(i)?' class="ad"':""} src="${esc(u||"data:image/gif;base64,R0lGODlhAQABAAAAACH5BAEKAAEALAAAAAABAAEAAAICTAEAOw==")}" alt="" loading="lazy" decoding="async">`;
const nuBtn=(a,k,t,c="")=>`<button type="button" class="${c==="lk"?"lk":"btn "+c}" data-nu="${a}" data-k="${esc(k)}">${esc(t)}</button>`;
const nuDate=d=>d-Date.now()>300*DAY?dMonth(d):dShort(d);
const nuNext=(s,p=s.p+1)=>({film:_`The film`,episode:_`Episode ${p}`,chapter:_`Chapter ${p}`,volume:_`Volume ${p}`})[s.unitW];
function nuWhy(s){
  const r=nuLeft(s),u=nuUnit(s);
  if(s.unk)return s.p?(s.idle<14?_`You're in the middle of it.`:_`It's been ${num(Math.round(s.idle))} days. A good time to get back into it.`):_`A fresh start.`;
  if(r===1)return s.total===1?_`One sitting and it's finished.`:_`This is the last one.`;
  if(r<=3)return _`Only ${nuPl(r,u)} from the end.`;
  if(s.p===0)return s.rewatch?_`Again from the start.`:_`A fresh start.`;
  return _`You're ${Math.round(s.p/s.total*100)}% of the way through.`;
}
function nuReel(s){
  if(s.unk)return "";
  const n=s.total,r=nuLeft(s);let h;
  if(n===1)h="";
  else if(n<=80){h=`<div class="ticks" aria-hidden="true">`;for(let j=1;j<=n;j++)h+=`<i class="${j<=s.p?"d":j===s.p+1?"c":""}"></i>`;h+="</div>"}
  else h=`<div class="solid" aria-hidden="true"><i style="width:${s.p/n*100}%"></i></div>`;
  return `<div class="nureel">${h}<p>${s.a?_`${num(s.p)} watched, ${num(r)} to go, about ${hm(r*s.per)}`:_`${num(s.p)} read, ${num(r)} to go, about ${hm(r*s.per)}`}</p></div>`;
}
const nuBox=s=>`<div class="nubox" aria-hidden="true"><div class="body"><div class="side"><span>${esc(s.title)}</span></div>${s.big?`<img${is18(s.i)?' class="ad"':""} src="${esc(s.big)}" data-small="${esc(s.img)}" alt="">`:`<div class="noart"></div>`}</div></div>`;
const nuPanelOf=(s,name,ep,why,acts,reel="")=>`<section class="nuhero" style="--show:${s.color};--on:${s.ink}"><div class="in">${nuBox(s)}<div><h2 class="name">${esc(name)}</h2><p class="ep">${esc(ep)}</p><p class="why">${esc(why)}</p><div class="nuacts">${acts}</div></div></div>${reel}</section>`;
function nuHeroHTML(s,q){
  const pinned=NU().pin[nuKind]===s.k,mark={film:_`I watched it`,episode:_`I watched episode ${s.p+1}`,chapter:_`I read chapter ${s.p+1}`,volume:_`I read volume ${s.p+1}`}[s.unitW];
  return nuPanelOf(s,s.title,nuNext(s),(pinned?_`You put this one first.`+" ":"")+nuWhy(s)+" "+_`${Math.round(nuScore(s))} points.`,
    nuBtn("done",s.k,mark,"main")+(q.heads.length>1?nuBtn("skip",s.k,s.a?_`Watch something else`:_`Read something else`):"")+(pinned?"":nuBtn("pin",s.k,_`Keep this first`))+nuBtn("prio",s.k,prioText(s.k)),nuReel(s));
}
function nuSpine(s,tag,cls=""){
  const r=s.unk?0:nuLeft(s),w=s.unk?52:Math.round(Math.min(116,Math.max(52,46+r*1.1))),lines=Math.floor((w-12)/16)*16;
  return `<li class="${cls}" style="width:${w}px"><button type="button" class="spine" style="--c:${s.color};--t:${s.ink}" data-nu="open" data-k="${esc(s.k)}" title="${esc(s.title)}" aria-expanded="${nuOpen===s.k}" aria-label="${esc([s.title,...(s.prio?[_`priority`]:[]),s.unk?nuNext(s):_`${nuPl(r,nuUnit(s))} left`,tag].join(_(", ")))}">${nuPic(s.img,s.i)}<span style="max-width:${s.unk?32:lines}px">${esc(s.title)}</span>${s.prio?ic("flag"):""}${s.unk||s.fin?"":`<em>${r>999?"999+":r}</em>`}</button><div class="tag" aria-hidden="true">${esc(tag)}</div></li>`;
}
function nuShelf(title,sub,list,q,info){
  if(!list.length)return"";const o=list.find(x=>x.s.k===nuOpen);
  return `<section class="nusec"><h2>${esc(title)}</h2>${sub?`<p class="sub">${esc(sub)}</p>`:""}<ul class="nushelf">${list.map(x=>nuSpine(x.s,x.tag,x.cls)).join("")}</ul>${o?nuPanel(o.s,info(o),q):""}</section>`;
}
function nuPanel(s,lines,q){
  const b=[],k=s.k,st=NU(),off=st.off.includes(k),isUp=q.go[0]===s&&!nuDone;
  if(!s.doneFor&&!s.fin&&!off&&!isUp)b.push(nuBtn("pin",k,s.a?_`Watch this first`:_`Read this first`,"sm primary"));
  if(isUp&&st.pin[nuKind]===k)b.push(nuBtn("unpin",k,_`Stop keeping it first`,"sm"));
  if(!s.doneFor&&!s.fin)b.push(nuBtn("prio",k,prioText(k),"sm"));
  if(!s.doneFor){if(off)b.push(nuBtn("putback",k,_`Put back on the shelf`,"sm"));else if(!s.fin)b.push(nuBtn("leave",k,_`Leave it out`,"sm"))}
  if(st.ov[k])b.push(nuBtn("reset",k,_`Clear what I marked here`,"lk"));
  b.push(`<button type="button" class="lk" data-open="${esc(k)}">${_`Details`}</button>`);
  return `<div class="pick" id="nupick">${nuPic(s.img,s.i)}<div><h3>${esc(s.title)}</h3>${lines.filter(Boolean).map(l=>`<p>${esc(l)}</p>`).join("")}</div><div class="do">${b.join("")}</div></div>`;
}
const nuProgress=s=>s.p===0?_`Not started.`+(s.total?" "+nuPl(s.total,nuUnit(s))+".":""):s.total?_`${nuNext(s,s.p)} of ${s.total}.`:nuNext(s,s.p)+".";
function nuLive(){
  const el=$("#nulive");if(!el)return;
  if(!S.user){el.innerHTML=`<span>${_`Not connected to AniList, so only what you mark here counts.`}</span> <button type="button" class="lk" data-act="user">${_`Connect AniList`}</button>`;return}
  const at=nuSyncedAt||alAt,s=Math.round((Date.now()-at)/1000),ago=!at?_`syncing…`:s<90?_`synced just now`:s<5400?_n(Math.round(s/60),"synced {0} minute ago","synced {0} minutes ago"):_`synced ${dStamp(at)}`;
  el.innerHTML=`<span>${esc(S.user)}, ${ago}</span> <button type="button" class="lk" data-nu="sync">${_`Sync now`}</button>`;
}
function renderNU(){
  const root=$("#nu");if(!root||view!=="next")return;
  nuReconcile();
  const ae=document.activeElement,fa=ae&&ae.dataset&&ae.dataset.nu?`[data-nu="${ae.dataset.nu}"]`+(ae.dataset.k?`[data-k="${CSS.escape(ae.dataset.k)}"]`:""):"";
  const L=cur(),n=items().length,cnt=t=>{const s=NU();return items().filter(i=>nuTab(i)===t&&stateOf(i)==="open"&&!s.off.includes(key(i))&&!nuShow(i).fin).length};
  const h=`<div class="nubar"><div class="tabs" role="group" aria-label="${_`Type`}">${[["a",_`Anime`],["m",_`Manga and novels`]].map(([t,l])=>`<button type="button" class="tab" data-nu="tab" data-k="${t}" aria-pressed="${t===nuKind}">${l} <i>${cnt(t)}</i></button>`).join("")}</div><div class="nulive" id="nulive"></div></div>`;
  if(!n){root.innerHTML=h+`<div class="nuempty"><h2>${_`Your list is empty`}</h2><p>${_`Next up picks what to watch or read from your resolution. Add a few titles first.`}</p><button type="button" class="btn primary" data-view="plan">${_`Pick titles`}</button></div>`;nuLive();return}
  const q=nuQueue(),{go}=q,top=go[0],M=nuKind==="m";
  if(nuOpen&&!items().some(i=>key(i)===nuOpen))nuOpen=null;
  let hero;
  if(nuDone)hero=nuPanelOf(nuDone,nuDone.title,_`Finished`,(top?_`Next is ${top.title}.`:_`That was the last one on this shelf.`)+(S.user?" "+_`Mark it completed on AniList so it counts for your resolution.`:""),nuBtn("next","",top?_`On to ${top.title}`:_`Back to the shelf`,"main"));
  else if(top)hero=nuHeroHTML(top,q);
  else{
    const why=!q.all?(M?_`There's no manga or light novel on your resolution yet.`:_`There's no anime on your resolution yet.`):q.out.length?_`You left out everything that's left. Put one back from the shelf below.`:q.fin.length?_`You finished the rest here. Mark them on AniList so they count.`:_`Everything here is done.`;
    hero=`<section class="nuhero none"><div><p class="ep words">${M?_`Nothing to read right now`:_`Nothing to watch right now`}</p><p class="why">${why}</p></div></section>`;
  }
  const st=NU(),d=st.day.d===nuToday()?st.day[nuKind]:{n:0,f:0},pc=nuPaceOf(nuKind);
  let cum=0;const t0=Date.now();
  const main=go.map((s,j)=>{
    let eta=null;if(!s.unk){cum+=nuLeft(s);eta=new Date(t0+cum/pc*NU_DAY)}
    return{s,eta,tag:eta?nuDate(eta):nuNext(s),cls:(j===0&&!nuDone?"first ":"")+(q.par[s.k]&&j>0?"joined ":"")+(go.some(x=>q.par[x.k]===s.k)?"lead":"")};
  });
  const late=main.filter(x=>x.eta&&x.eta>deadline().end).length;
  const sub=[d.n?(M?_`Read today: ${num(d.n)}.`:_`Watched today: ${num(d.n)}.`):"",main.some(x=>x.eta)?(M?_`Wider spines have more left. The dates are when you'd finish each one, at about ${pc.toFixed(1)} chapters a day.`:_`Wider spines have more left. The dates are when you'd finish each one, at about ${pc.toFixed(1)} episodes a day.`):"",late?_n(late,"{0} would finish after {1}.","{0} would finish after {1}.",S.year):""].filter(Boolean).join(" ");
  root.innerHTML=h+hero
    +nuShelf(M?_`Your shelf, in reading order`:_`Your shelf, in watching order`,sub,main,q,x=>{const p=q.par[x.s.k]&&nuByKey(q.par[x.s.k]);return[nuProgress(x.s)+(x.eta?" "+_`You'd finish it around ${dFull(x.eta)}.`:"")+(p?" "+_`Comes after ${p.title}.`:""),nuPoints(x.s)]})
    +nuShelf(_`Left out`,_`They stay on your resolution, just not on this shelf.`,q.out.map(s=>({s,tag:`${s.p}/${s.total||"?"}`})),q,x=>[nuProgress(x.s)])
    +nuShelf(_`Finished here`,_`AniList doesn't say these are completed yet. Mark them there and they count for your resolution.`,q.fin.map(s=>({s,tag:_`Done`})),q,x=>[nuProgress(x.s)])
    +nuShelf(_`Done for your resolution`,"",q.done.map(i=>{const s=nuShow(i);s.doneFor=1;return{s,tag:{dropped:_`Dropped`,hidden:_`Hidden`}[stateOf(i)]||_`Done`}}),q,x=>[{dropped:_`You dropped this on AniList, and it counts as tried.`,hidden:_`You dropped this on AniList, and it's hidden from your resolution.`}[stateOf(x.s.i)]||_`AniList says you finished it.`])
    +`<details class="nuhow"><summary>${_`How this picks`}</summary><p>${_`Every title you haven't finished gets points, and the most points goes first: up to 40 for how close it is to the end, 20 for how far in you are, 25 for how recently you watched or read it, and 15 for its AniList score. Rewatches lose 10, and anything you make a priority gets 30 more. Series stay together in release order.`}</p><p>${_`“Something else” moves a title to the back for 12 hours. Progress comes from AniList every minute while this page is open. What you mark here stays in this browser until AniList catches up.`}</p></details>`;
  nuLive();
  const box=root.querySelector(".nubox");if(box&&top&&!nuDone&&nuLast!==top.k)box.classList.add("drop");
  nuLast=nuDone?"":top?top.k:"";
  if(fa&&!document.contains(ae)){const f=root.querySelector(fa);if(f)f.focus({preventScroll:true})}
}

function setView(v,quiet){
  if(v!=="next")v="plan";view=v;
  $$(".nav [data-view]").forEach(b=>b.setAttribute("aria-current",b.dataset.view===v?"page":"false"));
  $("#plan").hidden=v!=="plan";$("#nu").hidden=v!=="next";document.documentElement.classList.toggle("nuview",v==="next");
  if(v==="next"){nuKind=NU().tab;nuDone=null;nuOpen=null;nuLast="";renderNU();if(Date.now()-alAt>MIN)nuRefresh();nuLoadPace()}
  try{history.replaceState(null,"",v==="next"?"#next":location.pathname+location.search)}catch(e){}
  if(!quiet)scrollTo({top:0});
}
async function nuRefresh(manual){
  if(!S.user)return;
  ["ANIME","MANGA"].forEach(t=>ucache.delete(`st:${S.user}:${t}`));
  const before=alSig;await syncAniList(true);if(!alErr)nuSyncedAt=Date.now();
  if(view==="next"){renderNU();if(manual)toast(alErr?_`Couldn't reach AniList. It'll try again soon.`:alSig!==before?_`Pulled your latest progress from AniList.`:_`Up to date with AniList.`)}
}
setInterval(()=>{if(view==="next"&&!document.hidden&&net.state==="ok"&&!alErr)nuRefresh()},MIN);
setInterval(()=>{if(view==="next")nuLive()},15000);
document.addEventListener("click",e=>{
  const v=e.target.closest("[data-view]");if(v){e.preventDefault();return setView(v.dataset.view)}
  const b=e.target.closest("[data-nu]");if(!b||view!=="next")return;
  const a=b.dataset.nu,k=b.dataset.k,st=NU();
  if(a==="sync")return void nuRefresh(true);
  if(e.detail>1&&(a==="done"||a==="next"))return;
  const snap=JSON.stringify(st),undo={action:_`Undo`,fn:()=>{S.nu=nuClean(JSON.parse(snap));nuDone=null;save();renderNU()}};
  const s=k?nuByKey(k):null,t=nuKind;
  switch(a){
    case"tab":nuKind=k==="m"?"m":"a";st.tab=nuKind;nuDone=null;nuOpen=null;save();break;
    case"next":nuDone=null;scrollTo({top:0});break;
    case"open":nuOpen=nuOpen===k?null:k;break;
    case"pin":if(!s)return;nuDone=null;nuOpen=null;st.pin[t]=k;st.skip[t]=st.skip[t].filter(x=>x[0]!==k);st.off=st.off.filter(x=>x!==k);save();toast(_`${s.title} stays first until you pick something else.`);scrollTo({top:0});break;
    case"prio":return togglePrio(k);
    case"unpin":if(st.pin[t]===k)st.pin[t]=null;save();break;
    case"skip":if(st.pin[t]===k)st.pin[t]=null;st.skip[t]=st.skip[t].filter(x=>x[0]!==k&&Date.now()-x[1]<NU_SKIP*HOUR).concat([[k,Date.now()]]);save();break;
    case"leave":if(!s)return;if(!st.off.includes(k))st.off.push(k);if(st.pin[t]===k)st.pin[t]=null;save();toast(_`Left out ${s.title}.`,undo);break;
    case"putback":st.off=st.off.filter(x=>x!==k);save();break;
    case"reset":if(!s)return;delete st.ov[k];save();toast(_`Cleared what you marked for ${s.title}.`,undo);break;
    case"done":{
      if(!s||s.fin)return;const p=s.p+1,fin=!!s.total&&p>=s.total,q=nuQueue(),nx=fin&&q.go.find(x=>q.par[x.k]===k);
      st.ov[k]={p,base:s.alP,t:Date.now()};st.seen[k]=p;nuCount(t,1,fin?1:0);
      if(fin){if(st.pin[t]===k)st.pin[t]=null;if(nx)st.pin[t]=nx.k;nuDone=nuShow(s.i)}
      save();toast(fin?_`${s.title} is finished.`:_`${nuNext(s)} marked.`,undo);break}
    default:return;
  }
  renderNU();
  if(a==="open"&&nuOpen){const p=$("#nupick"),x=$("#nu .spine[aria-expanded=true]");
    if(p&&x){p.scrollIntoView({block:"nearest"});const dd=x.getBoundingClientRect().bottom+34-p.getBoundingClientRect().top;if(dd>0)scrollBy(0,dd)}}
});
