"use strict";

// r = height / width of a title, g = gap, min/cap = title width in AniList panels
const BODY = '"Figtree","Noto Sans JP",system-ui,sans-serif';
const plate = (c, txt, x, y, h, font, bg, fg, pad = .3) => { c.font = `${Math.round(h * .63)}px ${font}`; const w = c.measureText(txt).width + h * pad * 2; c.fillStyle = bg; c.fillRect(x, y, w, h); c.fillStyle = fg; c.fillText(txt, x + h * pad, y + h * .74); return w; };
const heading = col => (c, g, x, y, h) => { c.font = `700 ${Math.round(h * .62)}px ${BODY}`; c.fillStyle = col; c.fillText(g.l, x, y + h * .74); return c.measureText(g.l).width; };
function badge(c, x, y, r, st, e) {
  c.beginPath(); c.arc(x, y, r, 0, 7); c.fillStyle = st === "done" ? e.A : "#6b7078"; c.fill();
  if (st === "done") drawCheck(c, x, y, r, e.OA, .17); else drawCross(c, x, y, r * .32, "#fff", Math.max(3, r * .16));
}
const captioned = (ink, soft, wash) => (c, m, x, y, w, h, im, st, e) => {
  const ch = w * 1.5; c.save(); rr(c, x, y, w, ch, w * .045); c.clip();
  paintCover(c, m, im, x, y, w, ch, st === "open" ? {} : { dim: .6, grey: st === "dropped", wash }); c.restore();
  if (st !== "open") badge(c, x + w / 2, y + ch / 2, w * .14, st, e);
  caption(c, m, x, y + ch + w * .05, w, h - ch - w * .05, e.F, { ink, soft });
};
const fill1 = (c, W, H, col) => { c.fillStyle = col; c.fillRect(0, 0, W, H); };

function started(c, m, x, y, w, h, e, track) { const f = doneFrac(m); if (stateOf(m) !== "open" || !(f > 0 && f < 1)) return; c.fillStyle = track; rr(c, x, y, w, h, h / 2); c.fill(); c.fillStyle = e.A; rr(c, x, y, Math.max(h, w * f), h, h / 2); c.fill(); }
function rowCard(c, m, x, y, w, h, im, st, e) {
  c.save(); rr(c, x, y, w, h, h * .09); c.clip(); c.fillStyle = "#fff"; c.fillRect(x, y, w, h);
  const cw = h / 1.5, p = h * .11, tx = x + cw + p, tw = w - cw - p * 2; paintCover(c, m, im, x, y, cw, h, st === "open" ? {} : { dim: .55, grey: st === "dropped" });
  if (st !== "open") badge(c, x + cw / 2, y + h / 2, h * .13, st, e);
  const ts = Math.max(19, h * .145), ms = Math.max(16, h * .108); c.font = `700 ${ts}px ${e.F.b}`; c.fillStyle = st === "open" ? "#111214" : "#6a6f78";
  const l = wrap(c, m.title, tw, 3); l.forEach((t, i) => c.fillText(t, tx, y + p + ts * .85 + i * ts * 1.2));
  c.font = `500 ${ms}px ${e.F.b}`; c.fillStyle = "#6a6f78"; let ty = y + p + ts * .85 + (l.length - 1) * ts * 1.2 + ms * 1.55; c.fillText(metaText(c, m, tw), tx, ty);
  const g = (m.genres || []).slice(0, 2).map(v => _(v)).join(_(", ")); if (g && l.length < 3) c.fillText(cut(c, g, tw), tx, ty + ms * 1.35);
  started(c, m, tx, y + h - p - h * .035, tw, h * .035, e, "#e6e8eb"); c.restore();
}
function listCard(c, m, x, y, w, h, im, st, e) {
  const ih = h * .8, iw = ih / 1.5, tx = x + iw + h * .2, end = st === "open" ? 0 : h * .46, tw = w - iw - h * .2 - end;
  c.save(); rr(c, x, y + (h - ih) / 2, iw, ih, h * .05); c.clip(); paintCover(c, m, im, x, y + (h - ih) / 2, iw, ih, st === "open" ? {} : { dim: .5, grey: st === "dropped" }); c.restore();
  const ts = Math.max(20, h * .24), ms = Math.max(16, h * .18); c.font = `700 ${ts}px ${e.F.b}`; c.fillStyle = st === "open" ? "#111214" : "#6a6f78";
  const l = wrap(c, m.title, tw, h > 112 ? 2 : 1), top = y + (h - l.length * ts * 1.18 - ms * 1.25) / 2; l.forEach((t, i) => c.fillText(t, tx, top + ts * .9 + i * ts * 1.18));
  c.font = `500 ${ms}px ${e.F.b}`; c.fillStyle = "#6a6f78"; c.fillText(metaText(c, m, tw), tx, top + l.length * ts * 1.18 + ms * .95);
  if (end) badge(c, x + w - h * .2, y + h / 2, h * .17, st, e);
  started(c, m, tx, y + h - h * .07, tw, Math.max(4, h * .035), e, "#e6e8eb"); c.fillStyle = "#e6e8eb"; c.fillRect(x, y + h, w, 1.5);
}
function stripCard(c, m, x, y, w, h, im, st, e) {
  c.save(); rr(c, x, y, w, h, 10); c.clip(); paintCover(c, m, im, x, y, w, h, st === "open" ? {} : { dim: .6, grey: st === "dropped", wash: "#0b0c0e" });
  {
    const g = c.createLinearGradient(x, 0, x + w, 0); g.addColorStop(0, "rgba(0,0,0,.86)"); g.addColorStop(.62, "rgba(0,0,0,.58)"); g.addColorStop(1, "rgba(0,0,0,0)"); c.fillStyle = g; c.fillRect(x, y, w, h);
    const ts = Math.max(20, Math.min(w * .21, h * .078)), room = h * (st === "open" ? .92 : .72); c.translate(x, y + h - h * .04); c.rotate(-Math.PI / 2); c.font = `700 ${ts}px ${e.F.b}`; c.fillStyle = "#fff";
    const l = wrap(c, m.title, room, w > ts * 4 ? 2 : 1); l.forEach((t, i) => c.fillText(t, 0, ts * 1.25 + i * ts * 1.15)); const ms = Math.max(15, ts * .68); c.font = `500 ${ms}px ${e.F.b}`; c.fillStyle = "rgba(255,255,255,.88)"; c.fillText(metaText(c, m, room), 0, ts * 1.25 + (l.length - 1) * ts * 1.15 + ms * 1.45);
  }
  c.restore(); if (st !== "open") badge(c, x + w / 2, y + Math.min(w * .5, h * .14), Math.min(w * .24, h * .1), st, e);
}

