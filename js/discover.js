"use strict";

const skel = n => Array.from({ length: n }, () => '<div class="sk"></div>').join("");
function card(m) {
  const k = esc(key(m)), t = esc(m.title);
  return `<article class="card"><div class="pw"><button type="button" class="poster" data-open="${k}" aria-label="${esc(_`${m.title}, details`)}"${tint(m)}>${m.cover ? coverImg(m) : `<span class="nocov">${t}</span>`}</button><button type="button" class="add" data-add="${k}"></button></div><b title="${t}">${t}</b><span class="meta">${esc(left(m) + adultTag(m))}${mins(m) ? `<i>${esc(right(m))}</i>` : ""}</span>${m.note ? `<span class="note">${esc(m.note)}</span>` : m.score ? `<span class="note">${esc(_`Score ${(m.score / 10).toFixed(1)}`)}</span>` : ""}</article>`;
}
function syncAdd(root = document) {
  const sl = sealed();
  $$("[data-add]", root).forEach(b => {
    const k = b.dataset.add, on = inList(k) > -1, m = find(k), t = m ? m.title : "";
    b.classList.toggle("on", on); b.setAttribute("aria-pressed", String(on));
    if (b.classList.contains("wide")) {
      const out = on || !m || !m.status || okMedia(m); b.disabled = !out;
      b.innerHTML = !out ? _`Still releasing, so it can't be added` : sl ? ic("lock") + _`This list is locked` : on ? ic("x") + _`Remove from your list` : ic("plus") + (!seenBefore(k) ? _`Add to your list` : kind(m) === "a" ? _`Add as a rewatch` : _`Add as a reread`);
      b.classList.toggle("primary", out && !on && !sl);
    } else {
      b.innerHTML = ic(on ? "check" : sl ? "lock" : "plus");
      b.setAttribute("aria-label", on ? _`Remove ${t} from your list` : sl ? _`This list is locked` : _`Add ${t} to your list`);
    }
  });
}

