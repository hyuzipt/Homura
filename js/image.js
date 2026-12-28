"use strict";

const groupsOf = () => ["a", "m", "n"].map(k => ({ k, l: _(KINDS[k]), it: shown(items()).filter(i => kind(i) === k) })).filter(g => g.it.length);
const doneCount = l => l.filter(counted).length, dropCount = l => l.filter(m => stateOf(m) === "dropped").length;
function countText(list) {
  const n = list.length, d = doneCount(list), x = dropCount(list);
  return !d ? _n(n, "{0} title", "{0} titles") : x ? _`${d} of ${n} done (${x} dropped)` : _`${d} of ${n} done`;
}
function groupText(it, u) {
  const sum = it.reduce((a, i) => a + mins(i), 0), n = it.length, d = doneCount(it);
  return [u && u.parts ? _`${u.part} of ${u.parts}` : "", _n(n, "{0} title", "{0} titles"), d ? _`${d} done` : "", sum ? hm(sum) : ""].filter(Boolean).join(_(", "));
}
const yearDays = () => Math.round((new Date(S.year, 11, 31) - new Date(S.year, 0, 1)) / DAY) + 1;
function headText() {
  const all = shown(items()), T = tally(), c = countText(all), t = T.all ? _(", ") + _`about ${hm(T.all)} in total` : "", p = T.all ? _(", ") + _`roughly ${hm(T.all / yearDays())} a day` : "";
  return { by: _`Finish by ${endTxt()}`, info: [c + t + p, c + t, c] };
}
const fontCSS = new Map();
function needFont(gf) {
  if (!gf) return Promise.resolve();
  if (!fontCSS.has(gf)) fontCSS.set(gf, new Promise(r => { const l = document.createElement("link"); l.rel = "stylesheet"; l.href = `https://fonts.googleapis.com/css2?family=${gf.replace(/ /g, "+")}&display=swap`; l.onload = () => r(true); l.onerror = () => { fontCSS.delete(gf); r(false); }; document.head.appendChild(l); setTimeout(r, 5000); }));
  return fontCSS.get(gf);
}
async function loadFonts(th) {
  await needFont(th.gf);
  const txt = items().map(m => m.title).join("") + resTitle() + Object.values(KINDS).map(k => _(k)).join("") + "決意0123456789" + _`Dropped`;
  const jobs = [document.fonts.load(`40px ${th.d}`, txt), ...[500, 700].map(w => document.fonts.load(`${w} 24px ${th.b || BODY}`, txt + headText().by + headText().info[0]))];
  await Promise.race([Promise.allSettled(jobs), sleep(8000)]);
}
const envOf = async (th, more) => { const base = fitAccent(baseInk(), false), A = th.white ? "#ffffff" : th.dark ? fitAccent(baseInk(), true) : base; return { F: { d: th.d, b: th.b || BODY }, A, OA: onColor(A), base, art: th.art ? blurArt(await Promise.all(shown(items()).filter(m => m.cover).slice(0, 12).map(loadCover))) : null, ...more }; };
function progressLine(c, th, e, x, y, w, h) { const l = shown(items()), d = doneCount(l) / l.length; c.fillStyle = th.track; rr(c, x, y, w, h, h / 2); c.fill(); if (d) { c.fillStyle = e.A; rr(c, x, y, Math.max(h, w * d), h, h / 2); c.fill(); } }
const titleFont = (th, fs) => `${th.dw || 400} ${fs}px ${th.d}`;

