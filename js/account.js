"use strict";

const PIN = "https://anilist.co/api/v2/oauth/pin", AUTH = "https://anilist.co/api/v2/oauth/authorize";
const siteLogin = () => /^\d+$/.test(CONFIG.anilistClientId) && location.protocol.startsWith("http");
const QVIEW = `query{Viewer{id name avatar{medium} mediaListOptions{animeList{customLists} mangaList{customLists}}}}`;
const QENT = `query($id:Int,$t:MediaType,$c:Int){MediaListCollection(userId:$id,type:$t,chunk:$c,perChunk:500){hasNextChunk lists{entries{id mediaId status notes customLists}}}}`;
const MSAVE = `mutation($mediaId:Int,$status:MediaListStatus,$notes:String,$customLists:[String]){SaveMediaListEntry(mediaId:$mediaId,status:$status,notes:$notes,customLists:$customLists){id notes customLists}}`;
const MLISTS = `mutation($a:MediaListOptionsInput,$m:MediaListOptionsInput){UpdateUser(animeListOptions:$a,mangaListOptions:$m){id}}`;
const loggedIn = () => !!(S.token && S.tokenExp > Date.now());
const listName = () => S.listName || `Resolution ${S.year}`;
const tagName = () => S.tag || `#resolution${S.year}`;
const reEsc = x => x.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
const hasTag = (notes, tag) => new RegExp(`(^|\\s)${reEsc(tag)}(?=\\s|$)`, "i").test(notes || "");
const addTag = (notes, tag) => ((notes || "").trim() ? `${(notes || "").replace(/\s+$/, "")} ${tag}` : tag);
const dropTag = (notes, tag) => (notes || "").replace(new RegExp(`(^|\\s)${reEsc(tag)}(?=\\s|$)`, "gi"), " ").replace(/[ \t]{2,}/g, " ").replace(/ +\n/g, "\n").trim();
const enabledLists = e => { const cl = e && e.customLists; if (!cl) return []; return Array.isArray(cl) ? cl.filter(x => x && x.enabled).map(x => x.name) : Object.keys(cl).filter(n => cl[n]); };
const authGql = (q, v) => gql(q, v, { token: S.token, pri: 2 });
const badToken = e => e && (e.status === 401 || /invalid token|unauthori[sz]ed/i.test(e.message || ""));
function logOut(msg) { S.token = ""; S.tokenExp = 0; S.alId = 0; save(); renderPledge(); if (msg) toast(msg, { kind: "bad" }); }

