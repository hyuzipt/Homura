"use strict";

let sheetTok = 0;
function syncLock() { document.documentElement.classList.toggle("lock", dlg.open || drawerOpen); }
function openSheet(html, cls = "") {
  sheetTok++; const s = $("#sheet"); s.className = "sheet " + cls; s.onclick = null; s.innerHTML = html;
  if (!dlg.open) dlg.showModal();
  s.scrollTop = 0; syncLock(); placeToast(); return sheetTok;
}
function closeSheet() { if (dlg.open) dlg.close(); }
dlg.addEventListener("close", () => { sheetTok++; syncLock(); placeToast(); });
$("#dwrap").addEventListener("mousedown", e => { if (e.target.id === "dwrap") closeSheet(); });
const shd = (title, sub = "") => `<div class="shd"><div><h2>${esc(title)}</h2>${sub ? `<p>${esc(sub)}</p>` : ""}</div><button type="button" class="ib bare" data-close aria-label="${_`Close`}">${ic("x")}</button></div>`;
const focusSoon = sel => setTimeout(() => { const el = $(sel); if (el) { el.focus(); if (el.select) el.select(); } }, 40);
const seg = (id, attr, opts, cur) => `<div class="seg" id="${id}" role="group">${opts.map(([v, l]) => `<button type="button" data-${attr}="${v}" aria-pressed="${v === cur}">${esc(l)}</button>`).join("")}</div>`;
function onSeg(id, fn) { $$(`#${id} button`).forEach(b => b.onclick = () => { $$(`#${id} button`).forEach(x => x.setAttribute("aria-pressed", String(x === b))); fn(Object.values(b.dataset)[0]); }); }