// number of 2x2 covers so the grid has no gaps
function bigSpots(n, C) {
  let best = null;
  for (let b = 1; b <= Math.max(1, n * .5) && C >= 2; b++) { const cells = n + 3 * b; if (cells % C) continue; const R = cells / C; if (R < 2 || b > Math.floor(C / 2) * Math.floor(R / 2)) continue; const sc = Math.abs(b - Math.max(1, n * .2)); if (!best || sc < best.sc) best = { b, R, sc }; }
  return best;
}
const rowsOf = (th, n, C) => (th.mosaic && bigSpots(n, C) || { R: Math.ceil(n / C) }).R;
const usedOf = (th, n, C) => n + 3 * ((th.mosaic && bigSpots(n, C)) || { b: 0 }).b;
function places(th, its, C, cw, ch, G, w) {
  const n = its.length, V = th.vg ?? G, out = [], big = th.mosaic && bigSpots(n, C);
  if (big) {
    const { b, R } = big, used = new Set(), bands = Math.floor(R / 2), slots = []; let left = b;
    for (let k = 0; k < bands; k++) { const q = Math.ceil(left / (bands - k)); left -= q; for (let j = 0; j < q; j++) { const free = C - 2 * q, x = 2 * j + Math.round(free * (q === 1 ? [0, 1, .5][k % 3] : k % 2 ? (j + 1) / q : j / q)); slots.push([x, 2 * k]); [[0, 0], [1, 0], [0, 1], [1, 1]].forEach(([a, d]) => used.add((2 * k + d) * C + x + a)); } }
    const top = new Set(its.map((m, i) => [m.pop || 0, i]).sort((a, d) => d[0] - a[0] || a[1] - d[1]).slice(0, b).map(x => x[1])); let s = 0, cell = 0;
    its.forEach((m, i) => { if (top.has(i)) { const [cx, cy] = slots[s++]; out.push({ m, x: cx * (cw + G), y: cy * (ch + V), w: cw * 2 + G, h: ch * 2 + V }); } else { while (used.has(cell)) cell++; out.push({ m, x: (cell % C) * (cw + G), y: Math.floor(cell / C) * (ch + V), w: cw, h: ch }); cell++; } });
    return out;
  }
  if (th.balance) { const R = Math.ceil(n / C); let i = 0; for (let r = 0; r < R; r++) { const k = Math.floor(n / R) + (r < n % R ? 1 : 0), rw = Math.min((w - (k - 1) * G) / k, ch * .6); for (let j = 0; j < k; j++) out.push({ m: its[i++], x: j * (rw + G), y: r * (ch + V), w: rw, h: ch }); } return out; }
  const pw = th.wide ? (w - (C - 1) * G) / C : cw;
  return its.map((m, i) => ({ m, x: (i % C) * (pw + G), y: Math.floor(i / C) * (ch + V), w: pw, h: ch }));
}
function sidePanel(c, th, e, x, y, w, h, big, u) {
  const p = big ? 48 : 24, ink = onColor(e.base), soft = ink === "#fff" ? "rgba(255,255,255,.78)" : "rgba(0,0,0,.66)", all = shown(items()), T = tally(), H = headText(); let ty = y + p;
  c.fillStyle = e.base; c.fillRect(x, y, w, h);
  const line = (t, s, wt, col, gap, max = 3) => { c.font = `${wt} ${s}px ${e.F.b}`; c.fillStyle = col; wrap(c, t, w - 2 * p, max).forEach(l => { ty += s * 1.14; c.fillText(l, x + p, ty); }); ty += gap; };
  const ring = (r, d) => { const cx = x + p + r, cy = ty + r; c.lineWidth = r * .24; c.strokeStyle = ink === "#fff" ? "rgba(255,255,255,.26)" : "rgba(0,0,0,.18)"; c.beginPath(); c.arc(cx, cy, r * .86, 0, 7); c.stroke(); if (d) { c.strokeStyle = ink; c.lineCap = "round"; c.beginPath(); c.arc(cx, cy, r * .86, -Math.PI / 2, -Math.PI / 2 + Math.PI * 2 * d); c.stroke(); c.lineCap = "butt"; } c.font = `700 ${r * .46}px ${e.F.b}`; c.fillStyle = ink; c.textAlign = "center"; c.fillText(Math.round(d * 100) + "%", cx, cy + r * .17); c.textAlign = "left"; ty += r * 2 + r * .35; };
  const d = doneCount(all) / all.length;
  if (big) {
    line(resTitle(), 60, 700, ink, 26, 4); line(H.by, 27, 700, ink, 40); ring(104, d); line(countText(all), 27, 700, ink, 34);
    if (T.all) { line(hm(T.all), 54, 700, ink, 2); line(_`roughly ${hm(T.all / yearDays())} a day`, 24, 500, soft, 34); }
    groupsOf().forEach(g => { line(g.l, 25, 700, ink, 0, 1); line(groupText(g.it), 22, 500, soft, 16, 2); });
    c.font = `500 20px ${e.F.b}`; c.fillStyle = soft; if (S.user) c.fillText(cut(c, `anilist.co/user/${S.user}`, w - 2 * p), x + p, y + h - p);
  } else {
    if (u.first) { line(resTitle(), 34, 700, ink, 8, 5); line(H.by, 20, 500, soft, 14); if (h - ty > 330) { ring(52, d); line(countText(all), 20, 700, ink, 22); } }
    line(u.g.l, 30, 700, ink, 4); line(groupText(u.it, u), 21, 500, soft, 0, 5);
  }
}