let syncBusy = false, syncT = 0;
function queueAutoSync() { if (!S.autoSync || !loggedIn() || S.syncMode === "off") return; clearTimeout(syncT); syncT = setTimeout(() => syncNow({ quiet: true }), 4000); }
async function syncNow(opt = {}) {
  if (!loggedIn()) { if (!opt.quiet) openUser(); return; }
  const mode = opt.mode || S.syncMode; if (mode === "off" || syncBusy) return;
  syncBusy = true; document.body.classList.add("syncing");
  const prog = t => { const el = $("#syncprog"); if (el) el.textContent = t; };
  try {
    prog(_`Reading your AniList…`);
    const v = (await authGql(QVIEW, {})).Viewer; if (!v) throw new Error(_`AniList didn't return your account.`);
    S.alId = v.id;
    const want = new Set(opt.clear ? [] : items().map(key)), name = listName(), tag = tagName(), its = new Map(items().map(i => [key(i), i])), ent = new Map();
    for (const t of ["ANIME", "MANGA"]) for (let c = 1; c <= 40; c++) { const d = (await authGql(QENT, { id: v.id, t, c })).MediaListCollection; (d.lists || []).forEach(l => (l.entries || []).forEach(e => ent.set(t + e.mediaId, e))); if (!d.hasNextChunk) break; }
    if (mode === "list" && !opt.clear) {
      const lo = v.mediaListOptions || {}, vars = {}, a = (lo.animeList && lo.animeList.customLists) || [], m = (lo.mangaList && lo.mangaList.customLists) || [];
      if ([...want].some(k => k.startsWith("ANIME")) && !a.includes(name)) vars.a = { customLists: [...a, name] };
      if ([...want].some(k => k.startsWith("MANGA")) && !m.includes(name)) vars.m = { customLists: [...m, name] };
      if (vars.a || vars.m) { prog(_`Creating the “${name}” list…`); await authGql(MLISTS, vars); }
    }
    const ops = [];
    want.forEach(k => {
      const e = ent.get(k), id = +k.replace(/^\D+/, "");
      if (mode === "tag") { if (!e) ops.push({ k, v: { mediaId: id, status: "PLANNING", notes: tag }, add: 1 }); else if (!hasTag(e.notes, tag)) ops.push({ k, v: { mediaId: id, notes: addTag(e.notes, tag) }, add: 1 }); }
      else { const en = enabledLists(e); if (!e) ops.push({ k, v: { mediaId: id, status: "PLANNING", customLists: [name] }, add: 1 }); else if (!en.includes(name)) ops.push({ k, v: { mediaId: id, customLists: [...en, name] }, add: 1 }); }
    });
    ent.forEach((e, k) => {
      if (want.has(k)) return;
      if (mode === "tag") { if (hasTag(e.notes, tag)) ops.push({ k, v: { mediaId: e.mediaId, notes: dropTag(e.notes, tag) }, add: 0 }); }
      else { const en = enabledLists(e); if (en.includes(name)) ops.push({ k, v: { mediaId: e.mediaId, customLists: en.filter(n => n !== name) }, add: 0 }); }
    });
    let done = 0, added = 0, removed = 0, failed = 0;
    for (const op of ops) {
      const t = (its.get(op.k) || DB.get(op.k) || {}).title || "…";
      prog(_`Updating ${++done} of ${ops.length}: ${t}`);
      try { await authGql(MSAVE, op.v); op.add ? added++ : removed++; } catch (e) { if (badToken(e)) throw e; failed++; }
      await sleep(250);
    }
    S.lastSync = Date.now(); save();
    const msg = !ops.length ? _`AniList already matches your list.` : opt.clear ? _n(removed, "Removed from {0} title on AniList.", "Removed from {0} titles on AniList.") : [_`Synced to AniList: ${added} added`, removed ? _`${removed} removed` : "", failed ? _`${failed} failed` : ""].filter(Boolean).join(_(", "));
    if (opt.clear && !failed) { S.syncMode = "off"; S.autoSync = false; save(); renderPledge(); if (dlg.open && $("#smode")) openUser(); }
    prog(msg); if (!opt.quiet || ops.length) toast(msg, failed ? { kind: "bad" } : {});
    ucache.clear(); syncAniList(true);
  } catch (e) {
    if (badToken(e)) { logOut(_`Your AniList login expired. Log in again to keep syncing.`); prog(""); }
    else { prog(e.message); if (!opt.quiet) toast(_`Couldn't sync with AniList. ${e.message}`, { kind: "bad" }); }
  } finally { syncBusy = false; document.body.classList.remove("syncing"); }
}

