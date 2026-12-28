"use strict";

const GOAL=7,KEY="hyuzi-resolution-v2",OLD="hyuzi-resolution-v1";
// don't rename, old saves use these
const INKS=[["Red","#d8321f"],["Magenta","#e6007e"],["Cyan","#0093d3"],["Violet","#6b3df0"],["Green","#00a860"],["Orange","#f26b00"]];
const MODES={
  ANIME:{t:"ANIME",f:undefined,noun:"anime"},
  MANGA:{t:"MANGA",f:["MANGA","ONE_SHOT"],noun:"manga"},
  NOVEL:{t:"MANGA",f:["NOVEL"],noun:"light novels"}
};
const key=i=>i.type+i.id;
const kind=i=>i.type==="ANIME"?"a":i.fmt==="NOVEL"?"n":"m";
const modeOf=i=>i.type==="ANIME"?"ANIME":i.fmt==="NOVEL"?"NOVEL":"MANGA";
const defYear=()=>{const d=new Date();return d.getFullYear()+(d.getMonth()>=8?1:0)};

const cleanItem=i=>{
  if(!i||typeof i!=="object")return null;
  const id=parseInt(i.id,10);if(!(id>0)||(i.type!=="ANIME"&&i.type!=="MANGA"))return null;
  const o={id,type:i.type,title:String(i.title||"Untitled").slice(0,200),
    cover:typeof i.cover==="string"&&/^https:\/\//.test(i.cover)?i.cover:"",
    color:/^#[0-9a-f]{6}$/i.test(i.color||"")?i.color:"",score:Math.max(0,Math.min(100,+i.score||0)),
    url:typeof i.url==="string"&&/^https:\/\/anilist\.co\//.test(i.url)?i.url:`https://anilist.co/${i.type.toLowerCase()}/${id}`,
    fmt:String(i.fmt||""),eps:+i.eps||0,dur:+i.dur||0,ch:+i.ch||0,vol:+i.vol||0,
    genres:Array.isArray(i.genres)?i.genres.filter(g=>typeof g==="string").slice(0,12):[]};
  if(i.cty!==undefined)o.cty=String(i.cty||"");
  if(+i.ov>0)o.ov=Math.round(+i.ov);
  if(Array.isArray(i.nb))o.nb=i.nb.filter(x=>typeof x==="string"&&/^(ANIME|MANGA)\d+$/.test(x)).slice(0,24);
  if(+i.sd>0)o.sd=Math.round(+i.sd);
  if(i.pop!==undefined&&+i.pop>=0)o.pop=Math.round(+i.pop);
  if(+i.ad>0)o.ad=+i.ad;
  if(i.isAdult)o.isAdult=true;
  if(i.rw){o.rw=1;o.at=+i.at>0?+i.at:Date.now();if(+i.rp0>=0&&i.rp0!==null)o.rp0=Math.round(+i.rp0);if(i.rs)o.rs=1}
  ["te","tr","tn"].forEach(k=>{if(typeof i[k]==="string")o[k]=i[k].slice(0,200)});
  return o;
};
const dedupe=a=>{const s=new Set();return a.filter(i=>{const k=key(i);if(s.has(k))return false;s.add(k);return true})};
const taken=(lists,n,ex)=>lists.some(l=>l.id!==ex&&l.name.toLowerCase()===n.toLowerCase());
const uniqIn=(lists,b)=>{b=b.trim().slice(0,34)||"Untitled";let n=b,k=2;while(taken(lists,n))n=`${b} ${k++}`;return n};
const newList=(name,items=[])=>({id:uid(),name,items,sealed:0,created:Date.now(),updated:Date.now()});
const ORDERS={custom:"Your own order",added:"Order you added them",type:"Anime, manga, then novels",popular:"Most popular first"};
const TITLES={en:"English",romaji:"Romaji",native:"Original"};
const jaUser=(navigator.language||"").toLowerCase().startsWith("ja");
const DEF=()=>({v:2,inks2:1,lang:jaUser?"ja":"en",tl:jaUser?"native":"en",imgTheme:"light",name:"",year:defYear(),ink:0,custom:"#e6007e",theme:"system",user:"",avatar:"",hpd:2,spd:"avg",pgs:16,wpm:250,mode:"ANIME",gx:"Romance",imgMode:"one",alClient:"",token:"",tokenExp:0,alId:0,syncMode:"off",autoSync:false,dropMode:"dropped",adult:false,blur:true,blurImg:true,order:"custom",nu:null,listName:"",tag:"",lastSync:0,saved:0,lists:[],cur:null});

