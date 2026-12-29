"use strict";

document.addEventListener("click", e => {
  const t = e.target.closest("[data-add],[data-open],[data-remove],[data-time],[data-rw],[data-prio],[data-more],[data-refresh],[data-genre],[data-addall],[data-act],[data-retry],[data-scroll],[data-mode],[data-close]"); if (!t) return;
  const d = t.dataset;
  if (d.close !== undefined) return closeSheet();
  if (d.more !== undefined) return morePaged(d.more);
  if (d.refresh === "fy") { if (RS.fy) RS.fy.keys.forEach(k => fySeen.add(k)); fyShift++; return LOAD.fy(); }
  if (d.refresh === "bc") { bcIdx++; return LOAD.bc(); }
  if (d.genre !== undefined) { S.gx = d.genre; save(); $$("#gchips .gchip").forEach(b => b.setAttribute("aria-pressed", String(b.dataset.genre === S.gx))); loaded.add("gx"); return LOAD.gx(); }
  if (d.addall !== undefined) return addAll(d.addall);
  if (d.add !== undefined) return toggleItem(d.add);
  if (d.open !== undefined) return openDetails(d.open);
  if (d.remove !== undefined) return removeItem(d.remove);
  if (d.time !== undefined) return openTime(d.time);
  if (d.prio !== undefined) return togglePrio(d.prio);
  if (d.rw !== undefined) return toggleRw(d.rw);
  if (d.retry !== undefined) return d.retry === "search" ? runSearch() : LOAD[d.retry] && LOAD[d.retry]();
  if (d.scroll !== undefined) { const sh = $("#sh-" + d.scroll); if (sh) sh.scrollBy({ left: +d.dir * sh.clientWidth * .85, behavior: calm.matches ? "auto" : "smooth" }); return; }
  if (d.mode !== undefined) { if (d.mode === S.mode) return; S.mode = d.mode; save(); syncTabs(); renderDiscover(); if ($("#q").value.trim()) runSearch(); return; }
  switch (d.act) {
    case "user": return openUser();
    case "settings": return openSettings();
    case "rename": return openSettings(true);
    case "lists": return openLists();
    case "pace": return openPace();
    case "image": return openImage();
    case "seal": return openSeal();
    case "dup": return dupCurrent();
    case "alsync": return syncNow();
    case "al-retry": return retryALNow();
    case "drawer": return openDrawer();
    case "drawer-close": return closeDrawer();
    case "hello-hide": helloHidden = true; try { sessionStorage.setItem("hello-hide", "1"); } catch (x) {} return renderHello();
    case "next-other": nextIdx++; return renderHello();
    case "surprise": { const c = watchNext(); if (!c.length) return; let i = Math.floor(Math.random() * c.length); if (c.length > 1 && i === nextIdx % c.length) i = (i + 1) % c.length; nextIdx = i; return renderHello(); }
    case "find": closeDrawer(false); $("#q").focus({ preventScroll: true }); $("#q").scrollIntoView({ behavior: calm.matches ? "auto" : "smooth", block: "center" });
  }
});
const q = $("#q");
const clearQ = () => { q.value = ""; $("#clr").hidden = true; clearTimeout(sDeb); runSearch(); };
q.addEventListener("input", () => { $("#clr").hidden = !q.value; clearTimeout(sDeb); sDeb = setTimeout(() => { if (q.value.trim() !== lastQ) runSearch(); }, 450); });
q.addEventListener("keydown", e => {
  if (e.key === "Enter" && !e.isComposing) { clearTimeout(sDeb); if (q.value.trim() !== lastQ || $("#results .msg")) runSearch(); q.blur(); }
  else if (e.key === "Escape" && q.value) { e.preventDefault(); clearQ(); }
});
$("#clr").onclick = () => { clearQ(); q.focus(); };
document.addEventListener("keydown", e => {
  const a = document.activeElement, typing = a && /^(INPUT|TEXTAREA|SELECT)$/.test(a.tagName);
  if (e.key === "/" && !typing && !dlg.open && view === "plan" && !e.metaKey && !e.ctrlKey && !e.altKey) { e.preventDefault(); closeDrawer(false); q.focus(); }
  else if (e.key === "Escape" && drawerOpen && !dlg.open) closeDrawer();
});
let rafS = 0;
document.addEventListener("scroll", e => { const t = e.target; if (t && t.classList && t.classList.contains("shelf") && !rafS) rafS = requestAnimationFrame(() => { rafS = 0; updArrows(t.id.slice(3)); }); }, true);
addEventListener("resize", () => $$(".shelf").forEach(s => updArrows(s.id.slice(3))));
document.addEventListener("error", e => { const t = e.target; if (!t || t.tagName !== "IMG" || t.classList.contains("preview")) return;
  const small = t.dataset.small; if (small) { delete t.dataset.small; t.src = small; } else t.style.visibility = "hidden";
}, true);
// other tab saved
addEventListener("storage", e => {
  if (e.key !== KEY || !e.newValue) return;
  try { const r = JSON.parse(e.newValue); if (!r || r.v !== 2) return; const was = [S.user, S.mode, S.lang, S.tl].join(); S = normalize(r); if (was !== [S.user, S.mode, S.lang, S.tl].join()) { ucache.clear(); refreshAll(); } else { applyTheme(); renderHead(); lastKeys = new Set(); afterChange(); } } catch (x) {}
});

if (applyOrder()) save();
applyTheme(); translatePage(); retitle(); renderHead(); syncTabs(); renderPledge(); renderHello(); document.dispatchEvent(new Event("listchange")); renderDiscover();
if (location.hash === "#next") setView("next", true);
catchLogin();
loadFromIDB().finally(() => { enrich(); syncAniList(); });
document.addEventListener("visibilitychange", () => { if (document.hidden) return; if (view === "next" && Date.now() - alAt > MIN) nuRefresh(); else if (Date.now() - alAt > 5 * MIN) syncAniList(); });
let today = new Date().toDateString();
setInterval(() => { const d = new Date().toDateString(); if (d !== today) { today = d; renderPledge(); renderHello(); document.dispatchEvent(new Event("listchange")); } }, MIN);
setTimeout(store.tidy, 20000);
