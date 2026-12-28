"use strict";

let lastKeys = new Set();
function renderHead() {
  document.title = `${resTitle()} | Homura`;
  const b = $("#btnUser");
  b.innerHTML = S.user ? `${S.avatar ? `<img class="av" src="${esc(S.avatar)}" alt="">` : ic("user")}<span>${esc(S.user)}</span>` : `${ic("user")}<span>${_`Connect AniList`}</span>`;
  b.setAttribute("aria-label", S.user ? _`AniList account: ${S.user}` : _`Connect AniList`);
}
function cell(m) {
  const k = key(m), ss = stateOf(m), f = doneFrac(m), mark = { done: "check", dropped: "x", hidden: "eyeoff" }[ss];
  const said = { done: _`completed`, dropped: _`dropped`, hidden: _`dropped and hidden from the image` }[ss];
  return `<button type="button" class="cell${!lastKeys.has(k) && lastKeys.size ? " fresh" : ""} ${ss}" data-open="${esc(k)}" aria-label="${esc([m.title, _(KIND[kind(m)]), said].filter(Boolean).join(_(", ")))}" title="${esc(m.title)}"${tint(m)}>${coverImg(m, false)}${mark ? `<span class="mark">${ic(mark)}</span>` : f > 0 ? `<span class="pbar"><i style="width:${Math.round(f * 100)}%"></i></span>` : ""}</button>`;
}
function listRow(m, i, its, g, sl) {
  const k = esc(key(m)), t = esc(m.title), x = mins(m), f = doneFrac(m);
  const time = !x ? _`length unknown` : (f > 0 && f < 1 ? _`${hm(x * (1 - f))} left of ${hm(x)}` : hm(x)) + (m.ov ? "*" : "");
  const near = j => its[j] && g[j] === g[i] && kind(its[j]) === kind(m), same = near(i - 1), cont = near(i + 1);
  return `<li class="pi${same ? " ser" : ""}${cont ? " serc" : ""}">${sl ? "" : `<button type="button" class="grip" data-grip="${i}" aria-label="${esc(_`Move ${m.title}. Use the arrow keys or drag.`)}">${ic("grip")}</button>`}<div class="pm"><button type="button" class="pt" data-open="${k}">${t}</button><small>${esc(_("{0}, {1}", _(KIND[kind(m)]), lenTxt(m) || "?"))} <button type="button" class="tm" ${sl ? "disabled" : `data-time="${k}"`} title="${m.ov ? _`Your own estimate` : _`Adjust time`}">${esc(time)}</button>${S.order === "popular" && m.pop ? `<span>${_`, on ${shortNum(m.pop)} lists`}</span>` : ""}</small>${alBadge(m)}</div>${sl ? "" : `<button type="button" class="ib bare" data-remove="${k}" aria-label="${esc(_`Remove ${m.title}`)}" title="${_`Remove`}">${ic("x")}</button>`}</li>`;
}
function renderPledge() {
  const L = cur(), its = L.items, n = its.length, sl = !!L.sealed, T = tally(its), allDone = T.vis > 0 && T.done === T.vis;
  document.body.classList.toggle("sealed", sl);
  const slots = Math.max(GOAL, n), cols = slots <= 8 ? 4 : slots <= 15 ? 5 : slots <= 36 ? 6 : 8;
  const blank = `<button type="button" class="cell blank" data-act="find" aria-label="${_`Find a title`}"></button>`;
  const cells = its.map(cell).join("") + blank.repeat(Math.max(0, GOAL - n)) + (sl ? "" : `<button type="button" class="cell blank plus" data-act="find" aria-label="${_`Find another title`}">${ic("plus")}</button>`);
  lastKeys = n ? new Set(its.map(key)) : new Set(["_"]);
  const g = seriesGroups(its), scroll = $("#pledge").scrollTop;
  const watch = T.left.a, read = T.left.m + T.left.n;
  const hint = !n ? _`Pick at least ${GOAL} titles you keep putting off.` : n < GOAL ? _n(GOAL - n, "{0} more to go.", "{0} more to go.") : sl ? _`Locked on ${dFull(L.sealed)}. It can't change anymore.` : "";
  const d = deadline(), pace = paceInfo(T.rem);
  const total = allDone ? `<p class="big">${_`All done`}</p><p>${T.drop ? _`You went through all ${T.vis} titles and dropped ${T.drop} of them.` : _`AniList shows all ${T.vis} titles as completed.`}</p>`
    : T.rem ? `<p class="big">${_`${hm(T.rem)} left`}</p><p>${[watch && _`${hm(watch)} watching`, read && _`${hm(read)} reading`].filter(Boolean).join(_(", "))}${T.done ? _(", ") + _`${T.done} of ${T.vis} done` : ""}${T.u ? _(", ") + _n(T.u, "{0} without a known length", "{0} without a known length") : ""}</p>
      <p>${d.days ? _`${num(d.days)} days until ${endTxt()}, so about ${hm(T.rem / d.days)} a day.` : _`The ${S.year} deadline has passed. Change the year in Settings.`}</p>
      ${d.days ? `<p class="${pace.ok ? "" : "late"}">${pace.txt} <button type="button" class="lk" data-act="pace">${_`Change pace`}</button></p>` : ""}`
    : `<p>${_`None of these have a known length.`} <button type="button" class="lk" data-act="pace">${_`Set times`}</button></p>`;
  $("#pledge").innerHTML = `<div class="panel">
    <div class="ph"><button type="button" class="lsw" data-act="lists" aria-label="${esc(_`Switch list, current: ${L.name}`)}"><span>${esc(L.name)}</span>${ic("down")}</button><button type="button" class="ib bare pclose" data-act="drawer-close" aria-label="${_`Close`}">${ic("x")}</button></div>
    <div class="ptitle"><h1><button type="button" id="title" data-act="rename" title="${_`Change name or year`}">${esc(resTitle())}</button></h1></div>
    <div class="cells" style="--cols:${cols}">${cells}</div>
    ${hint ? `<p class="phint">${sl ? ic("lock") : ""}${hint}</p>` : ""}
    <div class="pact"><button type="button" class="btn primary" data-act="image"${n < GOAL ? " disabled" : ""}>${ic("image")}${_`Make image`}</button>${sl ? `<button type="button" class="btn" data-act="dup">${_`Duplicate to edit`}</button>` : `<button type="button" class="btn" data-act="seal"${n < GOAL ? " disabled" : ""}>${_`Lock list`}</button>`}</div>
    ${n ? `<div class="ptot">${total}</div>` : ""}
    ${n > 1 && !sl ? `<label class="ordl"><span>${_`Order`}</span><select id="ordsel">${Object.entries(ORDERS).map(([v, l]) => `<option value="${v}"${S.order === v ? " selected" : ""}>${_(l)}</option>`).join("")}</select></label>${S.order === "popular" ? `<p class="ordh">${noPop() ? _n(noPop(), "Waiting for AniList's numbers for {0} title. The order fixes itself when they arrive.", "Waiting for AniList's numbers for {0} titles. The order fixes itself when they arrive.") : _`By how many people have it on AniList. A series stays together, placed by its most popular title.`}</p>` : ""}` : ""}
    ${n ? `<ul class="plist${sl ? " locked" : ""}" id="plist">${its.map((m, i) => (i && kind(its[i - 1]) === kind(m) ? "" : `<li class="psec">${_(KINDS[kind(m)])} <span>${its.filter(x => kind(x) === kind(m)).length}</span></li>`) + listRow(m, i, its, g, sl)).join("")}</ul>` : ""}
    ${n && loggedIn() && S.syncMode !== "off" ? `<button type="button" class="btn sync" data-act="alsync">${ic("refresh")}${_`Sync to AniList`}</button>` : ""}
  </div>`;
  $("#pledge").scrollTop = scroll;
  const os = $("#ordsel"); if (os) os.onchange = () => setOrder(os.value);
  renderDock();
}
function paceInfo(rem) {
  const d = deadline(), when = (d.started ? Date.now() : d.jan) + Math.ceil(rem / 60 / S.hpd) * DAY, ok = when <= d.end, h = _n(S.hpd, "{0} hour a day", "{0} hours a day");
  return { ok, txt: ok ? _`At ${h}, you'd finish around ${dFull(when)}.` : _`At ${h}, you'd finish around ${dFull(when)}, after the deadline.` };
}
function renderDock() {
  const n = items().length, T = tally();
  $("#dock").innerHTML = `<span class="dn"><b>${esc(cur().name)}</b><small>${n < GOAL ? _`${n} of ${GOAL} picked` : _n(n, "{0} title", "{0} titles") + (T.rem ? _(", ") + _`${hm(T.rem)} left` : "")}</small></span><span class="dc" aria-hidden="true">${items().slice(-4).map(m => coverImg(m, false)).join("")}</span>${ic("up")}`;
}