function normalize(r){
  const S=DEF();if(!r||typeof r!=="object")r={};
  if(typeof r.name==="string"&&r.name.trim())S.name=r.name.trim().slice(0,24);
  if(LANGS[r.lang])S.lang=r.lang;
  if(TITLES[r.tl])S.tl=r.tl;
  if(typeof r.imgTheme==="string"&&/^[a-z]{2,20}$/.test(r.imgTheme))S.imgTheme=r.imgTheme;else if(r.v===2&&r.saved)S.imgTheme="manga";
  const y=parseInt(r.year,10);if(y>=2000&&y<=2100)S.year=y;
  if(Number.isInteger(r.ink)&&r.ink>=-1&&r.ink<INKS.length)S.ink=r.ink;
  if(!r.inks2&&Number.isInteger(r.ink)&&r.ink>=0)S.ink=Math.min(INKS.length-1,S.ink+1);
  if(/^#[0-9a-f]{6}$/i.test(r.custom||""))S.custom=r.custom;
  if(["system","light","dark"].includes(r.theme))S.theme=r.theme;
  if(typeof r.user==="string"&&/^[A-Za-z0-9_]{2,30}$/.test(r.user)){S.user=r.user;if(typeof r.avatar==="string"&&/^https:\/\//.test(r.avatar))S.avatar=r.avatar.slice(0,400)}
  const h=+r.hpd;if(h>=.25&&h<=24)S.hpd=h;
  if(["slow","avg","fast","custom"].includes(r.spd))S.spd=r.spd;
  const pg=+r.pgs;if(pg>=3&&pg<=120)S.pgs=pg;
  const w=+r.wpm;if(w>=60&&w<=1200)S.wpm=w;
  if(MODES[r.mode])S.mode=r.mode;
  if(typeof r.gx==="string"&&r.gx.length<30)S.gx=r.gx;
  if(r.imgMode==="parts"||r.imgMode==="pages")S.imgMode="parts";else if(r.imgMode==="one")S.imgMode="one";
  S.saved=+r.saved||0;
  if(/^\d{1,9}$/.test(String(r.alClient||"")))S.alClient=String(r.alClient);
  if(typeof r.token==="string"&&r.token.length>20&&r.token.length<50000){const ex=+r.tokenExp||jwtExp(r.token);if(ex>Date.now()){S.token=r.token;S.tokenExp=ex;S.alId=+r.alId||0}}
  if(["off","list","tag"].includes(r.syncMode))S.syncMode=r.syncMode;
  S.autoSync=!!r.autoSync;
  if(["dropped","completed","hidden","open"].includes(r.dropMode))S.dropMode=r.dropMode;
  S.adult=r.adult===true;S.blur=r.blur!==false;S.blurImg=r.blurImg!==false;
  if(ORDERS[r.order])S.order=r.order;
  S.nu=nuClean(r.nu);
  if(typeof r.listName==="string"&&r.listName.trim().length<=40)S.listName=r.listName.trim();
  if(typeof r.tag==="string"&&/^#[A-Za-z0-9_-]{1,40}$/.test(r.tag))S.tag=r.tag;
  S.lastSync=+r.lastSync||0;
  const ids=new Set();
  S.lists=(Array.isArray(r.lists)?r.lists:[]).filter(l=>l&&typeof l==="object").map(l=>{
    let id=typeof l.id==="string"&&l.id?l.id.slice(0,40):uid();while(ids.has(id))id=uid();ids.add(id);
    const created=+l.created||Date.now(),its=dedupe((Array.isArray(l.items)?l.items:[]).map(cleanItem).filter(Boolean));
    its.forEach((it,j)=>{if(!it.ad)it.ad=created+j});
    return{id,name:String(l.name||"Untitled").trim().slice(0,40)||"Untitled",items:its,sealed:+l.sealed>0?+l.sealed:0,created,updated:+l.updated||Date.now()};
  });
  if(!S.lists.length)S.lists.push(newList(S.lang==="ja"?"今年の抱負":"My resolution"));
  S.cur=S.lists.some(l=>l.id===r.cur)?r.cur:S.lists.slice().sort((a,b)=>b.updated-a.updated)[0].id;
  return S;
}
function jwtExp(t){try{const p=JSON.parse(atob(t.split(".")[1].replace(/-/g,"+").replace(/_/g,"/")));return +p.exp>0?p.exp*1000:0}catch(e){return 0}}
// v1 saves
function migrate(o){
  const r={name:o.name,year:o.year,ink:Number.isInteger(o.p)&&o.p<0?-1:0,custom:o.c,user:o.user,hpd:o.hpd,spd:o.spd,pgs:o.pgs,wpm:o.wpm,mode:o.type==="MANGA"?"MANGA":"ANIME"};
  const lists=(Array.isArray(o.lists)?o.lists:[]).filter(l=>l&&typeof l==="object").map(l=>({id:String(l.id||uid()),name:String(l.name||"Untitled"),items:Array.isArray(l.items)?l.items:[],sealed:l.final?(+l.t||Date.now()):0,created:+l.t||Date.now(),updated:+l.t||Date.now()}));
  const items=Array.isArray(o.items)?o.items:[];
  const c=lists.find(l=>l.id===o.curId);
  if(c){if(!c.sealed&&items.length)c.items=items;c.updated=Date.now();r.cur=c.id}
  else if(items.length){const n=newList(uniqIn(lists,"My resolution"),items);lists.push(n);r.cur=n.id}
  r.lists=lists;return r;
}
function load(){
  try{const r=JSON.parse(localStorage.getItem(KEY)||"null");if(r&&r.v===2)return normalize(r)}catch(e){}
  try{const o=JSON.parse(localStorage.getItem(OLD)||"null");if(o&&typeof o==="object")return normalize(migrate(o))}catch(e){}
  return normalize(null);
}
S=load();let saveWarned=false;
// localStorage + IndexedDB, newest wins
let lsOK=true,idbOK=true;
const idb=(()=>{let p=null;const open=()=>p||(p=new Promise((res,rej)=>{try{const r=indexedDB.open("hyuzi-resolution",1);r.onupgradeneeded=()=>r.result.createObjectStore("kv");r.onsuccess=()=>res(r.result);r.onerror=()=>rej(r.error);r.onblocked=()=>rej(new Error("blocked"))}catch(e){rej(e)}}));
  const tx=(mode,fn)=>open().then(db=>new Promise((res,rej)=>{const t=db.transaction("kv",mode),st=t.objectStore("kv"),q=fn(st);t.oncomplete=()=>res(q&&q.result);t.onerror=()=>rej(t.error);t.onabort=()=>rej(t.error)}));
  return{get:k=>tx("readonly",st=>st.get(k)),set:(k,v)=>tx("readwrite",st=>st.put(v,k))}})();
let idbT=0;
function save(){
  S.saved=Date.now();const json=JSON.stringify(S);
  try{localStorage.setItem(KEY,json);lsOK=true}catch(e){lsOK=false}
  clearTimeout(idbT);idbT=setTimeout(()=>idb.set(KEY,json).then(()=>{idbOK=true},()=>{idbOK=false;storageWarn()}),250);
  if(!lsOK)storageWarn();
}
function storageWarn(){if(saveWarned||lsOK||idbOK)return;saveWarned=true;toast(_`This browser won't keep your lists after you close the page. Save a backup file to keep them.`,{kind:"bad",action:_`Save backup`,fn:()=>exportBackup()})}
async function loadFromIDB(){
  try{
    const json=await idb.get(KEY);idbOK=true;if(!json)return save();
    const r=JSON.parse(json);
    if(r&&r.v===2&&(+r.saved||0)>(S.saved||0)){S=normalize(r);try{localStorage.setItem(KEY,JSON.stringify(S))}catch(e){}refreshAll()}
    else if((S.saved||0)>(+r.saved||0))save();
  }catch(e){idbOK=false;storageWarn()}
}
const cur=()=>S.lists.find(l=>l.id===S.cur)||S.lists[0];
const items=()=>cur().items;
const sealed=()=>!!cur().sealed;
const inList=k=>items().findIndex(i=>key(i)===k);
const uniq=b=>uniqIn(S.lists,b);

const resTitle=()=>S.name?_("{0}'s {1} resolution",S.name,S.year):_("My {0} resolution",S.year);
const pickTitle=i=>({en:i.te||i.tr||i.tn,romaji:i.tr||i.te||i.tn,native:i.tn||i.tr||i.te}[S.tl]||i.title||"Untitled");
function retitle(){S.lists.forEach(l=>l.items.forEach(i=>i.title=pickTitle(i)));DB.forEach(i=>i.title=pickTitle(i))}
function refreshAll(){
  applyTheme();translatePage();retitle();renderHead();syncTabs();lastKeys=new Set();
  if(lastQ)runSearch();renderDiscover();afterChange();syncAniList();
}