function planImage(groups, n, th) {
  const P = 60, G = th.g ?? 18, GH = 84, LG = 36, FOOT = th.side ? 0 : 78, CW = th.cw || 260, SIDE = th.side ? 430 : 0, V = th.vg ?? G, lo = th.lo || 4;
  const plan = C => {
    const W = Math.max(1040, SIDE + 2 * P + C * CW + (C - 1) * G), cw = Math.min(CW * 1.8, (W - SIDE - 2 * P - (C - 1) * G) / C), ch = cw * th.r;
    const fs = Math.round(Math.min(112, Math.max(66, W * .034))), HEAD = th.side ? 0 : Math.round(fs * 2.1) + 66;
    const secs = groups.map(g => ({ g, rows: rowsOf(th, g.it.length, C) })), used = groups.reduce((a, g) => a + usedOf(th, g.it.length, C), 0), cells = secs.reduce((a, s) => a + s.rows * C, 0);
    const H = P + HEAD + secs.reduce((a, s) => a + GH + s.rows * ch + (s.rows - 1) * V, 0) + (secs.length - 1) * LG + FOOT + P * .6;
    return { C, W, H: Math.max(SIDE ? 1180 : 0, Math.round(H)), cw, ch, fs, HEAD, secs, fill: th.balance ? 1 : used / cells, plain: th.mosaic ? groups.reduce((a, g) => a + (bigSpots(g.it.length, C) ? 0 : g.it.length), 0) / n : 0 };
  };
  const target = n <= 8 ? .85 : n <= 16 ? 1.1 : n <= 30 ? 1.2 : 1.3, hi = Math.max(lo, Math.min(th.hi || 20, Math.max(...groups.map(g => g.it.length)) + (th.mosaic ? 3 : 0)));
  let best = null;
  for (let C = lo; C <= hi; C++) { const p = plan(C), sc = Math.abs(Math.log(p.W / p.H / target)) + (th.wide ? 1.6 : 4) * (1 - p.fill) + 2 * p.plain; if (!best || sc < best.sc - 1e-9) best = { ...p, sc }; }
  return { ...best, P, G, V, GH, LG, FOOT, SIDE };
}
async function covers(list, tick) { return new Map(await Promise.all(list.map(async m => { const im = await loadCover(m); tick && tick(); return [key(m), im]; }))); }
function drawRows(c, th, e, its, imgs, x0, y0, C, cw, ch, G, w) {
  let missing = 0;
  places(th, its, C, cw, ch, G, w).forEach(({ m, x, y, w, h }) => { const im = imgs.get(key(m)); if (!im && m.cover) missing++; c.save(); th.card(c, m, Math.round(x0 + x), Math.round(y0 + y), Math.floor(w), Math.floor(h), im, stateOf(m), e); c.restore(); });
  return missing;
}
async function drawOne(th, tick) {
  const groups = groupsOf(), its = groups.flatMap(g => g.it), Q = planImage(groups, its.length, th), { W, H, P, G, fs, HEAD } = Q, L = cur();
  const imgs = await covers(its, tick);
  const k = Math.min(2, Math.sqrt(1.6e7 / (W * H)), 16000 / Math.max(W, H)), cv = document.createElement("canvas");
  cv.width = Math.round(W * k); cv.height = Math.round(H * k);
  const c = cv.getContext("2d"); c.scale(k, k); c.imageSmoothingQuality = "high"; c.textBaseline = "alphabetic";
  const e = await envOf(th, { one: true }), T = headText();
  c.save(); th.bg(c, W, H, e); c.restore();
  const X = P + Q.SIDE, IW = W - Q.SIDE - 2 * P; let y = P + HEAD, missing = 0;
  if (th.side) { c.save(); sidePanel(c, th, e, 0, 0, Q.SIDE, H, true); c.restore(); }
  else {
  c.save(); const used = th.head ? th.head(c, { x: P, y: P, w: W - 2 * P, fs }, e) : 0; c.restore();
  let f = fs; const title = resTitle(), tw = W - 2 * P - used; c.font = titleFont(th, f); while (c.measureText(title).width > tw && f > 30) c.font = titleFont(th, f -= 2);
  c.fillStyle = th.ink; c.fillText(title, P, P + fs * .95);
  c.font = `700 ${Math.round(fs * .38)}px ${e.F.b}`; c.fillText(cut(c, T.by, tw), P, P + fs * 1.58);
  c.font = `500 ${Math.round(fs * .31)}px ${e.F.b}`; c.fillStyle = th.soft; c.fillText(fitFirst(c, T.info, tw), P, P + fs * 2.06);
  if (th.bar) progressLine(c, th, e, P, P + HEAD - 44, W - 2 * P, 8);
  if (th.rule) { c.fillStyle = th.ink; c.fillRect(P, P + HEAD - 34, W - 2 * P, th.rule); }
  }
  Q.secs.forEach(({ g, rows }) => {
    c.save(); const lw = th.label(c, g, X, y, 54, e); c.restore();
    c.font = `500 26px ${e.F.b}`; c.fillStyle = th.soft; c.fillText(cut(c, groupText(g.it), IW - lw - 20), X + lw + 18, y + 37);
    missing += drawRows(c, th, e, g.it, imgs, X, y + Q.GH, Q.C, Q.cw, Q.ch, G, IW);
    y += Q.GH + rows * Q.ch + (rows - 1) * Q.V + Q.LG;
  });
  if (th.side) return { cv, missing };
  const fy = H - P * .85; c.font = `500 21px ${e.F.b}`; c.fillStyle = th.soft;
  if (S.user) c.fillText(`anilist.co/user/${S.user}`, P, fy);
  c.textAlign = "right"; c.fillText(L.sealed ? _`Locked on ${dFull(L.sealed)}`.replace(/[.。]$/, "") : dFull(Date.now()), W - P, fy);
  return { cv, missing };
}

