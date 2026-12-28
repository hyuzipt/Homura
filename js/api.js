"use strict";

// AniList limit: 90/min, 30 when it's under load
const API = "https://graphql.anilist.co", LIMIT = 26, PARALLEL = 3;
const MIN = 6e4, HOUR = 60 * MIN, DAY = 24 * HOUR;

const MF = "id siteUrl type format status isAdult averageScore popularity episodes duration chapters volumes genres countryOfOrigin title{romaji english native} coverImage{large color}";
const NOTOUT = "status_not_in:[RELEASING,NOT_YET_RELEASED]";
const QM = `query($s:String,$t:MediaType,$f:[MediaFormat],$sort:[MediaSort],$g:String,$pop:Int,$popl:Int,$sg:Int,$el:Int,$cl:Int,$vl:Int,$ad:Boolean,$p:Int){Page(page:$p,perPage:40){pageInfo{hasNextPage} media(search:$s,type:$t,format_in:$f,sort:$sort,genre:$g,popularity_greater:$pop,popularity_lesser:$popl,averageScore_greater:$sg,episodes_lesser:$el,chapters_lesser:$cl,volumes_lesser:$vl,isAdult:$ad,${NOTOUT}){${MF}}}}`;
const QS = `query($t:MediaType,$f:[MediaFormat],$g:String,$p:Int){Page(page:$p,perPage:40){pageInfo{hasNextPage} media(type:$t,format_in:$f,genre:$g,sort:[POPULARITY_DESC],isAdult:false,averageScore_greater:65,${NOTOUT}){${MF} relations{edges{relationType node{id type}}}}}}`;
const QR = `query($id:Int,$p:Int){Media(id:$id){id recommendations(page:$p,perPage:25,sort:[RATING_DESC]){pageInfo{hasNextPage} nodes{mediaRecommendation{${MF}}}}}}`;
const QU = `query($u:String,$t:MediaType){MediaListCollection(userName:$u,type:$t,status_in:[PLANNING,PAUSED,DROPPED]){lists{entries{status updatedAt progress media{${MF}}}}}}`;
const QC = `query($u:String,$t:MediaType){MediaListCollection(userName:$u,type:$t,status_in:[COMPLETED,REPEATING]){lists{entries{score(format:POINT_100) repeat updatedAt completedAt{year} media{${MF}}}}}}`;
const QX = `query($u:String,$t:MediaType,$c:Int){MediaListCollection(userName:$u,type:$t,chunk:$c,perChunk:500){hasNextChunk lists{entries{mediaId status progress progressVolumes repeat updatedAt completedAt{year month day}}}}}`;
const QI = `query($ids:[Int]){Page(perPage:50){media(id_in:$ids){${MF} startDate{year month day} relations{edges{relationType node{id type}}}}}}`;
const QD = `query($id:Int){Media(id:$id){id description(asHtml:false) startDate{year} title{native} studios(isMain:true){nodes{name}} staff(perPage:3,sort:[RELEVANCE]){edges{role node{name{full}}}} relations{edges{relationType node{${MF}}}}}}`;
const QUSER = `query($u:String){User(name:$u){id name avatar{medium}}}`;

const mem = new Map(), inflight = new Map();
const store = (() => {
  let p = null;
  const open = () => p || (p = new Promise((res, rej) => {
    try { const r = indexedDB.open("homura-cache", 1); r.onupgradeneeded = () => r.result.createObjectStore("c"); r.onsuccess = () => res(r.result); r.onerror = () => rej(r.error); r.onblocked = () => rej(new Error("blocked")); } catch (e) { rej(e); }
  }));
  const tx = (mode, fn) => open().then(db => new Promise((res, rej) => { const t = db.transaction("c", mode), q = fn(t.objectStore("c")); t.oncomplete = () => res(q && q.result); t.onerror = t.onabort = () => rej(t.error); }));
  return {
    get: k => tx("readonly", st => st.get(k)).catch(() => null),
    set: (k, v) => tx("readwrite", st => st.put(v, k)).catch(() => {}),
    clear: () => tx("readwrite", st => st.clear()).catch(() => {}),
    tidy: () => tx("readwrite", st => { const r = st.openCursor(); r.onsuccess = () => { const c = r.result; if (!c) return; if (!c.value || Date.now() - c.value.t > 14 * DAY) c.delete(); c.continue(); }; }).catch(() => {}),
  };
})();
async function cached(k) {
  if (mem.has(k)) return mem.get(k);
  const c = await store.get(k);
  if (c && c.t) mem.set(k, c);
  return c || null;
}
function remember(k, v) { const rec = { t: Date.now(), v }; mem.set(k, rec); store.set(k, rec); }

