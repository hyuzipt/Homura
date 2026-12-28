"use strict";

const $ = (s, r = document) => r.querySelector(s), $$ = (s, r = document) => Array.from(r.querySelectorAll(s));
const esc = s => String(s ?? "").replace(/[&<>"']/g, c => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
const ic = n => `<svg class="ic" aria-hidden="true"><use href="#i-${n}"/></svg>`;
const sleep = ms => new Promise(r => setTimeout(r, ms));
const uid = () => Date.now().toString(36) + Math.random().toString(36).slice(2, 7);
const mmss = sec => `${Math.floor(sec / 60)}:${String(sec % 60).padStart(2, "0")}`;
const calm = matchMedia("(prefers-reduced-motion:reduce)");

function hex2hsl(h) {
  const r = parseInt(h.slice(1, 3), 16) / 255, g = parseInt(h.slice(3, 5), 16) / 255, b = parseInt(h.slice(5, 7), 16) / 255, mx = Math.max(r, g, b), mn = Math.min(r, g, b), d = mx - mn;
  let H = 0;
  if (d) { H = mx === r ? ((g - b) / d) % 6 : mx === g ? (b - r) / d + 2 : (r - g) / d + 4; H *= 60; if (H < 0) H += 360; }
  const L = (mx + mn) / 2;
  return [H, d ? d / (1 - Math.abs(2 * L - 1)) * 100 : 0, L * 100];
}
function hsl2hex(h, s, l) {
  s /= 100; l /= 100;
  const k = n => (n + h / 30) % 12, a = s * Math.min(l, 1 - l), f = n => l - a * Math.max(-1, Math.min(k(n) - 3, Math.min(9 - k(n), 1)));
  return "#" + [f(0), f(8), f(4)].map(x => Math.round(x * 255).toString(16).padStart(2, "0")).join("");
}
const lum = h => { const c = [1, 3, 5].map(i => { const v = parseInt(h.slice(i, i + 2), 16) / 255; return v <= .03928 ? v / 12.92 : Math.pow((v + .055) / 1.055, 2.4); }); return .2126 * c[0] + .7152 * c[1] + .0722 * c[2]; };
const onColor = c => (lum(c) > .36 ? "#000" : "#fff");
const baseInk = () => (S.ink < 0 ? S.custom : INKS[S.ink][1]);
function fitAccent(c, dark) {
  if (!/^#[0-9a-f]{6}$/i.test(c)) c = INKS[0][1];
  const [h, s, l] = hex2hsl(c);
  return hsl2hex(h, s, dark ? Math.max(54, Math.min(70, l)) : Math.max(32, Math.min(50, l)));
}
const mq = matchMedia("(prefers-color-scheme: dark)");
function applyTheme() {
  const dark = S.theme === "dark" || (S.theme === "system" && mq.matches), a = fitAccent(baseInk(), dark), st = document.documentElement.style;
  document.documentElement.dataset.theme = dark ? "dark" : "light"; document.documentElement.classList.toggle("blur18", S.blur);
  st.setProperty("--accent", a); st.setProperty("--on-accent", onColor(a));
  $("#tc").content = dark ? "#101114" : "#ffffff";
}
mq.addEventListener?.("change", () => { if (S.theme === "system") applyTheme(); });

let toastT = 0;
const dlg = $("#dlg");
function placeToast() { const t = $("#toast"), host = dlg.open ? dlg : document.body; if (t.parentNode !== host) host.appendChild(t); }
function hideToast() { $("#toast").className = "toast"; }
function toast(msg, o = {}) {
  placeToast();
  const t = $("#toast");
  t.innerHTML = `<span>${esc(msg)}</span>${o.action ? `<button type="button">${esc(o.action)}</button>` : ""}`;
  t.className = "toast on" + (o.action ? " act" : "") + (o.kind === "bad" ? " bad" : "");
  if (o.action) t.querySelector("button").onclick = () => { hideToast(); o.fn(); };
  clearTimeout(toastT); toastT = setTimeout(hideToast, o.action ? 6000 : 2800 + Math.min(3000, msg.length * 20));
}

const saveBlob = (blob, name) => { const a = document.createElement("a"), u = URL.createObjectURL(blob); a.href = u; a.download = name; document.body.appendChild(a); a.click(); a.remove(); setTimeout(() => URL.revokeObjectURL(u), 5000); };
async function copyText(t) {
  try { await navigator.clipboard.writeText(t); return true; } catch (e) {}
  const ta = document.createElement("textarea"); ta.value = t; ta.style.cssText = "position:fixed;opacity:0";
  (dlg.open ? dlg : document.body).appendChild(ta); ta.select();
  let ok = false; try { ok = document.execCommand("copy"); } catch (e) {}
  ta.remove(); return ok;
}