// AniList posts are 760px wide, so 432 + 324 per row
const AL_W = 760, DISP = { w: 432, n: 324, f: 760 }, PCT = { w: 56, n: 42, f: 98 }, ROWW = AL_W * 2.5;
function planParts(th) {
  const MAXPART = th.max || 24;
  const rows = []; let pending = null; const side = () => (rows.length % 2 ? ["n", "w"] : ["w", "n"]);
  groupsOf().forEach(g => {
    const n = g.it.length;
    if (n <= MAXPART) {
      const u = { g, count: n }; if (!pending) { pending = u; return; }
      const [s0] = side(), big = u.count > pending.count ? u : pending, small = big === u ? pending : u;
      rows.push({ units: s0 === "w" ? [{ ...big, size: "w" }, { ...small, size: "n" }] : [{ ...small, size: "n" }, { ...big, size: "w" }] }); pending = null; return;
    }
    let np = Math.ceil(n / MAXPART); if (np % 2) np++;
    const pairs = np / 2; let start = 0;
    for (let r = 0; r < pairs; r++) {
      const [s0, s1] = side(), cnt = Math.floor(n / pairs) + (r < n % pairs ? 1 : 0), its = g.it.slice(start, start + cnt); start += cnt;
      rows.push({ units: [{ g, size: s0, part: 2 * r + 1, parts: np }, { g, size: s1, part: 2 * r + 2, parts: np }], split: its });
    }
  });
  if (pending) rows.push({ units: [{ ...pending, size: "f" }] });
  rows.forEach(r => r.units.forEach(u => { if (!u.it) u.it = r.split || u.g.it; u.px = Math.round(ROWW * DISP[u.size] / AL_W); }));
  return rows;
}
function fitGrid(n, w, H, head, P, G, maxPW, th, exact) {
  const R = th.r, V = th.vg ?? G;
  let best = null;
  for (let c = 1; c <= Math.max(1, n) + (th.mosaic ? 3 : 0); c++) {
    const pw = Math.min(maxPW, (w - 2 * P - (c - 1) * G) / c); if (pw < 60) break;
    if (exact && !th.balance && usedOf(th, n, c) % c) continue;
    const rows = rowsOf(th, n, c), need = head + rows * pw * R + (rows - 1) * V + P;
    if (need <= H + .5 && (!best || pw > best.pw)) best = { c, pw, rows, need, used: usedOf(th, n, c) };
  }
  return best;
}
function sizeRow(row, first, th) {
  const R = th.r, P = 28, G = th.g ?? 13, full = row.units.length === 1, V = th.vg ?? G, SW = th.side ? 250 : 0, CAP = th.cap || (full ? 170 : 200), MINPW = th.min || (full ? 124 : 128);
  const heads = row.units.map((u, i) => (th.side ? P : first && !i ? 188 : 84)), wMax = Math.max(...row.units.map(u => u.px)), Ht = wMax / (full ? 6.5 : 2.4) * Math.max(.8, Math.min(1.2, Math.sqrt(R / 1.5)));
  const hOf = (u, i, n, r) => { const c = Math.ceil(n / r), pw = Math.min(CAP, (u.px - SW - 2 * P - (c - 1) * G) / c); return pw < 40 ? Infinity : heads[i] + r * pw * R + (r - 1) * V + P; };
  const choose = (parts, exact0) => {
    const cands = new Set(); parts.forEach(p => { for (let r = 1; r <= p.n; r++) { const h = hOf(p.u, p.i, p.n, r); if (isFinite(h)) cands.add(Math.ceil(h)); } if (th.mosaic) for (let k = 2; k <= p.n + 3; k++) { const pw = Math.min(CAP, (p.u.px - 2 * P - (k - 1) * G) / k), rw = rowsOf(th, p.n, k); if (pw > 60) cands.add(Math.ceil(heads[p.i] + rw * pw * R + (rw - 1) * V + P)); } });
    let best = null;
    cands.forEach(H => {
      let waste = 0; const pws = [];
      for (const p of parts) { const gd = fitGrid(p.n, p.u.px - SW, H, heads[p.i], P, G, CAP, th, exact0 && p === parts[0]); if (!gd) return; pws.push(gd.pw); waste += 1 - gd.used * gd.pw * gd.pw * R / ((p.u.px - SW) * (H - heads[p.i])); }
      const sc = Math.max(0, MINPW - Math.min(...pws)) * .05 + 1.2 * waste / parts.length + 1.1 * Math.max(0, Math.log(H / Ht));
      if (!best || sc < best.sc) best = { H, sc, pws };
    });
    return best;
  };
  let pick;
  if (row.split) {
    const all = row.split, n = all.length, want = row.units[0].px / (row.units[0].px + row.units[1].px);
    for (const exact of [true, false]) {
      for (let k = 1; k < n; k++) { const b = choose([{ u: row.units[0], i: 0, n: k }, { u: row.units[1], i: 1, n: n - k }], exact); if (!b) continue; const sc = b.sc + Math.abs(k / n - want) * .4 + Math.abs(Math.log(b.pws[0] / b.pws[1])) * 1.2; if (!pick || sc < pick.sc) pick = { ...b, sc, k, exact }; }
      if (pick) break;
    }
    const k = pick ? pick.k : Math.ceil(n / 2); row.units[0].it = all.slice(0, k); row.units[1].it = all.slice(k);
  } else pick = choose(row.units.map((u, i) => ({ u, i, n: u.it.length })));
  const H = row.H = pick ? pick.H : 600;
  row.units.forEach((u, i) => { u.head = heads[i]; u.P = P; u.G = G; u.side = SW; u.first = first && !i; u.grid = (row.split && !i && pick && pick.exact && fitGrid(u.it.length, u.px - SW, H, heads[i], P, G, CAP, th, true)) || fitGrid(u.it.length, u.px - SW, H, heads[i], P, G, CAP, th) || { c: u.it.length, rows: 1, pw: Math.max(40, (u.px - 2 * P - (u.it.length - 1) * G) / u.it.length) }; });
}
async function drawPanel(u, H, first, th, tick) {
  const W = u.px, cv = document.createElement("canvas"), { P, G } = u, imgs = await covers(u.it, tick); cv.width = W; cv.height = H;
  const c = cv.getContext("2d"); c.imageSmoothingQuality = "high"; c.textBaseline = "alphabetic";
  const e = await envOf(th, { one: false });
  c.save(); th.bg(c, W, H, e); c.restore();
  if (u.side) { c.save(); sidePanel(c, th, e, 0, 0, u.side, H, false, u); c.restore(); }
  else if (first) {
    c.save(); const used = th.head ? th.head(c, { x: P, y: P - 4, w: W - 2 * P, fs: 52 }, e) : 0; c.restore();
    const T = headText(), title = resTitle(), tw = W - 2 * P - used; let fs = 50; c.font = titleFont(th, fs); while (c.measureText(title).width > tw && fs > 22) c.font = titleFont(th, --fs);
    c.fillStyle = th.ink; c.fillText(title, P, P + 42); c.font = `500 25px ${e.F.b}`; c.fillStyle = th.soft; c.fillText(fitFirst(c, [...T.info.map(i => T.by + _(", ") + i), T.info[2]], tw), P, P + 79);
  }
  if (!u.side) { const y = u.head - 56; c.save(); const lw = th.label(c, u.g, P, y, 42, e); c.restore();
  c.font = `500 23px ${e.F.b}`; c.fillStyle = th.soft; c.fillText(cut(c, groupText(u.it, u), W - 2 * P - lw - 14), P + lw + 14, y + 29); }
  const gd = u.grid, pw = Math.floor(gd.pw), ph = Math.floor(pw * th.r), full = th.wide || th.balance, gw = full ? W - u.side - 2 * P : gd.c * pw + (gd.c - 1) * G, gh = gd.rows * ph + (gd.rows - 1) * (th.vg ?? G), x0 = u.side + Math.round((W - u.side - gw) / 2), y0 = Math.round(u.head + (th.bar ? 0 : Math.max(0, (H - u.head - P - gh) / 2)));
  const missing = drawRows(c, th, e, u.it, imgs, x0, y0, gd.c, pw, ph, G, gw);
  if (th.frame) { c.save(); th.frame(c, W, H, e); c.restore(); }
  return { cv, missing };
}