let homeTok = 0, fySig = "", bcSig = "", fyShift = 0, bcIdx = 0, fySeen = new Set();
const LOAD = {}, RS = {};
const GENRES = ["Action", "Adventure", "Comedy", "Drama", "Fantasy", "Horror", "Mahou Shoujo", "Mecha", "Music", "Mystery", "Psychological", "Romance", "Sci-Fi", "Slice of Life", "Sports", "Supernatural", "Thriller"];
const ADULT = "Hentai", genres = () => (S.adult ? [...GENRES, ADULT] : GENRES);
const SHORT = { ANIME: { el: 14 }, MANGA: { cl: 51 }, NOVEL: { vl: 6 } };
const POP = { ANIME: 20000, MANGA: 8000, NOVEL: 3000 }, GEM = { ANIME: 25000, MANGA: 6000, NOVEL: 2500 };
const STD = [
  { id: "tr", title: "Trending now", v: () => ({ sort: ["TRENDING_DESC"] }) },
  { id: "sf", title: "Short enough to finish", sub: { ANIME: "13 episodes or fewer", MANGA: "50 chapters or fewer", NOVEL: "5 volumes or fewer" }, v: m => ({ sort: ["POPULARITY_DESC"], ...SHORT[m] }) },
  { id: "hg", title: "Hidden gems", sub: { ANIME: "Highly rated, but few people have seen them", MANGA: "Highly rated, but few people have read them", NOVEL: "Highly rated, but few people have read them" }, v: m => ({ sort: ["SCORE_DESC"], sg: 76, popl: GEM[m], pop: Math.round(GEM[m] / 12) }) },
  { id: "po", title: "Most popular of all time", v: () => ({ sort: ["POPULARITY_DESC"] }) },
  { id: "hr", title: "Highest rated", v: m => ({ sort: ["SCORE_DESC"], pop: POP[m] }) },
];
const arrows = id => `<div class="arrows"><button type="button" class="ib" data-scroll="${id}" data-dir="-1" aria-label="${_`Scroll left`}" disabled>${ic("left")}</button><button type="button" class="ib" data-scroll="${id}" data-dir="1" aria-label="${_`Scroll right`}">${ic("right")}</button></div>`;
const rowHTML = (id, title, sub = "", extra = "") => `<section class="row" data-row="${id}"><div class="rh"><h2 id="ttl-${id}">${esc(title)}</h2><span class="sub" id="sub-${id}">${esc(sub)}</span>${extra}${arrows(id)}</div><div class="shelf" id="sh-${id}">${skel(8)}</div></section>`;
function setShelf(id, html, empty = false) { const el = $("#sh-" + id); if (!el) return; el.classList.toggle("empty", empty); el.innerHTML = html; if (!empty) el.scrollLeft = 0; requestAnimationFrame(() => updArrows(id)); }
function fillShelf(id, list, emptyTxt) {
  if (!list.length) return setShelf(id, `<div class="msg">${esc(emptyTxt)}</div>`, true);
  setShelf(id, list.map(card).join("")); syncAdd($("#sh-" + id));
}
const errHTML = (msg, id) => `<div class="msg">${esc(msg)} <button type="button" class="lk" data-retry="${id}">${_`Try again`}</button></div>`;
function updArrows(id) {
  const sh = $("#sh-" + id); if (!sh) return;
  const max = sh.scrollWidth - sh.clientWidth, [p, n] = $$(".arrows .ib", sh.parentElement); if (!p) return;
  p.disabled = sh.scrollLeft <= 2; n.disabled = max - sh.scrollLeft <= 2;
}
function pagedRow(id, tok, fetchPage, empty) { RS[id] = { tok, fetchPage, empty, page: 0, items: [], keys: new Set(), hasNext: true, busy: false }; return morePaged(id, true); }
async function morePaged(id, first = false) {
  const r = RS[id]; if (!r || r.busy || (!first && !r.hasNext)) return;
  r.busy = true;
  if (first) setShelf(id, skel(8)); else { const b = $(`#sh-${id} .more`); if (b) { b.disabled = true; b.textContent = _`Loading…`; } }
  try {
    let added = 0, tries = 0;
    do {
      const { list, hasNext } = await r.fetchPage(r.page + 1);
      if (RS[id] !== r || r.tok !== homeTok) return;
      r.page++; r.hasNext = !!hasNext && r.page < 25;
      list.forEach(m => { const k = key(m); if (!r.keys.has(k)) { r.keys.add(k); r.items.push(m); added++; } });
    } while (!added && r.hasNext && ++tries < 3);
    drawPaged(id, first);
  } catch (e) {
    if (RS[id] !== r || r.tok !== homeTok) return;
    if (first || !r.items.length) setShelf(id, errHTML(e.message, id), true); else { toast(e.message, { kind: "bad" }); drawPaged(id, false); }
  } finally { r.busy = false; }
}
function drawPaged(id, first) {
  const r = RS[id], sh = $("#sh-" + id); if (!r || !sh) return;
  if (!r.items.length) return setShelf(id, `<div class="msg">${esc(r.empty)}</div>`, true);
  const keep = first ? 0 : sh.scrollLeft; sh.classList.remove("empty");
  sh.innerHTML = r.items.map(card).join("") + (r.hasNext ? `<button type="button" class="more" data-more="${id}">${ic("plus")}<span>${_`Load more`}</span></button>` : "");
  sh.scrollLeft = keep; syncAdd(sh); requestAnimationFrame(() => updArrows(id));
}
const pageOf = d => ({ media: (d.Page && d.Page.media) || [], hasNext: !!(d.Page && d.Page.pageInfo && d.Page.pageInfo.hasNextPage) });
const loaded = new Set();
const rowSeen = new IntersectionObserver(es => es.forEach(e => { if (e.isIntersecting) { rowSeen.unobserve(e.target); loadRow(e.target.dataset.row); } }), { rootMargin: "350px 0px" });
function loadRow(id) { if (loaded.has(id) || !LOAD[id]) return; [...Object.keys(LOAD)].filter(k => LOAD[k] === LOAD[id]).forEach(k => loaded.add(k)); LOAD[id](); }
function renderDiscover() {
  const tok = ++homeTok, mode = S.mode, gx = genres().includes(S.gx) ? S.gx : "Romance";
  const again = (id, txt, hide) => `<button type="button" class="lk" data-refresh="${id}"${hide ? " hidden" : ""}>${txt}</button>`;
  let h = rowHTML("fy", _`Picked for you`, "", again("fy", _`New picks`));
  h += rowHTML("bc", _`Because you added a title`, "", again("bc", _`Another title`, true));
  if (S.user) h += rowHTML("pl", _`Waiting in your Planning list`) + rowHTML("pa", _`Paused, ready to pick back up`) + rowHTML("dr", _`Dropped, worth another try`) + rowHTML("rw", mode === "ANIME" ? _`Finished, worth a rewatch` : _`Finished, worth a reread`);
  else h += `<section class="row connect"><div><h2>${_`Bring your AniList`}</h2><p>${_`See what's sitting in your Planning, Paused and Dropped lists, hide everything you've finished, and count the episodes you've already watched.`}</p></div><button type="button" class="btn" data-act="user">${_`Connect AniList`}</button></section>`;
  const std = r => rowHTML(r.id, _(r.title), r.sub ? _(r.sub[mode]) : "");
  h += STD.slice(0, 3).map(std).join("");
  h += `<section class="row" data-row="gx"><div class="rh"><h2>${_`Explore a genre`}</h2>${arrows("gx")}</div><div class="gchips" id="gchips">${genres().map(g => `<button type="button" class="gchip" data-genre="${esc(g)}" aria-pressed="${g === gx}">${esc(_(g))}</button>`).join("")}</div><div class="shelf" id="sh-gx">${skel(8)}</div></section>`;
  h += STD.slice(3).map(std).join("");
  rowSeen.disconnect(); loaded.clear();
  $("#rows").innerHTML = h;
  Object.keys(LOAD).forEach(k => delete LOAD[k]); Object.keys(RS).forEach(k => delete RS[k]);
  LOAD.fy = () => loadFY(tok, mode);
  LOAD.bc = () => loadBC(tok, mode);
  if (S.user) { const f = () => loadUser(tok, mode); LOAD.pl = LOAD.pa = LOAD.dr = f; LOAD.rw = () => loadRW(tok, mode); }
  STD.forEach(r => LOAD[r.id] = () => pagedRow(r.id, tok, stdFetch(mode, r.v(mode)), doneMsg()));
  LOAD.gx = () => loadGenre(tok, mode);
  $$("[data-row]").forEach(e => rowSeen.observe(e));
}
const nouns = mode => _(MODES[mode].noun);
function stdFetch(mode, vars) { const M = MODES[mode]; return async p => { const [d, sm] = await Promise.all([gql(QM, { t: M.t, f: M.f, ad: false, ...vars, p }), softMap(M.t)]), pg = pageOf(d); return { list: pg.media.map(mk).filter(m => !finished(sm, m)), hasNext: pg.hasNext }; }; }
const doneMsg = () => (S.user ? _`You've finished everything here. Impressive.` : _`Nothing here right now.`);
function loadGenre(tok, mode) { const g = genres().includes(S.gx) ? S.gx : "Romance"; return pagedRow("gx", tok, stdFetch(mode, { sort: ["POPULARITY_DESC"], g, ad: g === ADULT }), _`Nothing finished found for ${_(g)}.`); }
async function loadUser(tok, mode) {
  const ids = ["pl", "pa", "dr"], u = S.user, t = MODES[mode].t; ids.forEach(id => setShelf(id, skel(8)));
  try {
    const d = await gql(QU, { u, t }, { ttl: 5 * MIN, pri: 4 });
    if (tok !== homeTok) return;
    const seen = new Set(), ents = [];
    ((d.MediaListCollection && d.MediaListCollection.lists) || []).forEach(l => (l.entries || []).forEach(e => {
      const m = e.media; if (!okMedia(m)) return;
      const it = mk(m), k = key(it); if (seen.has(k) || modeOf(it) !== mode) return; seen.add(k); ents.push({ e, it });
    }));
    const at = e => (!e.progress ? _`not started` : mode === "ANIME" ? _`stopped at episode ${e.progress}` : _`stopped at chapter ${e.progress}`);
    const pick = (st, sort, note) => ents.filter(x => x.e.status === st).sort(sort).slice(0, 80).map(x => ({ ...x.it, note: note(x.e) }));
    const oldest = (a, b) => (a.e.updatedAt || 0) - (b.e.updatedAt || 0);
    fillShelf("pl", pick("PLANNING", oldest, e => (e.updatedAt ? _`Planned since ${dMonth(e.updatedAt * 1000)}` : _`Planning`)), _`Nothing finished is waiting in your Planning list.`);
    fillShelf("pa", pick("PAUSED", oldest, at), _`Nothing paused.`);
    fillShelf("dr", pick("DROPPED", (a, b) => (b.it.score || 0) - (a.it.score || 0), at), _`Nothing dropped.`);
  } catch (e) { if (tok === homeTok) { const msg = userErr(e); ids.forEach(id => setShelf(id, errHTML(msg, id), true)); } }
}
async function loadRW(tok, mode) {
  const M = MODES[mode], sub = $("#sub-rw"); setShelf("rw", skel(8));
  try {
    const d = await gql(QC, { u: S.user, t: M.t }, { ttl: HOUR, pri: 5 }); if (tok !== homeTok) return;
    const seen = new Set(), all = [];
    ((d.MediaListCollection && d.MediaListCollection.lists) || []).forEach(l => (l.entries || []).forEach(e => {
      if (!okMedia(e.media)) return;
      const it = mk(e.media), k = key(it); if (seen.has(k) || modeOf(it) !== mode) return; seen.add(k);
      const y = e.completedAt && e.completedAt.year;
      all.push({ ...it, note: [e.score ? _`You gave it ${+(e.score / 10).toFixed(1)}` : "", y ? _`finished in ${y}` : ""].filter(Boolean).join(_(", ")), _s: e.score || 0, _u: e.updatedAt || 0 });
    }));
    all.sort((a, b) => b._s - a._s || b._u - a._u);
    if (sub) sub.textContent = all.length > 60 ? _`Your 60 highest rated. Search to find the rest.` : all.length ? _`Your highest rated first` : "";
    fillShelf("rw", all.slice(0, 60), _`Nothing completed on your AniList yet.`);
  } catch (e) { if (tok === homeTok) setShelf("rw", errHTML(userErr(e), "rw"), true); }
}
function fyGenres(mode) {
  const k = { ANIME: "a", MANGA: "m", NOVEL: "n" }[mode], w = {};
  items().forEach(i => (i.genres || []).filter(g => g !== ADULT).forEach(g => w[g] = (w[g] || 0) + (kind(i) === k ? 2 : 1)));
  return { w, top: Object.entries(w).sort((a, b) => b[1] - a[1] || a[0].localeCompare(b[0])).slice(0, 6).map(x => x[0]) };
}
const fyKey = mode => mode + "|" + fyGenres(mode).top.slice(0, 3).join(",") + "|" + S.user;
function loadFY(tok, mode) {
  const { w, top } = fyGenres(mode), sub = $("#sub-fy"), btn = $("[data-refresh=fy]"); fySig = fyKey(mode);
  if (btn) btn.hidden = !top.length;
  if (!top.length) { if (sub) sub.textContent = ""; RS.fy = null; return fillShelf("fy", [], items().length ? _`Your list doesn't have genre info yet. It loads in a moment.` : _`Add a few titles, and suggestions that match them show up here.`); }
  const n = Math.min(2, top.length), rot = top.length > 2 ? fyShift % top.length : 0, use = Array.from({ length: n }, (x, i) => top[(rot + i) % top.length]), start = Math.floor(fyShift / Math.max(1, top.length - 1));
  if (sub) sub.textContent = _`Based on ${use.map(g => _(g)).join(_(", "))}`;
  const M = MODES[mode];
  return pagedRow("fy", tok, async p => {
    let mapOK = !!S.user;
    const [sm, ...ds] = await Promise.all([S.user ? statusMap(M.t).catch(() => { mapOK = false; return new Map(); }) : Promise.resolve(new Map()), ...use.map(g => gql(QS, { t: M.t, f: M.f, g, p: p + start }))]);
    const pool = new Map(); let more = false; ds.forEach(d => { const pg = pageOf(d); more = more || pg.hasNext; pg.media.forEach(m => pool.set(m.id, m)); });
    const ok = m => {
      const st = sm.get(m.type + m.id); if (st && st !== "PLANNING") return false;
      const pre = ((m.relations && m.relations.edges) || []).filter(e => (e.relationType === "PREQUEL" || e.relationType === "PARENT") && e.node).map(e => e.node.type + e.node.id);
      if (!pre.length) return true; if (!mapOK) return false;
      return pre.some(k => { const v = sm.get(k); return v === "COMPLETED" || v === "REPEATING"; });
    };
    const list = [...pool.values()].filter(m => ok(m) && okMedia(m)).map(mk).filter(m => inList(key(m)) < 0).map(m => { const sh = m.genres.filter(g => w[g]).sort((a, b) => w[b] - w[a]); return { ...m, note: sh.slice(0, 2).map(g => _(g)).join(_(", ")), _s: sh.reduce((a, g) => a + w[g], 0) + (m.score || 0) / 20 }; }).sort((a, b) => (fySeen.has(key(a)) - fySeen.has(key(b))) || b._s - a._s);
    return { list, hasNext: more };
  }, _`No new suggestions here. Try New picks or another type.`);
}
const bcSources = mode => items().filter(i => modeOf(i) === mode).slice().reverse();
const bcKey = mode => { const c = bcSources(mode); return mode + "|" + (c.length ? key(c[bcIdx % c.length]) : ""); };
function loadBC(tok, mode) {
  const c = bcSources(mode), btn = $("[data-refresh=bc]"), ttl = $("#ttl-bc"), sub = $("#sub-bc"); bcSig = bcKey(mode);
  if (btn) btn.hidden = c.length < 2;
  if (!c.length) { if (ttl) ttl.textContent = _`Because you added a title`; if (sub) sub.textContent = ""; RS.bc = null; return fillShelf("bc", [], _`Add something here and AniList's recommendations for it show up.`); }
  const src = c[bcIdx % c.length], M = MODES[mode];
  if (ttl) ttl.textContent = _`Because you added ${src.title}`; if (sub) sub.textContent = _`Recommended by AniList users`;
  return pagedRow("bc", tok, async p => {
    const [d, sm] = await Promise.all([gql(QR, { id: src.id, p }), softMap(M.t)]), r = d.Media && d.Media.recommendations;
    const list = ((r && r.nodes) || []).map(n => n.mediaRecommendation).filter(okMedia).map(mk).filter(m => modeOf(m) === mode && !finished(sm, m) && inList(key(m)) < 0);
    return { list, hasNext: !!(r && r.pageInfo && r.pageInfo.hasNextPage) };
  }, _`AniList has no more finished recommendations for ${src.title}.`);
}
let fyT = 0;
function queueFY() {
  clearTimeout(fyT); fyT = setTimeout(() => {
    if (loaded.has("fy") && LOAD.fy && fyKey(S.mode) !== fySig) { fyShift = 0; fySeen = new Set(); LOAD.fy(); }
    if (loaded.has("bc") && LOAD.bc && bcKey(S.mode) !== bcSig) { bcIdx = 0; LOAD.bc(); }
  }, 1200);
}

