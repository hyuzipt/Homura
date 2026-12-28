"use strict";

const NOTED = "homura-noted";
let noted = {}, update = null;
const remindBox = document.createElement("div"); remindBox.className = "remind"; remindBox.setAttribute("role", "status"); document.body.append(remindBox);
try { noted = JSON.parse(localStorage.getItem(NOTED)) || {}; } catch (e) {}

function deadlineCard() {
  const L = cur(), n = L.items.length, d = deadline(), now = Date.now(); if (!n) return null;
  const step = (days, at) => at.find(x => days <= x);
  if (now < d.jan) {
    const days = Math.ceil((d.jan - now) / DAY), s = step(days, [1, 3, 7]); if (!s || L.sealed) return null;
    return { id: `lock:${S.year}:${L.id}`, s, title: _n(days, "{1} starts in {0} day", "{1} starts in {0} days", S.year),
      text: n < GOAL ? _n(GOAL - n, "Pick {0} more title to lock your list in time.", "Pick {0} more titles to lock your list in time.") : _`Your list isn't locked yet. Lock it when you're happy with it.`,
      act: n < GOAL ? "" : "seal", label: _`Lock list` };
  }
  const days = Math.ceil((d.end - now) / DAY), s = step(days, [1, 3, 7, 14, 30]); if (now > d.end || !s || (S.user && !alSig)) return null;
  const T = tally(), open = T.vis - T.done; if (!open) return null;
  return { id: `end:${S.year}:${L.id}`, s, title: _n(days, "{0} day left in {1}", "{0} days left in {1}", S.year),
    text: _n(open, "{0} title to go.", "{0} titles to go.") + (T.rem && T.rem / days < 960 ? " " + _`That's about ${hm(T.rem / days)} a day.` : ""), act: "nx-next", label: _`See what's next` };
}
let noteHTML = "";
function renderReminders() {
  const a = deadlineCard(), show = a && !(noted[a.id] <= a.s), x = (act, l) => `<button type="button" class="ib bare" data-nx="${act}" aria-label="${l}" title="${l}">${ic("x")}</button>`;
  const h = (show ? `<div class="rcard"><div><b>${esc(a.title)}</b><p>${esc(a.text)}</p>${a.act ? `<button type="button" class="btn sm" data-nx="${a.act}">${esc(a.label)}</button>` : ""}</div>${x("hide", _`Close`)}</div>` : "")
    + (update ? `<div class="rcard"><div><b>${_`Homura was updated`}</b><p>${_`Refresh the page to get the new version. Your lists stay saved.`}</p><button type="button" class="btn sm primary" data-nx="reload">${_`Refresh`}</button></div>${x("later", _`Later`)}</div>` : "");
  if (h !== noteHTML) remindBox.innerHTML = noteHTML = h;
}
remindBox.onclick = e => {
  const b = e.target.closest("[data-nx]"); if (!b) return;
  switch (b.dataset.nx) {
    case "reload": return location.reload();
    case "later": update = null; break;
    case "seal": return openSeal();
    case "nx-next": setView("next");
    case "hide": { const a = deadlineCard(); if (a) { noted[a.id] = a.s; try { localStorage.setItem(NOTED, JSON.stringify(noted)); } catch (x) {} } }
  }
  renderReminders();
};
document.addEventListener("listchange", renderReminders);

// compares the files this page loaded with the ones online now
const siteFiles = () => ["./", ...$$("script[src],link[rel=stylesheet]").map(e => e.src || e.href).filter(u => u.startsWith(location.origin))];
const readSite = cache => Promise.all(siteFiles().map(async u => { const r = await fetch(u, { cache }); if (!r.ok) throw new Error(r.status); return r.text(); })).then(a => a.join("\n"));
const siteStamp = () => Promise.all(siteFiles().map(async u => { const r = await fetch(u, { method: "HEAD", cache: "no-store" }); if (!r.ok) throw new Error(r.status); return ["etag", "last-modified", "content-length"].map(h => r.headers.get(h)).join(); })).then(a => a.join("|"));
let siteNow = null, siteWas = "", siteAt = 0, siteBusy = false;
async function checkUpdate() {
  if (siteNow === null || siteBusy || Date.now() - siteAt < 15000) return;
  siteAt = Date.now(); siteBusy = true;
  try {
    const t = await siteStamp();
    if (t !== siteWas) { const s = await readSite("no-cache"); siteWas = t; if (s !== siteNow) { siteNow = s; update = true; renderReminders(); } }
  } catch (e) {}
  siteBusy = false;
}
if (location.protocol.startsWith("http")) {
  setTimeout(() => readSite("force-cache").then(s => { siteNow = s; checkUpdate(); }).catch(() => {}), 4000);
  setInterval(checkUpdate, 2 * MIN);
  document.addEventListener("visibilitychange", () => { if (!document.hidden) checkUpdate(); });
  addEventListener("focus", checkUpdate);
}