function connectDone(u, avatar) {
  S.user = u; S.name = String(u).slice(0, 24); S.avatar = avatar || ""; ucache.clear(); resetAL(); clearALErr(); save();
  renderHead(); renderDiscover(); if (lastQ) runSearch(); renderPledge(); renderHello(); if (view === "next") renderNU(); syncAniList();
}
async function takeToken(t) {
  const v = (await gql(QVIEW, {}, { token: t, pri: 0 })).Viewer; if (!v) throw new Error(_`AniList didn't accept that code.`);
  S.token = t; S.tokenExp = jwtExp(t) || Date.now() + 364 * DAY; S.alId = v.id; connectDone(v.name, v.avatar && v.avatar.medium);
  toast(_`Logged in as ${v.name}.`);
}
// only if this tab started the login
function catchLogin() {
  if (!location.hash.includes("access_token=")) return;
  const t = new URLSearchParams(location.hash.slice(1)).get("access_token");
  history.replaceState(null, "", location.pathname + location.search);
  let mine = false; try { mine = sessionStorage.getItem("al-login") === "1"; sessionStorage.removeItem("al-login"); } catch (e) {}
  if (t && mine) takeToken(t).catch(e => toast(_`Couldn't log in. ${e.message}`, { kind: "bad" }));
}
function startLogin() {
  if (!siteLogin()) return loginSheet();
  try { sessionStorage.setItem("al-login", "1"); } catch (e) {}
  location.href = `${AUTH}?client_id=${CONFIG.anilistClientId}&response_type=token`;
}
function openUser() {
  if (!S.user) {
    openSheet(`${shd(_`Connect AniList`)}<p>${_`Your username is enough to see your Planning list, hide what you've finished and follow your progress. Nothing on AniList is changed.`}</p>
    <label class="field"><span>${_`AniList username`}</span><input id="lu" autocapitalize="off" autocomplete="off" spellcheck="false"></label><p class="err" id="lerr"></p><div class="sact"><button type="button" class="btn primary" id="lgo">${_`Connect`}</button></div>
    <h3 class="sub2">${_`Or log in`}</h3><p class="small">${_`Logging in also lets you put your list on your AniList, as a custom list or a tag.`}</p><div class="sact"><button type="button" class="btn" id="ulogin">${_`Log in with AniList`}</button></div>`);
    $("#ulogin").onclick = startLogin;
    const go = async () => {
      const u = $("#lu").value.trim(), b = $("#lgo"), er = $("#lerr");
      if (!/^[A-Za-z0-9_]{2,30}$/.test(u)) return void (er.textContent = _`AniList usernames use only letters, numbers and underscores.`);
      b.disabled = true; b.textContent = _`Checking…`; er.textContent = ""; const tk = sheetTok;
      try {
        const d = await gql(QUSER, { u }, { ttl: 0, pri: 0 }); if (tk !== sheetTok) return;
        if (!d.User) throw Object.assign(new Error(""), { status: 404 });
        connectDone(d.User.name, d.User.avatar && d.User.avatar.medium); closeSheet(); toast(_`Connected as ${S.user}.`);
      } catch (e) { if (tk !== sheetTok) return; b.disabled = false; b.textContent = _`Connect`; er.textContent = e.status === 404 ? _`There's no AniList user called “${u}”.` : e.message; }
    };
    $("#lgo").onclick = go; $("#lu").onkeydown = e => { if (e.key === "Enter") go(); }; focusSoon("#lu"); return;
  }
  const li = loggedIn(), help = { off: _`Nothing is changed on AniList.`, list: _`Every pick goes into a custom list on your AniList. Titles you don't have there yet are added as Planning, and your other lists stay as they are.`, tag: _`Every pick gets this tag in its notes, so you can filter by it. Titles you don't have on AniList yet are added as Planning, and your own notes stay.` };
  openSheet(`${shd("AniList", li ? _`Logged in as ${S.user}` : _`Connected as ${S.user}, read-only`)}
  ${li ? `<div class="field"><span>${_`Put your list on AniList`}</span>${seg("smode", "v", [["off", _`Off`], ["list", _`Custom list`], ["tag", _`Tag in notes`]], S.syncMode)}<small id="smhelp"></small></div>
    <label class="field" id="fln"><span>${_`Custom list name`}</span><input id="sln" maxlength="40" value="${esc(listName())}"></label><label class="field" id="ftg"><span>${_`Tag`}</span><input id="stg" maxlength="41" value="${esc(tagName())}"></label>
    <div id="son"><label class="chk"><input type="checkbox" id="sauto"${S.autoSync ? " checked" : ""}> ${_`Sync by itself when I add or remove titles`}</label><div class="sact"><button type="button" class="btn primary" id="sgo">${_`Sync now`}</button><button type="button" class="lk" id="sclear">${_`Remove from AniList`}</button></div></div>
    <p class="small" id="syncprog" aria-live="polite">${S.lastSync ? _`Last synced ${dStamp(S.lastSync)}.` : ""}</p>` : `<p>${_`Log in to put your list on your AniList, as a custom list or a tag in each title's notes.`}</p><div class="sact"><button type="button" class="btn primary" id="ulogin">${_`Log in with AniList`}</button></div>`}
  <div class="sact foot"><a class="lk" href="https://anilist.co/user/${encodeURIComponent(S.user)}" target="_blank" rel="noopener">${_`Open profile`}</a><button type="button" class="lk" id="ulo">${li ? _`Log out` : _`Disconnect`}</button></div>`);
  $("#ulo").onclick = () => { S.user = S.avatar = S.token = ""; S.tokenExp = S.alId = 0; ucache.clear(); resetAL(); clearALErr(); save(); afterChange(); renderHead(); renderDiscover(); if (lastQ) runSearch(); closeSheet(); toast(li ? _`Logged out of AniList.` : _`Disconnected from AniList.`); };
  if (!li) return void ($("#ulogin").onclick = startLogin);
  const show = () => { const m = S.syncMode; $("#smhelp").textContent = help[m]; $("#fln").hidden = m !== "list"; $("#ftg").hidden = m !== "tag"; $("#son").hidden = m === "off"; }; show();
  onSeg("smode", v => { S.syncMode = v; save(); show(); renderPledge(); });
  $("#sln").oninput = e => { const v = e.target.value.trim(); S.listName = v && v !== `Resolution ${S.year}` ? v.slice(0, 40) : ""; save(); };
  $("#stg").oninput = e => { let v = e.target.value.trim().replace(/\s+/g, ""); if (v && !v.startsWith("#")) v = "#" + v; S.tag = /^#[A-Za-z0-9_-]{1,40}$/.test(v) && v !== `#resolution${S.year}` ? v : ""; save(); };
  $("#sauto").onchange = e => { S.autoSync = e.target.checked; save(); queueAutoSync(); };
  $("#sgo").onclick = () => syncNow();
  $("#sclear").onclick = e => { const b = e.currentTarget; if (!b.dataset.armed) { b.dataset.armed = "1"; b.textContent = _`Press again to remove it from every title`; return; } b.dataset.armed = ""; b.textContent = _`Remove from AniList`; syncNow({ clear: true }); };
}
// no client id in config.js
function loginSheet() {
  openSheet(`${shd(_`Log in with AniList`)}<p class="small">${_`This copy of the site has no AniList app of its own, so you make one. It takes a minute, once.`}</p>
  <ol class="steps"><li>${_`Open AniList's developer settings and choose Create new client.`} <a class="lk" href="https://anilist.co/settings/developer" target="_blank" rel="noopener">anilist.co/settings/developer</a></li><li>${_`Give it any name, and set this as the Redirect URL:`} <code>${PIN}</code></li><li>${_`Save, and paste the Client ID (a number) here.`}</li></ol>
  <label class="field"><span>${_`Client ID`}</span><input id="lcid" inputmode="numeric" autocomplete="off" value="${esc(S.alClient)}" placeholder="12345"></label><div class="sact"><button type="button" class="btn primary" id="lopen">${_`Open AniList login`}</button></div>
  <label class="field gap"><span>${_`Then paste the code AniList shows you`}</span><textarea id="ltok" rows="3" autocomplete="off" spellcheck="false"></textarea></label><p class="err" id="lerr2"></p><div class="sact"><button type="button" class="btn" id="lfin">${_`Finish login`}</button><button type="button" class="lk" data-act="user">${_`Back`}</button></div>
  <p class="small">${_`The code stays in this browser. You can revoke it anytime in AniList's settings, under Apps.`}</p>`);
  $("#lcid").oninput = e => { const v = e.target.value.trim(); if (/^\d{1,9}$/.test(v)) { S.alClient = v; save(); } };
  $("#lopen").onclick = () => { const v = $("#lcid").value.trim(); if (!/^\d{1,9}$/.test(v)) return void ($("#lerr2").textContent = _`Paste your Client ID first. It's the number AniList shows for your client.`); $("#lerr2").textContent = ""; window.open(`${AUTH}?client_id=${encodeURIComponent(v)}&response_type=token`, "_blank", "noopener"); };
  $("#lfin").onclick = async () => {
    const t = $("#ltok").value.trim().replace(/^Bearer\s+/i, "").replace(/\s+/g, ""), b = $("#lfin"), er = $("#lerr2");
    if (t.length < 40) return void (er.textContent = _`That doesn't look like the whole code. Copy all of it.`);
    b.disabled = true; b.textContent = _`Checking…`; er.textContent = ""; const tk = sheetTok;
    try { await takeToken(t); if (tk === sheetTok) openUser(); }
    catch (e) { if (tk !== sheetTok) return; b.disabled = false; b.textContent = _`Finish login`; er.textContent = badToken(e) ? _`AniList didn't accept that code.` : e.message; }
  };
}
