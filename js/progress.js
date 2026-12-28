"use strict";

let alDone = new Set(), alProg = new Map(), alInfo = new Map(), alSig = "";
// rp0: times rewatched when it was added, rs: seen as rewatching since then
const rwDone = (m, inf) => (m.rp0 !== undefined && (inf.r || 0) > m.rp0) || (inf.st === "COMPLETED" && (!!m.rs || inf.c > m.at));
function stateOf(m) {
  const k = key(m), inf = alInfo.get(k);
  if (m.rw && !(inf && inf.st === "DROPPED")) return inf && rwDone(m, inf) ? "done" : "open";
  if (alDone.has(k)) return "done";
  if (inf && inf.st === "DROPPED") return { dropped: "dropped", completed: "done", hidden: "hidden", open: "open" }[S.dropMode] || "dropped";
  return "open";
}
const seenBefore = k => { const inf = alInfo.get(k); return inf && (inf.st === "COMPLETED" || inf.st === "REPEATING") ? inf : null; };
function liveProg(m) {
  const k = key(m), p = alProg.get(k); if (!p || !m.rw) return p;
  const inf = alInfo.get(k) || {}; if (inf.st === "COMPLETED" || inf.st === "PLANNING") return undefined;
  const tot = kind(m) === "a" ? m.eps : p.p ? m.ch : m.vol; return inf.st === "REPEATING" && tot && (p.p || p.v) >= tot ? undefined : p;
}
function markRw(it) {
  const inf = seenBefore(key(it)); it.rw = 1; it.at = Date.now(); delete it.rs; delete it.rp0;
  if (inf && inf.r !== undefined) it.rp0 = inf.r; if (inf && inf.st === "REPEATING") it.rs = 1; return it;
}
function trackRw() {
  let ch = false;
  S.lists.forEach(l => l.items.forEach(m => {
    const inf = m.rw && alInfo.get(key(m)); if (!inf) return;
    if (m.rp0 === undefined && inf.r !== undefined) { m.rp0 = inf.r; ch = true; }
    if (!m.rs && (inf.st === "REPEATING" || inf.st === "CURRENT")) { m.rs = 1; ch = true; }
  }));
  if (ch) save();
}
const counted = m => { const s = stateOf(m); return s === "done" || s === "dropped"; };
const shown = list => list.filter(m => stateOf(m) !== "hidden");
let alErr = null, alAt = 0, alRetryT = 0, alTick = 0, alBusy = false;
function resetAL() { alDone = new Set(); alProg = new Map(); alInfo = new Map(); alSig = ""; alAt = 0; }
function clearALErr() { alErr = null; clearTimeout(alRetryT); clearInterval(alTick); alTick = 0; }
function scheduleALRetry(e) {
  const tries = (alErr ? alErr.tries : 0) + 1, wait = Math.max(Math.min(300, 30 * 2 ** (tries - 1)), (e && e.retryAfter) || 0);
  alErr = { msg: e && e.status === 404 ? _`AniList couldn't find the user “${S.user}”.` : (e && e.message) || _`Can't reach AniList. Check your connection and try again.`, tries, next: Date.now() + wait * 1000 };
  clearTimeout(alRetryT); alRetryT = setTimeout(() => syncAniList(true), wait * 1000);
  if (!alTick) alTick = setInterval(tickAL, 1000);
}
function tickAL() {
  if (!alErr) { clearInterval(alTick); alTick = 0; return; }
  const sec = Math.max(0, Math.ceil((alErr.next - Date.now()) / 1000));
  $$(".alcd").forEach(el => el.textContent = alBusy || !sec ? _`Trying again now…` : _`Trying again in ${mmss(sec)}`);
}
function retryALNow() { if (!S.user || alBusy) return; clearTimeout(alRetryT); if (alErr) alErr.next = Date.now(); tickAL(); syncAniList(true); }
const progKey = () => "progress:" + S.user.toLowerCase();
function takeProgress(info, prog, at) {
  const sig = [...info].map(([k, v]) => k + ":" + v.st + ":" + v.c + ":" + (v.r || 0)).sort().join() + "|" + [...prog].map(([k, v]) => k + ":" + v.p + ":" + v.v).sort().join();
  alAt = at; if (sig === alSig) return false;
  alDone = new Set([...info].filter(([, v]) => v.st === "COMPLETED" || v.st === "REPEATING").map(x => x[0]));
  alInfo = info; alProg = prog; alSig = sig || "|"; trackRw(); return true;
}
async function syncAniList(force) {
  if (!S.user) { clearALErr(); if (alSig) { resetAL(); afterChange(); } return; }
  if (alBusy || (alErr && !force && Date.now() < alErr.next)) return;
  alBusy = true; tickAL();
  const u = S.user; let a, m;
  try {
    if (!alSig) { const c = await store.get(progKey()); if (c && S.user === u && !alSig && takeProgress(new Map(c.info), new Map(c.prog), c.t)) try { afterChange(); } catch (e) { console.error(e); } }
    [a, m] = await Promise.all([statusMap("ANIME"), statusMap("MANGA")]);
  } catch (e) { if (S.user === u) { scheduleALRetry(e); alBusy = false; afterChange(); tickAL(); return; } }
  alBusy = false;
  if (S.user !== u) { if (S.user) syncAniList(); return; }
  tickAL();
  const info = new Map([...(a.info || []), ...(m.info || [])]), prog = new Map([...(a.prog || []), ...(m.prog || [])]);
  const had = !!alErr; clearALErr();
  const changed = takeProgress(info, prog, Date.now());
  store.set(progKey(), { t: Date.now(), info: [...info], prog: [...prog] });
  if (changed || had) afterChange();
  if (had) { toast(_`AniList is back. Your progress is up to date.`); renderDiscover(); if (lastQ) runSearch(); }
}
function doneFrac(i) {
  if (stateOf(i) !== "open") return 1;
  const p = liveProg(i); if (!p) return 0;
  if (kind(i) === "a") return i.fmt === "MOVIE" ? (p.p >= 1 ? 1 : 0) : i.eps ? Math.min(1, p.p / i.eps) : 0;
  if (i.ch && p.p) return Math.min(1, p.p / i.ch);
  if (i.vol && p.v) return Math.min(1, p.v / i.vol);
  return 0;
}
const minsLeft = i => mins(i) * (1 - doneFrac(i));
function progTxt(i) {
  const p = liveProg(i); if (!p || stateOf(i) !== "open") return "";
  return kind(i) === "a" ? _`on episode ${p.p}` : p.p ? _`on chapter ${p.p}` : _`on volume ${p.v}`;
}
const AL_LABEL = { COMPLETED: "Completed", REPEATING: "Rewatching", PAUSED: "Paused", DROPPED: "Dropped", PLANNING: "Planning" };
function alBadge(m) {
  if (!S.user || !alSig) return "";
  const inf = alInfo.get(key(m)); if (!inf) return `<span class="alb none">${_`Not on your AniList`}</span>`;
  if (m.rw && inf.st !== "DROPPED") {
    const st = stateOf(m), a = kind(m) === "a", p = liveProg(m);
    const t = st === "done" ? (a ? _`Rewatched` : _`Reread`) : p ? (a ? _`Rewatching, episode ${p.p}` : p.p ? _`Rereading, chapter ${p.p}` : _`Rereading, volume ${p.v}`) : inf.st === "REPEATING" || inf.st === "CURRENT" ? (a ? _`Rewatching` : _`Rereading`) : a ? _`Rewatch, not started` : _`Reread, not started`;
    return `<span class="alb ${st === "done" ? "completed" : "current"}">${st === "done" ? ic("check") : ""}${esc(t)}</span>`;
  }
  const p = alProg.get(key(m)), a = kind(m) === "a", fin = inf.st === "COMPLETED" || inf.st === "REPEATING";
  const bits = [inf.st === "CURRENT" ? (a ? _`Watching` : _`Reading`) : _(AL_LABEL[inf.st] || inf.st)];
  if (p && ["CURRENT", "PAUSED", "DROPPED"].includes(inf.st)) { const tot = a ? m.eps : p.p ? m.ch : m.vol, x = `${p.p || p.v}${tot ? `/${tot}` : ""}`; bits.push(a ? _("ep {0}", x) : p.p ? _("ch {0}", x) : _("vol {0}", x)); }
  if (inf.st === "COMPLETED" && inf.c) bits.push(dFull(inf.c));
  if (inf.st === "DROPPED") bits.push({ dropped: _`counts as tried`, completed: _`counts as completed`, hidden: _`hidden from the image`, open: _`doesn't count yet` }[S.dropMode]);
  return `<span class="alb ${inf.st.toLowerCase()}">${fin ? ic("check") : ""}${esc(bits.join(_(", ")))}</span>`;
}
function deadline() {
  const end = new Date(S.year, 11, 31, 23, 59, 59).getTime(), jan = new Date(S.year, 0, 1).getTime(), start = Math.max(Date.now(), jan);
  return { end, jan, started: Date.now() >= jan, days: Math.max(0, Math.ceil((end - start) / DAY)) };
}
const endTxt = () => dFull(new Date(S.year, 11, 31));