function touch() { cur().updated = Date.now(); save(); afterChange(); queueAutoSync(); }
function afterChange() { if (applyOrder()) save(); renderPledge(); if (view === "next") renderNU(); renderHello(); document.dispatchEvent(new Event("listchange")); syncAdd(); refreshDetail(); queueFY(); }
function sealedToast() { toast(_`This list is locked, so it can't change.`, { action: _`Duplicate to edit`, fn: dupCurrent }); }
function addItem(k) {
  if (sealed()) return sealedToast();
  const m = find(k); if (!m || inList(k) > -1) return;
  if (m.status && !okMedia(m)) return toast(_`Only finished series can be added, so this one has to wait.`);
  const it = cleanItem(m); if (!it) return; it.ad = Date.now(); if (seenBefore(k)) markRw(it);
  const its = items(); its.splice(insertAt(its, it), 0, it); pendingPlace.add(key(it)); touch(); queueEnrich();
  const n = items().length;
  toast(n === GOAL ? _`Added ${m.title}. You can make your image now.` : n < GOAL ? _n(GOAL - n, "Added {1}. {0} more to go.", "Added {1}. {0} more to go.", m.title) : it.rw ? (kind(it) === "a" ? _`Added ${m.title} as a rewatch.` : _`Added ${m.title} as a reread.`) : _`Added ${m.title}.`);
}
function toggleRw(k) {
  if (sealed()) return sealedToast();
  const it = items()[inList(k)]; if (!it) return;
  if (it.rw) ["rw", "rp0", "rs", "at"].forEach(x => delete it[x]); else markRw(it);
  touch();
}
function removeItem(k) {
  if (sealed()) return sealedToast();
  const L = cur(), i = L.items.findIndex(x => key(x) === k); if (i < 0) return;
  const [it] = L.items.splice(i, 1); touch();
  toast(_`Removed ${it.title}.`, { action: _`Undo`, fn: () => { if (L.sealed || !S.lists.includes(L) || L.items.some(x => key(x) === k)) return; L.items.splice(Math.min(i, L.items.length), 0, it); L.updated = Date.now(); save(); afterChange(); } });
}
const toggleItem = k => (inList(k) > -1 ? removeItem(k) : addItem(k));
function addAll(csv) {
  if (sealed()) return sealedToast();
  const L = cur(), add = csv.split(",").filter(k => inList(k) < 0).map(k => cleanItem(find(k))).filter(Boolean); add.forEach((i, j) => i.ad = Date.now() + j);
  if (!add.length) return toast(_`Everything in this series is already in your list.`);
  add.forEach(i => { L.items.splice(insertAt(L.items, i), 0, i); pendingPlace.add(key(i)); }); touch(); queueEnrich();
  const box = $("#drel [data-addall]"); if (box) box.remove();
  toast(_n(add.length, "Added {0} title from this series.", "Added {0} titles from this series."), { action: _`Undo`, fn: () => { if (L.sealed) return; const ks = new Set(add.map(key)); L.items = L.items.filter(i => !ks.has(key(i))); L.updated = Date.now(); save(); afterChange(); } });
}
function switchTo(id) { S.cur = id; save(); lastKeys = new Set(); afterChange(); }
function dupCurrent() { const L = cur(), d = newList(uniq(L.name + " 2"), L.items.map(i => ({ ...i }))); S.lists.push(d); closeSheet(); switchTo(d.id); toast(_`Made a copy you can edit, called “${d.name}”.`); }