let running = 0, starts = [], pausedUntil = 0, pumpT = 0, seq = 0;
const line = [];
// shared between tabs
const NETKEY = "homura-net";
function readNet() { try { const n = JSON.parse(localStorage.getItem(NETKEY) || "null"); if (n) { const now = Date.now(); starts = [...new Set([...starts, ...(n.s || [])])].filter(t => now - t < MIN && t <= now + 100).sort((a, b) => a - b); if (n.p > pausedUntil && n.p < now + 2 * MIN) pausedUntil = n.p; } } catch (e) {} }
function writeNet() { try { localStorage.setItem(NETKEY, JSON.stringify({ s: starts, p: pausedUntil })); } catch (e) {} }
const slot = (pri, signal) => new Promise((res, rej) => {
  const job = { pri, seq: seq++, res, signal };
  if (signal) signal.addEventListener("abort", () => { const i = line.indexOf(job); if (i > -1) { line.splice(i, 1); rej(abortErr()); netChanged(); } }, { once: true });
  line.push(job); line.sort((a, b) => a.pri - b.pri || a.seq - b.seq); pump();
});
function pump() {
  clearTimeout(pumpT);
  readNet();
  const now = Date.now(); starts = starts.filter(t => now - t < MIN);
  while (line.length && running < PARALLEL && now >= pausedUntil && starts.length < LIMIT) { running++; starts.push(now + starts.length / 1000); line.shift().res(); }
  writeNet();
  if (line.length && running < PARALLEL) pumpT = setTimeout(pump, Math.max(250, now < pausedUntil ? pausedUntil - now : starts[0] + MIN - now));
  netChanged();
}
function release() { running--; pump(); }
const net = { state: "ok", until: 0 };
let netT = 0;
function netChanged() {
  const now = Date.now();
  if (now < pausedUntil) { net.state = "limited"; net.until = pausedUntil; }
  else if (line.length && starts.length >= LIMIT) { net.state = "waiting"; net.until = starts[0] + MIN; }
  else if (net.state !== "offline") net.state = "ok";
  drawNet();
  if (net.state !== "ok" && !netT) netT = setInterval(() => { if (net.state === "ok") { clearInterval(netT); netT = 0; } netChanged(); }, 1000);
}
function drawNet() {
  const el = $("#net"); if (!el) return;
  const sec = Math.max(0, Math.ceil((net.until - Date.now()) / 1000));
  const h = net.state === "ok" ? "" : net.state === "offline"
    ? `<b>${_`Can't reach AniList`}</b><span>${_`Showing saved data. It retries when you're back online.`}</span>`
    : `<b>${net.state === "limited" ? _`AniList asked to slow down` : _`Easing off AniList`}</b><span>${_`The rest loads by itself in ${mmss(sec)}. Your lists still work.`}</span>`;
  if (el.dataset.h !== h) { el.dataset.h = h; el.innerHTML = h; }
  el.hidden = !h; el.className = "net " + net.state;
}
addEventListener("online", () => { if (net.state === "offline") { net.state = "ok"; netChanged(); syncAniList(true); } });
addEventListener("offline", () => { net.state = "offline"; netChanged(); });

