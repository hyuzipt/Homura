"use strict";

// _`Added ${x}.` looks up "Added {0}." in lang-ja.js
let S = null;
const LANGS = { en: "English", ja: "日本語" };
const DICT = { en: null, ja: {} };
const lang = () => (S && LANGS[S.lang] ? S.lang : "en");
const loc = () => (lang() === "ja" ? "ja-JP" : "en-GB");
const fill = (s, v) => s.replace(/\{(\d)\}/g, (m, i) => (v[i] === undefined ? m : v[i]));
function _(s, ...v) {
  const k = Array.isArray(s) ? s.reduce((a, p, i) => a + (i ? `{${i - 1}}` : "") + p, "") : s;
  const d = DICT[lang()];
  if (d && d[k] === undefined && window.__miss) window.__miss.add(k);
  return fill((d && d[k]) || k, v);
}
const num = n => n.toLocaleString("en-US");
const shortNum = n => (n < 1000 ? num(n) : n < 999500 ? Math.round(n / 1000) + "k" : (n / 1e6).toFixed(1) + "M");
const _n = (n, one, many, ...v) => (lang() === "en" && n === 1 ? fill(one, [num(n), ...v]) : _(many, num(n), ...v));
const dFull = t => new Date(t).toLocaleDateString(loc(), { day: "numeric", month: "short", year: "numeric" });
const dShort = t => new Date(t).toLocaleDateString(loc(), { day: "numeric", month: "short" });
const dMonth = t => new Date(t).toLocaleDateString(loc(), { month: "short", year: "numeric" });
const dTime = t => new Date(t).toLocaleTimeString(loc(), { hour: "2-digit", minute: "2-digit" });
const dStamp = t => new Date(t).toLocaleString(loc(), { day: "numeric", month: "short", hour: "2-digit", minute: "2-digit" });
const HYUZI = '<a href="https://anilist.co/user/Hyuzi" target="_blank" rel="noopener">Hyuzi</a>', credit = () => _`Made by ${HYUZI}`;
function translatePage() {
  document.documentElement.lang = lang();
  $$("[data-t]").forEach(e => { e.dataset.en ??= e.textContent; e.textContent = _(e.dataset.en); });
  $$("[data-t-label]").forEach(e => e.setAttribute("aria-label", _(e.dataset.tLabel)));
  const c = $("#credit"); if (c) c.innerHTML = credit();
}