const plain = h => { const d = new DOMParser().parseFromString(String(h || "").replace(/<br\s*\/?>/gi, "\n"), "text/html"); return (d.body.textContent || "").replace(/\n{3,}/g, "\n\n").trim(); };
const rwBtn = it => (it.rw ? (kind(it) === "a" ? _`Don't count as a rewatch` : _`Don't count as a reread`) : kind(it) === "a" ? _`Make it a rewatch` : _`Make it a reread`);
function detailActions(m) {
  const k = esc(key(m)), on = inList(key(m)) > -1 && !sealed();
  return `<button type="button" class="btn wide" data-add="${k}"></button>${inList(key(m)) > -1 && stateOf(items()[inList(key(m))]) === "open" ? `<button type="button" class="btn" data-prio="${k}">${ic("flag")}${prioText(key(m))}</button>` : ""}${on && (seenBefore(key(m)) || items()[inList(key(m))].rw) ? `<button type="button" class="btn" data-rw="${k}">${ic("refresh")}${rwBtn(items()[inList(key(m))])}</button>` : ""}${on ? `<button type="button" class="btn" data-time="${k}">${ic("clock")}${_`Adjust time`}</button>` : ""}<a class="lk" href="${esc(m.url)}" target="_blank" rel="noopener">${_`Open on AniList`}</a>`;
}
function refreshDetail() { const a = $("#sheet #dact"); if (!a || !dlg.open) return; const m = find(a.dataset.k); if (!m) return; a.innerHTML = detailActions(m); syncAdd(a); }
function openDetails(k) {
  const m = find(k); if (!m) return;
  const x = mins(m), f = doneFrac(m), fact = (l, v) => `<div><dt>${l}</dt><dd>${esc(v)}</dd></div>`;
  const others = [m.te, m.tr, m.tn].filter((v, i, a) => v && v !== m.title && a.indexOf(v) === i);
  const tk = openSheet(`<div class="det"><div class="dcov"${tint(m)}>${coverImg(m, false)}</div><div><button type="button" class="ib bare dclose" data-close aria-label="${_`Close`}">${ic("x")}</button>
      <h2 class="dt">${esc(m.title)}</h2><p class="dsub">${esc(others.join(" / "))}</p><p class="dsub" id="dsub">&nbsp;</p>
      <dl class="facts">${fact(_`Type`, fmtLabel(m) + adultTag(m))}${fact(_`Length`, lenTxt(m) || _`Unknown`)}${fact(f > 0 && f < 1 ? _`Time left` : _`Time`, !x ? _`Unknown` : f >= 1 ? _`Done` : hm(minsLeft(m)))}${fact(_`Score`, m.score ? (m.score / 10).toFixed(1) : _`None`)}</dl>
      ${m.genres && m.genres.length ? `<p class="genres">${esc(m.genres.map(g => _(g)).join(_(", ")))}</p>` : ""}
      <div class="sact" id="dact" data-k="${esc(k)}">${detailActions(m)}</div></div></div>
  <p class="desc short" id="ddesc">${_`Loading the synopsis…`}</p><button type="button" class="lk" id="dmore" hidden>${_`Read the full synopsis`}</button><div id="drel"></div>`, "wide");
  syncAdd($("#dact"));
  $("#dmore").onclick = () => { const d = $("#ddesc"); d.classList.toggle("open"); $("#dmore").textContent = d.classList.contains("open") ? _`Show less` : _`Read the full synopsis`; };
  gql(QD, { id: m.id }, { pri: 0, ttl: 7 * DAY }).then(d => {
    if (tk !== sheetTok) return;
    const x = d.Media || {}, el = $("#ddesc");
    const by = m.type === "ANIME" ? ((x.studios && x.studios.nodes) || []).map(s => s.name) : ((x.staff && x.staff.edges) || []).filter(e => /story|art|original/i.test(e.role || "")).map(e => e.node && e.node.name && e.node.name.full).filter(Boolean);
    $("#dsub").textContent = [x.startDate && x.startDate.year, [...new Set(by)].slice(0, 2).join(" & ")].filter(Boolean).join(_(", "));
    el.textContent = plain(x.description) || _`AniList has no synopsis for this one.`; el.classList.remove("short");
    requestAnimationFrame(() => { if (el.scrollHeight <= el.clientHeight + 4) el.classList.add("short"); else $("#dmore").hidden = false; });
    renderRelations(m, (x.relations && x.relations.edges) || []);
  }).catch(e => { if (tk === sheetTok) $("#ddesc").textContent = _`Couldn't load the synopsis. The rest of this panel still works.`; });
}
const REL = { PREQUEL: "Prequel", PARENT: "Main story", SEQUEL: "Sequel", SIDE_STORY: "Side story", SPIN_OFF: "Spin-off", SOURCE: "Original source", ADAPTATION: "Adaptation", ALTERNATIVE: "Alternative version" };
const RORD = Object.keys(REL);
function renderRelations(m, edges) {
  const box = $("#drel"); if (!box) return;
  const rows = edges.filter(e => e && e.node && REL[e.relationType] && (S.adult || !e.node.isAdult) && (e.node.type === "ANIME" || e.node.type === "MANGA"))
    .sort((a, b) => RORD.indexOf(a.relationType) - RORD.indexOf(b.relationType)).map(e => ({ rel: e.relationType, raw: e.node, it: mk(e.node) }));
  if (!rows.length) return void (box.innerHTML = "");
  const series = rows.filter(r => ["PREQUEL", "SEQUEL", "PARENT"].includes(r.rel) && okMedia(r.raw) && !alDone.has(key(r.it))).map(r => key(r.it));
  if ((!m.status || okMedia(m)) && !alDone.has(key(m))) series.unshift(key(m));
  const addable = series.filter(k => inList(k) < 0);
  box.innerHTML = `<div class="relh"><h3>${_`Prequels, sequels and more`}</h3>${addable.length > 1 && !sealed() ? `<button type="button" class="btn sm" data-addall="${esc(series.join(","))}">${_`Add the whole series (${addable.length})`}</button>` : ""}</div><div class="rel">${rows.map(({ rel, raw, it }) => {
    const k = esc(key(it));
    const end = !okMedia(raw) ? `<span class="na">${raw.status === "NOT_YET_RELEASED" ? _`Not out yet` : _`Still releasing`}</span>` : `<button type="button" class="add" data-add="${k}"></button>`;
    return `<div class="ri"><button type="button" class="th" data-open="${k}" tabindex="-1" aria-hidden="true"${tint(it)}>${coverImg(it)}</button><div><button type="button" class="rt" data-open="${k}">${esc(it.title)}</button><small>${esc([_(REL[rel]), left(it), okMedia(raw) && mins(it) ? hm(mins(it)) : "", alDone.has(key(it)) ? _`Completed` : ""].filter(Boolean).join(_(", ")))}</small></div>${end}</div>`;
  }).join("")}</div>`;
  syncAdd(box);
}