// zip without compression
const CRC = (() => { const t = new Uint32Array(256); for (let n = 0; n < 256; n++) { let c = n; for (let k = 0; k < 8; k++) c = c & 1 ? 0xEDB88320 ^ (c >>> 1) : c >>> 1; t[n] = c >>> 0; } return t; })();
const crc32 = b => { let c = 0xFFFFFFFF; for (let i = 0; i < b.length; i++) c = CRC[(c ^ b[i]) & 255] ^ (c >>> 8); return (c ^ 0xFFFFFFFF) >>> 0; };
async function makeZip(files) {
  const enc = new TextEncoder(), parts = [], cent = []; let off = 0;
  const rec = (len, f) => { const v = new DataView(new ArrayBuffer(len)); f.forEach(([o, x, z]) => (z === 4 ? v.setUint32(o, x, true) : v.setUint16(o, x, true))); return v; };
  for (const f of files) {
    const data = new Uint8Array(await f.blob.arrayBuffer()), name = enc.encode(f.name), crc = crc32(data);
    parts.push(rec(30, [[0, 0x04034b50, 4], [4, 20, 2], [12, 0x21, 2], [14, crc, 4], [18, data.length, 4], [22, data.length, 4], [26, name.length, 2]]), name, data);
    cent.push(rec(46, [[0, 0x02014b50, 4], [4, 20, 2], [6, 20, 2], [14, 0x21, 2], [16, crc, 4], [20, data.length, 4], [24, data.length, 4], [28, name.length, 2], [42, off, 4]]), name);
    off += 30 + name.length + data.length;
  }
  const size = cent.reduce((a, x) => a + x.byteLength, 0);
  return new Blob([...parts, ...cent, rec(22, [[0, 0x06054b50, 4], [8, files.length, 2], [10, files.length, 2], [12, size, 4], [16, off, 4]])], { type: "application/zip" });
}
