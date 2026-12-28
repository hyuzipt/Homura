"use strict";

const SER=["PREQUEL","SEQUEL","PARENT","SIDE_STORY"];
let enrichP=null,enrichAgain=false,enrichT=0;
const pendingPlace=new Set();
function queueEnrich(){clearTimeout(enrichT);enrichT=setTimeout(enrich,700)}
let enrichTries=0;
const bare=i=>i.cty===undefined||i.nb===undefined||i.pop===undefined||i.tn===undefined;
const everyItem=()=>S.lists.flatMap(l=>l.items);
const noPop=()=>items().filter(i=>i.pop===undefined).length;
async function enrich(){
  if(enrichP){enrichAgain=true;return enrichP}
  clearTimeout(enrichT);
  enrichP=(async()=>{
    const need=[...new Set(everyItem().filter(bare).map(i=>i.id))];
    try{
      for(let k=0;k<need.length;k+=50){
        const d=await gql(QI,{ids:need.slice(k,k+50)},{pri:1}),all=everyItem();
        ((d.Page&&d.Page.media)||[]).forEach(m=>{
          const f=mk(m),sdt=m.startDate||{},sd=(sdt.year||0)*10000+(sdt.month||0)*100+(sdt.day||0);
          const nb=((m.relations&&m.relations.edges)||[]).filter(e=>e&&e.node&&SER.includes(e.relationType)).map(e=>e.node.type+e.node.id).slice(0,24);
          all.forEach(i=>{if(i.id===f.id&&i.type===f.type)Object.assign(i,{fmt:f.fmt,eps:f.eps,dur:f.dur,ch:f.ch,vol:f.vol,genres:f.genres,cty:f.cty,cover:i.cover||f.cover,color:i.color||f.color,pop:f.pop||0,te:f.te,tr:f.tr,tn:f.tn,title:f.title,nb,...(sd?{sd}:{}),...(f.isAdult?{isAdult:true}:{})})});
        });
      }
      enrichTries=0;
    }catch(e){enrichT=setTimeout(enrich,Math.min(300,20*2**enrichTries++)*1000)}
    const ready=new Set();
    [...pendingPlace].forEach(k=>{const it=items().find(i=>key(i)===k);if(!it){pendingPlace.delete(k);return}if(it.nb!==undefined){ready.add(k);pendingPlace.delete(k)}});
    const moved=placePending(ready);
    save();if(moved)lastKeys=new Set(items().map(key));afterChange();
  })().finally(()=>{enrichP=null;if(enrichAgain){enrichAgain=false;enrich()}});
  return enrichP;
}
// also links through seasons that aren't in the list
function seriesGroups(list){
  const par=list.map((_,i)=>i),f=i=>par[i]===i?i:(par[i]=f(par[i])),u=(a,b)=>{a=f(a);b=f(b);if(a!==b)par[Math.max(a,b)]=Math.min(a,b)};
  const seen=new Map();
  list.forEach((it,i)=>[key(it),...(it.nb||[])].forEach(k=>{if(seen.has(k))u(seen.get(k),i);else seen.set(k,i)}));
  return list.map((_,i)=>f(i));
}
const bySd=(a,b)=>(a.it.sd||99999999)-(b.it.sd||99999999)||a.i-b.i;
function sortedBySeries(list){
  const g=seriesGroups(list),groups=new Map();
  list.forEach((it,i)=>{if(!groups.has(g[i]))groups.set(g[i],[]);groups.get(g[i]).push({it,i})});
  return[...groups.values()].sort((a,b)=>a[0].i-b[0].i).flatMap(arr=>arr.sort(bySd).map(x=>x.it));
}
function placePending(ready){
  const L=cur();if(L.sealed||!ready.size)return false;
  const its=L.items,g=seriesGroups(its),touched=new Set(),members=new Map(),anchor=new Map();
  its.forEach((m,i)=>{if(ready.has(key(m)))touched.add(g[i])});
  its.forEach((m,i)=>{if(!touched.has(g[i]))return;if(!members.has(g[i]))members.set(g[i],[]);members.get(g[i]).push({it:m,i})});
  touched.forEach(gi=>{const ms=members.get(gi);if(ms.length<2){touched.delete(gi);return}const old=ms.find(x=>!ready.has(key(x.it)));anchor.set(gi,(old||ms[0]).i)});
  if(!touched.size)return false;
  const out=[];
  its.forEach((m,i)=>{if(!touched.has(g[i]))out.push(m);else if(anchor.get(g[i])===i)out.push(...members.get(g[i]).slice().sort(bySd).map(x=>x.it))});
  const moved=out.some((x,i)=>x!==its[i]);L.items=out;return moved;
}
const KR={a:0,m:1,n:2};
const kindSorted=list=>["a","m","n"].flatMap(k=>sortedBySeries(list.filter(i=>kind(i)===k)));
function insertAt(list,it){
  const r=KR[kind(it)],ordered=list.every((x,i)=>i===0||KR[kind(list[i-1])]<=KR[kind(x)]);
  if(!ordered)return list.length;
  let at=0;list.forEach((x,i)=>{if(KR[kind(x)]<=r)at=i+1});return at;
}
function popSorted(list){
  const g=seriesGroups(list),groups=new Map();
  list.forEach((it,i)=>{if(!groups.has(g[i]))groups.set(g[i],[]);groups.get(g[i]).push({it,i})});
  const top=arr=>Math.max(...arr.map(x=>x.it.pop||0));
  return[...groups.values()].sort((a,b)=>top(b)-top(a)||a[0].i-b[0].i).flatMap(arr=>arr.sort(bySd).map(x=>x.it));
}
const orderedBy=(mode,list)=>mode==="added"?list.slice().sort((a,b)=>(a.ad||0)-(b.ad||0)):mode==="type"?kindSorted(list):mode==="popular"?popSorted(list):list;
function applyOrder(L=cur()){
  if(L.sealed||S.order==="custom")return false;
  const next=orderedBy(S.order,L.items);
  if(next.length!==L.items.length||next.every((x,i)=>x===L.items[i]))return false;
  L.items=next;lastKeys=new Set(next.map(key));return true;
}
function setOrder(mode){
  if(!ORDERS[mode]||mode===S.order)return;
  const L=cur(),before=L.items.slice(),prev=S.order;
  S.order=mode;applyOrder(L);save();afterChange();if(mode==="popular"&&noPop())enrich();
  toast(_`List order: ${_(ORDERS[mode])}.`,{action:_`Undo`,fn:()=>{S.order=prev;if(!L.sealed)L.items=before;lastKeys=new Set(L.items.map(key));save();afterChange();if($("#ordm"))openSettings(false)}});
}
function moveItem(from,to){
  const L=cur();if(L.sealed)return sealedToast();
  if(from===to||from<0||to<0||from>=L.items.length||to>=L.items.length)return;
  if(S.order!=="custom"){S.order="custom";save();toast(_`Switched to your own order.`)}
  const[it]=L.items.splice(from,1);L.items.splice(to,0,it);lastKeys=new Set(L.items.map(key));touch();
}