function openTime(k) {
  if (sealed()) return sealedToast();
  const it = items().find(i => key(i) === k); if (!it) return;
  const e = est(it);
  openSheet(`${shd(_`Adjust time`, it.title)}<p>${e.m ? _`The estimate is ${hm(e.m)}: ${e.why}.` : _`There's no estimate for this one.`} ${_`If it runs longer or shorter for you, set your own total.`}</p>
  <label class="field"><span>${_`Your total, in hours`}</span><input id="ovh" type="number" inputmode="decimal" min="0.1" max="10000" step="0.5" value="${it.ov ? +(it.ov / 60).toFixed(1) : ""}" placeholder="${e.m ? +(e.m / 60).toFixed(1) : "12"}"></label><p class="err" id="overr"></p>
  <div class="sact"><button type="button" class="btn primary" id="ovs">${_`Save time`}</button>${it.ov ? `<button type="button" class="btn" id="ovr">${_`Go back to the estimate`}</button>` : ""}</div>`);
  const go = () => { const v = parseFloat($("#ovh").value); if (!(v > 0 && v <= 10000)) return void ($("#overr").textContent = _`Enter a number of hours between 0.1 and 10,000.`); it.ov = Math.max(1, Math.round(v * 60)); touch(); closeSheet(); toast(_`Time saved for ${it.title}.`); };
  $("#ovs").onclick = go; $("#ovh").onkeydown = ev => { if (ev.key === "Enter") go(); };
  if ($("#ovr")) $("#ovr").onclick = () => { delete it.ov; touch(); closeSheet(); toast(_`${it.title} uses the estimate again.`); };
  focusSoon("#ovh");
}
function openPace() {
  const show = () => {
    const T = tally(), [ps, wpm] = spd(), row = (l, k) => (T.c[k] ? `<tr><td>${l} (${T.c[k]})</td><td>${hm(T.t[k])}</td></tr>` : "");
    $("#pbrk").innerHTML = `<table class="tbl">${row(_`Anime`, "a")}${row(_`Manga`, "m")}${row(_`Light novels`, "n")}${T.u ? `<tr><td>${_`Length unknown`}</td><td>${T.u}</td></tr>` : ""}<tr><td>${_`Total`}</td><td>${T.all ? hm(T.all) : "?"}</td></tr></table>`;
    $("#pexp").textContent = _`Anime uses AniList's episode count and runtime. Manga counts about ${PV} pages a volume (or 19 a chapter) at ${ps} seconds a page. Webtoons count about ${WT} minutes a chapter. Light novels count about 60,000 words a volume at ${wpm} words a minute.`;
    $("#pcus").hidden = S.spd !== "custom";
  };
  const n = (id, l, min, max, step, v) => `<label class="field"><span>${l}</span><input id="${id}" type="number" inputmode="decimal" min="${min}" max="${max}" step="${step}" value="${v}"></label>`;
  openSheet(`${shd(_`How long this will take`, _`The numbers update as you change these.`)}<div class="two">${n("hpd", _`Hours a day`, .25, 24, .25, S.hpd)}<label class="field"><span>${_`Reading speed`}</span><select id="spd">${[["slow", _`Slow`], ["avg", _`Average`], ["fast", _`Fast`], ["custom", _`Custom`]].map(([v, l]) => `<option value="${v}"${S.spd === v ? " selected" : ""}>${l}</option>`).join("")}</select></label></div><div class="two" id="pcus">${n("pgs", _`Seconds per manga page`, 3, 120, 1, spd()[0])}${n("wpm", _`Words per minute`, 60, 1200, 10, spd()[1])}</div><div id="pbrk"></div><p class="small" id="pexp"></p>`);
  show();
  const upd = () => { save(); renderPledge(); renderHello(); show(); }, bind = (id, lo, hi) => $("#" + id).oninput = e => { const v = parseFloat(e.target.value); if (v >= lo && v <= hi) { S[id] = v; upd(); } };
  bind("hpd", .25, 24); bind("pgs", 3, 120); bind("wpm", 60, 1200);
  $("#spd").onchange = e => { const c = spd(); S.spd = e.target.value; if (S.spd === "custom") { S.pgs = c[0]; S.wpm = c[1]; $("#pgs").value = c[0]; $("#wpm").value = c[1]; } upd(); };
}