let drawerOpen = false;
const mobile = matchMedia("(max-width: 1020px)");
function openDrawer() { drawerOpen = true; $("#pledge").classList.add("open"); $("#scrim").classList.add("on"); syncLock(); setTimeout(() => { const b = $("#pledge .lsw"); if (b) b.focus({ preventScroll: true }); }, 60); }
function closeDrawer(refocus = true) { if (!drawerOpen) return; drawerOpen = false; $("#pledge").classList.remove("open"); $("#scrim").classList.remove("on"); syncLock(); if (refocus && mobile.matches) $("#dock").focus({ preventScroll: true }); }
mobile.addEventListener?.("change", () => { if (!mobile.matches) closeDrawer(false); });
$("#scrim").onclick = () => closeDrawer();

let drag=null;
document.addEventListener("pointerdown",e=>{
  const g=e.target.closest("[data-grip]");if(!g||sealed()||(e.button!==undefined&&e.button>0))return;
  const list=$("#plist");if(!list)return;
  e.preventDefault();
  const rows=$$(".pi",list),from=+g.dataset.grip,row=rows[from];if(!row)return;
  const box=$("#pledge");
  drag={range:kindRange(items(),from),from,to:from,row,rows,rects:rows.map(r=>r.getBoundingClientRect()),y0:e.clientY,id:e.pointerId,h:row.getBoundingClientRect().height,box,sc0:box.scrollTop,g};
  try{g.setPointerCapture(e.pointerId)}catch(err){}
  row.classList.add("drag");document.body.classList.add("dragging");rows.forEach(r=>{if(r!==row)r.classList.add("shift")});
});
document.addEventListener("pointermove",e=>{
  if(!drag||e.pointerId!==drag.id)return;
  const d=drag,br=d.box.getBoundingClientRect();
  const r0=d.rects[d.from],[lo,hi]=d.range,min=d.rects[lo].top-r0.top,max=d.rects[hi].bottom-r0.bottom,raw=()=>e.clientY-d.y0+d.box.scrollTop-d.sc0;
  if(e.clientY<br.top+50&&raw()>min)d.box.scrollTop-=10;else if(e.clientY>br.bottom-50&&raw()<max)d.box.scrollTop+=10;
  const dy=Math.max(min,Math.min(max,raw())),center=r0.top+r0.height/2+dy;
  d.row.style.transform=`translateY(${dy}px)`;
  let to=d.from;
  d.rects.forEach((r,i)=>{if(i<lo||i>hi)return;const mid=r.top+r.height/2;if(i<d.from&&center<mid)to=Math.min(to,i);if(i>d.from&&center>mid)to=Math.max(to,i)});
  if(dy<=min)to=lo;else if(dy>=max)to=hi;
  d.to=to;
  d.rows.forEach((r,i)=>{if(i===d.from)return;const sh=d.from<to&&i>d.from&&i<=to?-d.h:to<d.from&&i>=to&&i<d.from?d.h:0;r.style.transform=sh?`translateY(${sh}px)`:""});
});
function endDrag(e){
  if(!drag||(e&&e.pointerId!==drag.id))return;
  const d=drag;drag=null;document.body.classList.remove("dragging");
  d.rows.forEach(r=>{r.style.transform="";r.classList.remove("drag","shift")});
  if(d.to!==d.from){moveItem(d.from,d.to);toast(_`Moved ${items()[d.to].title}.`)}
}
document.addEventListener("pointerup",endDrag);document.addEventListener("pointercancel",endDrag);
document.addEventListener("keydown",e=>{
  const g=e.target.closest&&e.target.closest("[data-grip]");if(!g)return;
  const i=+g.dataset.grip,[lo,hi]=kindRange(items(),i),to=e.key==="ArrowUp"?i-1:e.key==="ArrowDown"?i+1:e.key==="Home"?lo:e.key==="End"?hi:null;
  if(to===null)return;e.preventDefault();
  if(to<lo||to>hi||to===i)return;
  moveItem(i,to);requestAnimationFrame(()=>{const n=$(`#plist [data-grip="${to}"]`);if(n)n.focus()});
});