const hash = s => { let h = 5381; for (let i = 0; i < s.length; i++) h = (h * 33 ^ s.charCodeAt(i)) >>> 0; return h.toString(36) + s.length.toString(36); };
const abortErr = () => { const e = new Error("Aborted"); e.name = "AbortError"; return e; };
async function send(body, o) {
  let err = null;
  for (let n = 0; n < 4; n++) {
    await slot(o.pri ?? 5, o.signal);
    let res, j = null;
    try {
      if (o.signal && o.signal.aborted) throw abortErr();
      res = await fetch(API, { method: "POST", signal: o.signal, headers: { "Content-Type": "application/json", Accept: "application/json", ...(o.token ? { Authorization: "Bearer " + o.token } : {}) }, body });
      try { j = await res.json(); } catch (e) {}
    } catch (e) {
      if (e.name === "AbortError") throw e;
      err = new Error(_`Can't reach AniList. Check your connection and try again.`); err.net = true;
    } finally { release(); }
    if (!res) { if (n >= 2) { net.state = "offline"; netChanged(); throw err; } await sleep(700 * (n + 1)); continue; }
    if (net.state === "offline") { net.state = "ok"; netChanged(); }
    const e0 = j && Array.isArray(j.errors) && j.errors[0];
    if (res.status === 429 || (e0 && e0.status === 429)) {
      const wait = Math.min(120, Math.max(5, +res.headers.get("Retry-After") || 60));
      pausedUntil = Math.max(pausedUntil, Date.now() + wait * 1000); pump();
      err = new Error(_`AniList is limiting requests right now.`); err.status = 429; err.retryAfter = wait;
      if (o.patient === false) throw err;
      continue;
    }
    if (res.status >= 500) { err = new Error(_`AniList is having trouble (error ${res.status}). Try again shortly.`); await sleep(900 * (n + 1)); continue; }
    if (e0) { const e = new Error(e0.status === 404 ? _`Not found on AniList.` : String(e0.message || _`AniList returned an error.`)); e.status = e0.status; throw e; }
    if (!res.ok || !j || !j.data) throw new Error(_`AniList returned an error (${res.status}).`);
    return j.data;
  }
  throw err;
}
// ttl 0 = skip cache, lower pri goes first
function gql(query, variables = {}, o = {}) {
  const body = JSON.stringify({ query, variables }), k = hash(body), ttl = o.token ? 0 : o.ttl ?? DAY;
  if (!o.signal && !o.token && inflight.has(k)) return inflight.get(k);
  const p = (async () => {
    const c = ttl || o.stale ? await cached(k) : null;
    if (c && Date.now() - c.t < ttl) return c.v;
    try { const v = await send(body, o); if (ttl || o.stale) remember(k, v); return v; }
    catch (e) { if (c && e.name !== "AbortError" && (e.net || e.status === 429 || e.status >= 500)) return c.v; throw e; }
  })();
  if (!o.signal && !o.token) { inflight.set(k, p); p.then(() => inflight.delete(k), () => inflight.delete(k)); }
  return p;
}
const ucache = new Map();
function memo(k, fn, ttl = 5 * MIN) {
  const c = ucache.get(k); if (c && Date.now() - c.t < ttl) return c.p;
  const rec = { t: Date.now() };
  rec.p = fn().catch(e => { if (ucache.get(k) === rec) ucache.delete(k); throw e; });
  ucache.set(k, rec); return rec.p;
}
function statusMap(t) {
  const u = S.user; if (!u) return Promise.resolve(new Map());
  return memo(`st:${u}:${t}`, async () => {
    const m = new Map(), pr = new Map(), inf = new Map();
    for (let c = 1; c <= 40; c++) {
      const d = (await gql(QX, { u, t, c }, { ttl: 0, pri: 1 })).MediaListCollection;
      (d.lists || []).forEach(l => (l.entries || []).forEach(e => {
        const k = t + e.mediaId, f = e.completedAt || {};
        m.set(k, e.status);
        if (e.progress > 0 || e.progressVolumes > 0) pr.set(k, { p: e.progress || 0, v: e.progressVolumes || 0 });
        inf.set(k, { st: e.status, u: e.updatedAt || 0, r: e.repeat || 0, c: f.year ? new Date(f.year, (f.month || 1) - 1, f.day || 1).getTime() : 0 });
      }));
      if (!d.hasNextChunk) break;
    }
    m.prog = pr; m.info = inf; return m;
  });
}
const softMap = t => statusMap(t).catch(() => new Map());
const finished = (sm, m) => { const s = sm.get(key(m)); return s === "COMPLETED" || s === "REPEATING"; };
const userErr = e => (e.status === 404 ? _`Couldn't find the AniList user “${S.user}”. Check the name in your AniList settings here.` : e.message);