function nameSheet(title, init, btn, cb, ex) {
  openSheet(`${shd(title)}<label class="field"><span>${_`List name`}</span><input id="ln" maxlength="40" value="${esc(init)}" autocomplete="off"></label><p class="err" id="lerr"></p><div class="sact"><button type="button" class="btn primary" id="lok">${esc(btn)}</button><button type="button" class="lk" id="lback">${_`Cancel`}</button></div>`);
  const go = () => { const n = $("#ln").value.trim(); if (!n) return void ($("#lerr").textContent = _`Give the list a name.`); if (taken(S.lists, n, ex)) return void ($("#lerr").textContent = _`You already have a list with that name.`); cb(n.slice(0, 40)); };
  $("#lok").onclick = go; $("#ln").onkeydown = e => { if (e.key === "Enter") go(); }; $("#lback").onclick = openLists; focusSoon("#ln");
}
function openLists() {
  const b = (a, l, icon, name, cls = "") => `<button type="button" class="ib bare ${cls}" data-${a}="${esc(l.id)}" aria-label="${esc(name)}" title="${esc(name)}">${ic(icon)}</button>`;
  const rows = S.lists.slice().sort((a, c) => c.updated - a.updated).map(l => `<li class="li${l.id === S.cur ? " cur" : ""}"><button type="button" class="lio" data-pick="${esc(l.id)}"><b>${esc(l.name)}</b><span>${esc([_n(l.items.length, "{0} title", "{0} titles"), l.sealed ? _`locked ${dFull(l.sealed)}` : _`edited ${dFull(l.updated)}`, l.id === S.cur ? _`open now` : ""].filter(Boolean).join(_(", ")))}</span></button>${l.sealed ? "" : b("ren", l, "pen", _`Rename`)}${b("dupl", l, "copy", _`Duplicate`)}${l.sealed ? "" : b("del", l, "trash", _`Delete`, "danger")}</li>`).join("");
  openSheet(`${shd(_`Your lists`, _`Lists save by themselves in this browser.`)}<ul class="lists">${rows}</ul><div class="sact"><button type="button" class="btn primary" id="lnew">${ic("plus")}${_`New list`}</button></div>`);
  $("#lnew").onclick = () => nameSheet(_`New list`, uniq(_`My resolution`), _`Create list`, n => { const l = newList(n); S.lists.push(l); closeSheet(); switchTo(l.id); toast(_`Created “${n}”.`); });
  $("#sheet").onclick = e => {
    const t = e.target.closest("[data-pick],[data-ren],[data-dupl],[data-del]"); if (!t) return;
    const d = t.dataset, id = d.pick || d.ren || d.dupl || d.del, l = S.lists.find(x => x.id === id); if (!l) return;
    if (d.pick) { closeSheet(); if (l.id !== S.cur) { switchTo(l.id); toast(_`Opened “${l.name}”.`); } return; }
    if (d.dupl) { const c = newList(uniq(l.name + " 2"), l.items.map(i => ({ ...i }))); S.lists.push(c); closeSheet(); switchTo(c.id); return toast(_`Made a copy you can edit, called “${c.name}”.`); }
    if (l.sealed) return;
    if (d.ren) return nameSheet(_`Rename list`, l.name, _`Rename`, n => { l.name = n; l.updated = Date.now(); save(); renderPledge(); openLists(); toast(_`Renamed to “${n}”.`); }, l.id);
    if (!t.classList.contains("armed")) { t.classList.add("armed"); t.textContent = _`Delete?`; return; }
    const idx = S.lists.indexOf(l), wasCur = l.id === S.cur; S.lists.splice(idx, 1);
    let added = null; if (!S.lists.length) { added = newList(_`My resolution`); S.lists.push(added); }
    if (wasCur) S.cur = S.lists.slice().sort((a, c) => c.updated - a.updated)[0].id;
    save(); lastKeys = new Set(); afterChange(); openLists();
    toast(_`Deleted “${l.name}”.`, { action: _`Undo`, fn: () => { if (S.lists.some(x => x.id === l.id)) return; if (added && !added.items.length) S.lists = S.lists.filter(x => x !== added); S.lists.splice(Math.min(idx, S.lists.length), 0, l); if (wasCur) S.cur = l.id; save(); lastKeys = new Set(); afterChange(); if (dlg.open) openLists(); } });
  };
}
function openSeal() {
  if (sealed() || items().length < GOAL) return;
  openSheet(`${shd(_`Lock this list`)}<p>${_`This locks these ${items().length} titles for good. You can't add, remove or delete them afterwards. You can still make images, or duplicate it into a list you can edit.`}</p><div class="sact"><button type="button" class="btn primary" id="sok">${_`Lock list`}</button><button type="button" class="lk" data-close>${_`Not yet`}</button></div>`);
  $("#sok").onclick = () => { const L = cur(); L.sealed = L.updated = Date.now(); save(); closeSheet(); afterChange(); toast(_`Locked. Good luck.`); };
}

const DROPS = { dropped: "Count as dropped", completed: "Count as completed", hidden: "Hide them", open: "Don't count" };
const DROP_HELP = { dropped: "They count as tried, and get a “Dropped” mark on the image.", completed: "They count as done, with the same check as finished titles.", hidden: "They stay in your list, but not in the image, the counts or the time.", open: "They still count as not done, until you finish them." };
function openSettings(focusName) {
  const f = (l, h, help = "") => `<div class="field"><span>${l}</span>${h}${help}</div>`;
  openSheet(`${shd(_`Settings`)}
  <div class="two"><label class="field"><span>${_`Your name`}</span><input id="sn" maxlength="24" value="${esc(S.name)}" placeholder="${_`Optional`}" autocomplete="off"></label><label class="field"><span>${_`Year`}</span><input id="sy" type="number" min="2000" max="2100" value="${S.year}"></label></div>
  ${f(_`Site language`, seg("lng", "v", Object.entries(LANGS), lang()))}
  ${f(_`Show titles in`, seg("ttl", "v", Object.entries(TITLES).map(([v, l]) => [v, _(l)]), S.tl), `<small>${_`If AniList doesn't have a title in that form, another one is shown.`}</small>`)}
  ${f(_`Appearance`, seg("thm", "v", [["system", _`Match device`], ["light", _`Light`], ["dark", _`Dark`]], S.theme))}
  ${f(_`Accent color`, `<div class="inks" id="inks">${INKS.map((c, i) => `<button type="button" class="sw" data-ink="${i}" style="background:${c[1]}" aria-label="${_(c[0])}" aria-pressed="${S.ink === i}"></button>`).join("")}<label class="sw swc" title="${_`Pick any color`}" aria-pressed="${S.ink < 0}">${ic("drop")}<input type="color" id="cc" value="${esc(S.custom)}" aria-label="${_`Pick any color`}"></label></div>`, `<small>${_`Used for buttons, checks and the image.`}</small>`)}
  ${f(_`Titles you dropped on AniList`, seg("dropm", "v", Object.entries(DROPS).map(([v, l]) => [v, _(l)]), S.dropMode), `<small id="dmhelp"></small>`)}
  <div class="field"><label class="chk"><input type="checkbox" id="adult"${S.adult ? " checked" : ""}> ${_`Show 18+ titles`}</label><small>${_`Only turn this on if you're 18 or older. They show up in search, your AniList rows and their own genre.`}</small></div>
  <div class="field"><label class="chk"><input type="checkbox" id="blur"${S.blur ? " checked" : ""}> ${_`Blur 18+ covers`}</label><small>${_`Only on the site. The image has its own option when you make it.`}</small></div>
  <h3 class="sub2">${_`Saving and backup`}</h3><p class="small">${storageNote()}</p>
  <div class="sact"><button type="button" class="btn sm" id="bex">${_`Save backup file`}</button><button type="button" class="btn sm" id="bim">${_`Load backup file`}</button><input type="file" id="bfile" accept="application/json,.json" hidden></div>
  <p class="small">${_`A backup has all your lists and settings, but never your AniList login.`}</p>
  <div class="sact foot"><button type="button" class="lk" id="cclr">${_`Clear saved AniList data`}</button><button type="button" class="lk danger" id="sclr"${sealed() || !items().length ? " disabled" : ""}>${esc(_`Empty “${cur().name}”`)}</button></div><p class="credit">${credit()}</p>`);
  $("#sn").oninput = e => { S.name = e.target.value.trim().slice(0, 24); save(); renderHead(); renderPledge(); };
  $("#sy").oninput = e => { const y = parseInt(e.target.value, 10); if (y >= 2000 && y <= 2100) { S.year = y; save(); renderHead(); renderPledge(); renderHello(); } };
  $("#sy").onblur = e => { e.target.value = S.year; };
  onSeg("lng", v => { S.lang = v; save(); relabel(); openSettings(); });
  onSeg("ttl", v => { S.tl = v; save(); relabel(); });
  onSeg("thm", v => { S.theme = v; save(); applyTheme(); });
  const dm = () => $("#dmhelp").textContent = _(DROP_HELP[S.dropMode]) + (S.user ? "" : " " + _`This needs AniList connected.`); dm();
  onSeg("dropm", v => { S.dropMode = v; save(); dm(); afterChange(); });
  $("#blur").onchange = e => { S.blur = e.target.checked; save(); applyTheme(); };
  $("#adult").onchange = e => { S.adult = e.target.checked; save(); renderDiscover(); if (lastQ) runSearch(); syncAdd(); };
  const syncInk = () => $$("#inks .sw").forEach(b => b.setAttribute("aria-pressed", String(b.dataset.ink !== undefined ? +b.dataset.ink === S.ink : S.ink < 0)));
  $$("#inks [data-ink]").forEach(b => b.onclick = () => { S.ink = +b.dataset.ink; save(); applyTheme(); syncInk(); });
  $("#cc").oninput = e => { S.custom = e.target.value; S.ink = -1; save(); applyTheme(); syncInk(); };
  $("#bex").onclick = exportBackup; $("#bim").onclick = () => $("#bfile").click();
  $("#bfile").onchange = e => { const x = e.target.files && e.target.files[0]; e.target.value = ""; if (x) importBackup(x); };
  $("#cclr").onclick = async () => { await store.clear(); mem.clear(); ucache.clear(); toast(_`Cleared. Everything loads fresh from now on.`); renderDiscover(); syncAniList(true); };
  $("#sclr").onclick = e => {
    const b = e.currentTarget; if (sealed()) return sealedToast();
    if (!b.dataset.armed) { b.dataset.armed = "1"; b.textContent = _`Press again to remove all ${items().length} titles`; return; }
    const L = cur(), old = L.items.slice(); L.items = []; L.updated = Date.now(); save(); lastKeys = new Set(); afterChange(); closeSheet();
    toast(_`Emptied “${L.name}”.`, { action: _`Undo`, fn: () => { if (L.sealed || L.items.length) return; L.items = old; save(); afterChange(); } });
  };
  if (focusName) focusSoon("#sn");
}
function relabel() { translatePage(); retitle(); renderHead(); syncTabs(); renderDiscover(); if (lastQ) runSearch(); netChanged(); afterChange(); }

function exportBackup() {
  const { token, tokenExp, ...safe } = S;
  saveBlob(new Blob([JSON.stringify({ ...safe, exported: new Date().toISOString() }, null, 2)], { type: "application/json" }), `resolution-backup-${new Date().toISOString().slice(0, 10)}.json`);
  toast(_`Backup saved.`);
}
function swapState(next) { S = next; save(); ucache.clear(); resetAL(); clearALErr(); refreshAll(); enrich(); }
function importBackup(file) {
  file.text().then(txt => {
    let raw; try { raw = JSON.parse(txt); } catch (e) { throw new Error(_`That file isn't a valid backup.`); }
    const src = raw && raw.v === 2 ? raw : raw && typeof raw === "object" && Array.isArray(raw.items) ? migrate(raw) : null;
    if (!src || !Array.isArray(src.lists) || !src.lists.length) throw new Error(_`That file doesn't have any lists in it.`);
    const B = normalize(src), titles = B.lists.reduce((a, l) => a + l.items.length, 0);
    openSheet(`${shd(_`Load backup`, file.name)}<p>${esc(_n(B.lists.length, "{0} list", "{0} lists") + _(", ") + _n(titles, "{0} title", "{0} titles") + (raw.exported ? _(", ") + _`saved ${dFull(raw.exported)}` : ""))}</p>
    <div class="sact"><button type="button" class="btn primary" id="brep">${_`Replace everything`}</button><button type="button" class="btn" id="badd">${_`Only add its lists`}</button></div><p class="small">${_`Replacing swaps your lists and settings for the ones in the backup. Adding keeps what you have and puts the backup's lists next to yours.`}</p>`);
    $("#brep").onclick = () => {
      const prev = JSON.stringify(S);
      if (loggedIn() && (!B.user || B.user.toLowerCase() === S.user.toLowerCase())) { B.token = S.token; B.tokenExp = S.tokenExp; B.alId = S.alId; B.user = S.user; }
      swapState(B); closeSheet(); toast(_`Backup loaded.`, { action: _`Undo`, fn: () => swapState(normalize(JSON.parse(prev))) });
    };
    $("#badd").onclick = () => {
      let c = 0; B.lists.forEach(l => { if (!l.items.length) return; l.id = uid(); l.name = uniq(l.name); S.lists.push(l); c++; });
      closeSheet(); if (!c) return toast(_`Every list in that backup is empty.`, { kind: "bad" });
      save(); retitle(); renderPledge(); enrich(); toast(_n(c, "Added {0} list. Open it from your lists.", "Added {0} lists. Open them from your lists."));
    };
  }).catch(e => toast(e.message || _`Couldn't read that file.`, { kind: "bad" }));
}
function storageNote() {
  if (!lsOK && !idbOK) return `<b>${_`This browser isn't keeping your data.`}</b> ${_`Save a backup file before closing the page.`}`;
  return _`Everything saves by itself in this browser.` + (S.saved ? " " + _`Last saved ${dStamp(S.saved)}.` : "") + " " + _`Clearing your browser data also clears this, so keep a backup file.`;
}