let sCtl = null, sDeb = 0, lastQ = "";
async function runSearch() {
  const q = $("#q").value.trim(), mode = S.mode, M = MODES[mode]; lastQ = q;
  if (sCtl) sCtl.abort();
  $("#rows").hidden = !!q; $("#res").hidden = !q; $("#hello").classList.toggle("away", !!q);
  if (!q) { requestAnimationFrame(() => $$(".shelf").forEach(s => updArrows(s.id.slice(3)))); return; }
  const ctl = sCtl = new AbortController();
  $("#rtitle").textContent = _`Results for “${q}”`; $("#rsub").textContent = ""; $("#results").innerHTML = skel(10);
  try {
    const [d, sm] = await Promise.all([gql(QM, { s: q, t: M.t, f: M.f, sort: ["SEARCH_MATCH"], ad: S.adult ? undefined : false }, { signal: ctl.signal, pri: 0 }), softMap(M.t)]);
    if (ctl.signal.aborted) return;
    const all = ((d.Page && d.Page.media) || []).map(mk), list = all.filter(m => !finished(sm, m)), fin = all.filter(m => finished(sm, m));
    $("#rsub").textContent = list.length ? _n(list.length, "{0} found", "{0} found") : "";
    const again = fin.length ? `<h3 class="again">${mode === "ANIME" ? _`Already watched. Add one to rewatch it.` : _`Already read. Add one to reread it.`}</h3>${fin.map(card).join("")}` : "";
    $("#results").innerHTML = list.length || fin.length ? list.map(card).join("") + again : `<div class="msg">${esc(_`Nothing finished matches “${q}”. Try a different spelling, the Japanese title, or another type.`)}</div>`;
    syncAdd($("#results"));
  } catch (e) { if (e.name === "AbortError" || ctl.signal.aborted) return; $("#results").innerHTML = errHTML(e.message, "search"); }
}
function syncTabs() { $$("#tabs [data-mode]").forEach(b => b.setAttribute("aria-pressed", String(b.dataset.mode === S.mode))); $("#q").placeholder = _(`Search ${MODES[S.mode].noun}`); }
