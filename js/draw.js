"use strict";

const tryImg = u => new Promise(r => { const i = new Image(), t = setTimeout(() => { i.src = ""; r(null); }, 10000); i.crossOrigin = "anonymous"; i.decoding = "async"; i.onload = () => { clearTimeout(t); r(i.naturalWidth ? i : null); }; i.onerror = () => { clearTimeout(t); r(null); }; i.src = u; });
const imgCache = new Map();
const bigCover = u => u.replace(/\/cover\/(?:small|medium)\//, "/cover/large/");
const loadImg = u => {
  if (!imgCache.has(u)) imgCache.set(u, (async () => (await tryImg(u + (u.includes("?") ? "&" : "?") + "cors=1")) || (await tryImg("https://images.weserv.nl/?url=" + encodeURIComponent(u.replace(/^https?:\/\//, "")))))().then(im => { if (!im) imgCache.delete(u); return im; }));
  return imgCache.get(u);
};
const loadCover = async m => (!m.cover ? null : (await loadImg(bigCover(m.cover))) || (m.cover !== bigCover(m.cover) ? await loadImg(m.cover) : null));
const rr = (c, x, y, w, h, r) => { c.beginPath(); if (c.roundRect) c.roundRect(x, y, w, h, r); else c.rect(x, y, w, h); };
const poly = (c, pts) => { c.beginPath(); pts.forEach((p, i) => (i ? c.lineTo(p[0], p[1]) : c.moveTo(p[0], p[1]))); c.closePath(); };
const mix = (a, b, t) => "#" + [1, 3, 5].map(i => Math.round(parseInt(a.slice(i, i + 2), 16) * (1 - t) + parseInt(b.slice(i, i + 2), 16) * t).toString(16).padStart(2, "0")).join("");
// seeded random
const rng = seed => () => { seed = (seed * 1664525 + 1013904223) >>> 0; return seed / 4294967296; };
const CJK = /[\u3000-\u30ff\u3400-\u9fff\uac00-\ud7af\uff00-\uffef]/;
const cut = (c, s, w) => { if (c.measureText(s).width <= w) return s; let t = s; while (t && c.measureText(t + "…").width > w) t = t.slice(0, -1); return t.trimEnd() + "…"; };
const fitFirst = (c, vs, w) => vs.find(v => c.measureText(v).width <= w) || cut(c, vs[vs.length - 1], w);
function wrap(c, text, maxW, maxLines) {
  const toks = []; let word = "";
  for (const ch of String(text)) { if (/\s/.test(ch)) { if (word) toks.push(word); word = ""; toks.push(" "); } else if (CJK.test(ch)) { if (word) toks.push(word); word = ""; if (/[、。，．！？）」』】ー～ぁぃぅぇぉっゃゅょァィゥェォッャュョ]/.test(ch) && toks.length) toks[toks.length - 1] += ch; else toks.push(ch); } else word += ch; }
  if (word) toks.push(word);
  const lines = []; let line = "";
  for (const t of toks) { if (t === " " && !line) continue; if (!line || c.measureText((line + t).trimEnd()).width <= maxW) line += t; else { lines.push(line.trimEnd()); line = t === " " ? "" : t; } }
  if (line.trim()) lines.push(line.trimEnd());
  if (lines.length > maxLines) { const a = lines[maxLines - 1], b = lines[maxLines]; lines[maxLines - 1] = cut(c, a + (CJK.test(a.slice(-1)) || CJK.test(b[0]) ? "" : " ") + b + "…", maxW); lines.length = maxLines; }
  return lines.map(l => cut(c, l, maxW));
}
function lenLong(m) {
  const k = kind(m), raw = fmtRaw(m), pre = ["TV", "Manga", "Light novel"].includes(raw) ? "" : _(raw) + _(", ");
  if (k === "a") return m.fmt === "MOVIE" ? _`Movie` + (m.dur ? _(", ") + _("{0} min", m.dur) : "") : m.eps ? pre + _n(m.eps, "{0} episode", "{0} episodes") : _(raw);
  const ch = m.ch ? _n(m.ch, "{0} chapter", "{0} chapters") : "", vol = m.vol ? _n(m.vol, "{0} volume", "{0} volumes") : "", b = k === "n" ? vol || ch : ch || vol;
  return b ? pre + b : _(raw);
}
const metaText = (c, m, w) => { const x = mins(m), t = x ? _(", ") + hm(x) : "", rw = m.rw && (kind(m) === "a" ? _`Rewatch` : _`Reread`) + _(", ");
  if (rw) return fitFirst(c, [rw + lenLong(m) + t, rw + lenTxt(m) + t, rw + (lenTxt(m) || lenLong(m))], w);
  return fitFirst(c, [lenLong(m) + t, lenTxt(m) + t, lenTxt(m) || lenLong(m)].filter(Boolean), w); };
// three box blurs, close to a gaussian. Safari has no canvas filter
function boxBlur(d, w, h, r) {
  const t = new Uint8ClampedArray(d.length), n = 2 * r + 1, at = (v, max) => Math.min(max, Math.max(0, v));
  const pass = (src, out, len, rows, step, row) => {
    for (let j = 0; j < rows; j++) for (let k = 0; k < 4; k++) {
      const o = j * row + k; let sum = 0;
      for (let i = -r; i <= r; i++) sum += src[o + at(i, len - 1) * step];
      for (let i = 0; i < len; i++) { out[o + i * step] = sum / n; sum += src[o + at(i + r + 1, len - 1) * step] - src[o + at(i - r, len - 1) * step]; }
    }
  };
  for (let i = 0; i < 3; i++) { pass(d, t, w, h, 4, w * 4); pass(t, d, h, w, w * 4, 4); }
}
const softs = new WeakMap();
function softCover(im) {
  if (softs.has(im)) return softs.get(im);
  const w = 480, h = Math.max(1, Math.round(w * im.naturalHeight / im.naturalWidth)), v = document.createElement("canvas"); v.width = w; v.height = h;
  const x = v.getContext("2d"); x.imageSmoothingQuality = "high"; x.drawImage(im, 0, 0, w, h);
  const px = x.getImageData(0, 0, w, h); boxBlur(px.data, w, h, 14); x.putImageData(px, 0, 0);
  softs.set(im, v); return v;
}
function paintCover(c, m, im, x, y, w, h, { dim = 0, grey = false, wash = "#fff" } = {}) {
  c.save(); c.beginPath(); c.rect(x, y, w, h); c.clip();
  c.fillStyle = m.color || "#c9cdd4"; c.fillRect(x, y, w, h);
  if (im) {
    const s = Math.max(w / im.naturalWidth, h / im.naturalHeight), dw = im.naturalWidth * s, dh = im.naturalHeight * s;
    if (S.blurImg && is18(m)) im = softCover(im);
    if (grey && "filter" in c) c.filter = "grayscale(1)";
    c.drawImage(im, x + (w - dw) / 2, y + (h - dh) / 2, dw, dh); if ("filter" in c) c.filter = "none";
  }
  if (dim) { c.globalAlpha = dim; c.fillStyle = wash; c.fillRect(x, y, w, h); }
  c.restore();
}
function drawCheck(c, x, y, r, col, w = .2) { c.beginPath(); c.moveTo(x - r * .45, y + r * .02); c.lineTo(x - r * .12, y + r * .36); c.lineTo(x + r * .48, y - r * .34); c.lineWidth = Math.max(3, r * w); c.lineCap = c.lineJoin = "round"; c.strokeStyle = col; c.stroke(); c.lineCap = "butt"; c.lineJoin = "miter"; }
function drawCross(c, x, y, q, col, w) { c.beginPath(); c.moveTo(x - q, y - q); c.lineTo(x + q, y + q); c.moveTo(x + q, y - q); c.lineTo(x - q, y + q); c.lineWidth = w; c.lineCap = "round"; c.strokeStyle = col; c.stroke(); c.lineCap = "butt"; }
function drawStamp(c, cx, cy, r, col, font) {
  c.save(); c.translate(cx, cy); c.rotate(-.21); c.strokeStyle = c.fillStyle = col; c.globalAlpha = .92;
  c.lineWidth = r * .09; c.beginPath(); c.arc(0, 0, r, 0, 7); c.stroke(); c.lineWidth = r * .03; c.beginPath(); c.arc(0, 0, r * .82, 0, 7); c.stroke();
  c.font = `${Math.round(r * .6)}px ${font}`; c.textAlign = "center"; c.textBaseline = "middle"; c.fillText("決", 0, -r * .3); c.fillText("意", 0, r * .34); c.restore();
}
function caption(c, m, x, y, w, h, F, { ink, soft, align = "left", weight = 700, face = F.b }) {
  const ts = Math.max(17, w * .104), lh = ts * 1.2, ms = Math.max(15, w * .084), ax = align === "center" ? x + w / 2 : x;
  c.textAlign = align; c.font = `${weight} ${ts}px ${face}`; c.fillStyle = ink;
  const n = h >= lh * 2 + ms * 1.35 ? 2 : 1; wrap(c, m.title, w, n).forEach((l, i) => c.fillText(l, ax, y + ts * .92 + i * lh, w));
  const lines = wrap(c, m.title, w, n).length; c.font = `500 ${ms}px ${F.b}`; c.fillStyle = soft; c.fillText(metaText(c, m, w), ax, y + ts * .92 + (lines - 1) * lh + ms * 1.35);
  c.textAlign = "left";
}
function overlay(c, m, x, y, w, h, F, { pad = w * .054, size = w * .104, face = F.b, lift = 0 } = {}) {
  const ts = Math.round(Math.max(22, size)), lh = Math.round(ts * 1.2), ms = Math.round(Math.max(17, size * .78));
  c.font = `700 ${ts}px ${face}`; const tl = wrap(c, m.title, w - 2 * pad, 2), fh = tl.length * lh + ms * 2.4 + lift, H = Math.min(h, fh + w * .6), top = y + h - H, full = Math.min(1, (H - fh) / H * 1.45), g = c.createLinearGradient(0, top, 0, y + h);
  for (let i = 0; i <= 16; i++) { const t = i / 16, e = Math.min(1, t / full); g.addColorStop(t, `rgba(0,0,0,${(.78 * e * e * (3 - 2 * e) + .08 * t).toFixed(3)})`); }
  c.fillStyle = g; c.fillRect(x, top, w, y + h - top);
  c.fillStyle = "#fff"; tl.forEach((l, i) => c.fillText(l, x + pad, y + h - lift - Math.round(ms * 2.4) - (tl.length - 1 - i) * lh));
  c.font = `500 ${ms}px ${F.b}`; c.fillStyle = "rgba(255,255,255,.82)"; c.fillText(metaText(c, m, w - 2 * pad), x + pad, y + h - lift - Math.round(ms * .85));
}
function blurArt(ims) {
  ims = ims.filter(Boolean).slice(0, 12); if (!ims.length) return null;
  const mk = (w, h) => { const v = document.createElement("canvas"); v.width = w; v.height = h; const x = v.getContext("2d"); x.imageSmoothingQuality = "high"; return [v, x]; };
  const [a, ac] = mk(240, 180); for (let i = 0; i < 12; i++) ac.drawImage(ims[i % ims.length], (i % 4) * 60, Math.floor(i / 4) * 60 - 15, 60, 90);
  let from = a; for (const [w, h] of [[60, 45], [16, 12], [5, 4], [40, 30], [240, 180], [960, 720]]) { const [v, x] = mk(w, h); x.drawImage(from, 0, 0, w, h); from = v; }
  return from;
}