const THEMES = {
  light: {
    name: "Light", gf: "", note: "White, with titles under the covers", d: BODY, dw: 700, r: 1.95, ink: "#111214", soft: "#6a6f78", bar: true, track: "#e6e8eb",
    bg(c, W, H) { fill1(c, W, H, "#fff"); }, label: heading("#111214"), card: captioned("#111214", "#6a6f78", "#fff"),
  },
  dark: {
    name: "Dark", gf: "", note: "The same layout on near-black", d: BODY, dw: 700, r: 1.95, ink: "#f4f5f6", soft: "#9aa0aa", bar: true, track: "#2a2d33", dark: true,
    bg(c, W, H) { fill1(c, W, H, "#101114"); }, label: heading("#f4f5f6"), card: captioned("#f4f5f6", "#9aa0aa", "#101114"),
  },
  posters: {
    name: "Posters", gf: "", note: "Covers edge to edge, titles on top", d: BODY, dw: 700, r: 1.5, g: 5, min: 165, ink: "#fff", soft: "#a4a9b2", bar: true, track: "#2a2d33", dark: true,
    bg(c, W, H) { fill1(c, W, H, "#0b0c0e"); }, label: heading("#fff"),
    card(c, m, x, y, w, h, im, st, e) { paintCover(c, m, im, x, y, w, h, st === "open" ? {} : { dim: .6, grey: st === "dropped", wash: "#0b0c0e" }); overlay(c, m, x, y, w, h, e.F); if (st !== "open") badge(c, x + w / 2, y + h * .38, w * .14, st, e); },
  },
  backdrop: {
    name: "Backdrop", gf: "", note: "Colors blurred from your own covers", d: BODY, dw: 700, r: 1.95, ink: "#fff", soft: "rgba(255,255,255,.72)", bar: true, track: "rgba(255,255,255,.22)", art: true, dark: true,
    bg(c, W, H, e) { fill1(c, W, H, "#14161a"); if (e.art) { c.imageSmoothingQuality = "high"; c.drawImage(e.art, 0, 0, W, H); } c.fillStyle = "rgba(10,11,14,.6)"; c.fillRect(0, 0, W, H); },
    label: heading("#fff"), card: captioned("#fff", "rgba(255,255,255,.72)", "#14161a"),
  },
  color: {
    name: "Color", gf: "", note: "A solid background in your accent color", d: BODY, dw: 700, r: 1.95, ink: "#fff", soft: "rgba(255,255,255,.76)", bar: true, track: "rgba(255,255,255,.25)", white: true,
    bg(c, W, H, e) { const [h, s] = hex2hsl(e.base); fill1(c, W, H, hsl2hex(h, Math.min(s, 62), 24)); },
    label: heading("#fff"), card: captioned("#fff", "rgba(255,255,255,.76)", "#1a1a1e"),
  },
  mosaic: {
    name: "Mosaic", gf: "", note: "Big and small covers that fill the whole space", d: BODY, dw: 700, r: 1.5, g: 8, min: 128, mosaic: true, hi: 12, ink: "#fff", soft: "#a4a9b2", bar: true, dark: true, track: "#2a2d33",
    bg(c, W, H) { fill1(c, W, H, "#101114"); }, label: heading("#fff"),
    card(c, m, x, y, w, h, im, st, e) { c.save(); rr(c, x, y, w, h, 12); c.clip(); paintCover(c, m, im, x, y, w, h, st === "open" ? {} : { dim: .6, grey: st === "dropped", wash: "#101114" }); overlay(c, m, x, y, w, h, e.F, { size: w * .098 }); c.restore(); if (st !== "open") badge(c, x + w / 2, y + h * .36, w * .13, st, e); },
  },
  side: {
    name: "Side panel", gf: "", note: "Your numbers in a column, covers beside them", d: BODY, dw: 700, r: 1.95, side: true, min: 150, ink: "#111214", soft: "#6a6f78", bar: true, track: "#e6e8eb",
    bg(c, W, H) { fill1(c, W, H, "#fff"); }, label: heading("#111214"), card: captioned("#111214", "#6a6f78", "#fff"),
  },
  strips: {
    name: "Strips", gf: "", note: "Tall slices of each cover, side by side", d: BODY, dw: 700, r: 3.1, g: 6, cw: 168, lo: 6, min: 104, cap: 165, balance: true, ink: "#fff", soft: "#a4a9b2", bar: true, dark: true, track: "#2a2d33",
    bg(c, W, H) { fill1(c, W, H, "#0b0c0e"); }, label: heading("#fff"), card: stripCard,
  },
  cards: {
    name: "Cards", gf: "", note: "Cover on the left, details on the right", d: BODY, dw: 700, r: .42, cw: 500, lo: 2, min: 330, cap: 430, wide: true, max: 18, ink: "#111214", soft: "#6a6f78", bar: true, track: "#d9dce1",
    bg(c, W, H) { fill1(c, W, H, "#eef0f3"); }, label: heading("#111214"), card: rowCard,
  },
  list: {
    name: "List", gf: "", note: "Titles first, with small covers", d: BODY, dw: 700, r: .23, g: 26, vg: 4, cw: 520, lo: 2, min: 325, cap: 540, wide: true, ink: "#111214", soft: "#6a6f78", bar: true, track: "#e6e8eb",
    bg(c, W, H) { fill1(c, W, H, "#fff"); }, label: heading("#111214"), card: listCard,
  },
  manga: {
    name: "Original", gf: "Dela Gothic One&family=Zen Kaku Gothic New:wght@500;700", b: '"Zen Kaku Gothic New",system-ui,sans-serif', note: "Thick frames and bold type", d: '"Dela Gothic One","Arial Black",sans-serif', r: 1.5, ink: "#000", soft: "#4b4f57", rule: 6,
    bg(c, W, H) { c.fillStyle = "#f4f5f7"; c.fillRect(0, 0, W, H); },
    head(c, b, e) { if (!cur().sealed) return 0; const r = b.fs * (e.one ? .9 : .7); drawStamp(c, b.x + b.w - r * 1.15, b.y + r * 1.05, r, e.A, e.F.d); return r * 2.6; },
    label(c, g, x, y, h, e) { const w = plate(c, g.l, x, y, h, e.F.d, g.k === "a" ? e.A : g.k === "m" ? "#000" : "#fff", g.k === "a" ? e.OA : g.k === "m" ? "#fff" : "#000"); c.lineWidth = 3; c.strokeStyle = g.k === "a" ? e.A : "#000"; c.strokeRect(x + 1.5, y + 1.5, w - 3, h - 3); return w; },
    card(c, m, x, y, w, h, im, st, e) {
      const off = st !== "open"; paintCover(c, m, im, x, y, w, h, off ? { dim: st === "done" ? .55 : .62, grey: true } : {}); overlay(c, m, x, y, w, h, e.F);
      const r = Math.max(16, w * .15), cx = x + w / 2, cy = y + h * .36;
      if (off) { c.beginPath(); c.arc(cx, cy, r, 0, 7); c.fillStyle = st === "done" ? e.A : "#1b1d22"; c.fill(); c.lineWidth = Math.max(2.5, r * .16); c.strokeStyle = st === "done" ? "#000" : "#fff"; c.stroke(); }
      if (st === "done") drawCheck(c, cx, cy, r, e.OA);
      if (st === "dropped") { drawCross(c, cx, cy, r * .36, "#fff", Math.max(3, r * .2)); const f = Math.max(14, r * .62), t = _`Dropped`; c.font = `700 ${f}px ${e.F.b}`; const tw = c.measureText(t).width + f * .9; c.fillStyle = "#1b1d22"; rr(c, cx - tw / 2, cy + r + f * .45, tw, f * 1.45, f * .72); c.fill(); c.fillStyle = "#fff"; c.textAlign = "center"; c.fillText(t, cx, cy + r + f * 1.5); c.textAlign = "left"; }
      c.lineWidth = Math.max(2, w * .0135); c.strokeStyle = "#000"; c.strokeRect(x + c.lineWidth / 2, y + c.lineWidth / 2, w - c.lineWidth, h - c.lineWidth);
    },
    frame(c, W, H) { c.lineWidth = 10; c.strokeStyle = "#000"; c.strokeRect(5, 5, W - 10, H - 10); },
  },
};
const themeOf = id => THEMES[id] || THEMES.light;
