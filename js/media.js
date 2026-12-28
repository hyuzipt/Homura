"use strict";

const DB = new Map();
const mk = m => {
  const n = m.title || {}, it = { id: m.id, type: m.type, te: n.english || "", tr: n.romaji || "", tn: n.native || "", cover: (m.coverImage && m.coverImage.large) || "", color: (m.coverImage && m.coverImage.color) || "", score: m.averageScore || 0, url: m.siteUrl || `https://anilist.co/${String(m.type).toLowerCase()}/${m.id}`, fmt: m.format || "", eps: m.episodes || 0, dur: m.duration || 0, ch: m.chapters || 0, vol: m.volumes || 0, genres: m.genres || [], cty: m.countryOfOrigin || "", status: m.status || "", isAdult: !!m.isAdult, pop: m.popularity || 0 };
  it.title = pickTitle(it); DB.set(key(it), it); return it;
};
const find = k => DB.get(k) || items().find(i => key(i) === k) || null;
const okMedia = m => m && (S.adult || !m.isAdult) && m.status !== "RELEASING" && m.status !== "NOT_YET_RELEASED";

const PV = 175, WV = 60000, WC = 4000, WT = 3.5; // pages/volume, words/volume, words/chapter, min/webtoon chapter
const SPD = { slow: [25, 150], avg: [16, 250], fast: [10, 350] };
const spd = () => (S.spd === "custom" ? [S.pgs, S.wpm] : SPD[S.spd] || SPD.avg);
function est(i) {
  const k = kind(i), [ps, wpm] = spd();
  if (k === "a") { const mv = i.fmt === "MOVIE", e = i.eps || (mv ? 1 : 0), d = i.dur || (mv ? 100 : 24); return { m: e ? e * d : 0, why: e ? _n(e, "{0} episode of {1} min", "{0} episodes of {1} min", d) : "" }; }
  if (k === "n") { const w = i.vol ? i.vol * WV : i.ch ? i.ch * WC : 0; return { m: w / wpm, why: !w ? "" : i.vol ? _`${i.vol} volumes of about 60,000 words, at ${wpm} words a minute` : _`${i.ch} chapters of about 4,000 words, at ${wpm} words a minute` }; }
  if ((i.cty === "KR" || i.cty === "CN" || i.cty === "TW") && i.ch) return { m: i.ch * WT * ps / 16, why: _`${i.ch} webtoon chapters of about ${WT} min, scaled to your reading speed` };
  const pg = i.vol ? i.vol * PV : i.ch ? i.ch * 19 : i.fmt === "ONE_SHOT" ? 40 : 0;
  return { m: pg * ps / 60, why: pg ? _`about ${num(pg)} pages at ${ps} seconds a page` : "" };
}
const mins = i => i.ov || est(i).m;
const hm = m => {
  m = Math.max(0, m);
  if (m < 60) return _("{0}m", Math.max(1, Math.round(m)));
  const h = m / 60; return _("{0}h", h < 10 ? h.toFixed(1).replace(/\.0$/, "") : num(Math.round(h)));
};
const FMT = { TV: "TV", TV_SHORT: "TV short", MOVIE: "Movie", SPECIAL: "Special", OVA: "OVA", ONA: "ONA", MUSIC: "Music video", NOVEL: "Light novel", ONE_SHOT: "One-shot" };
const fmtRaw = m => (m.type === "MANGA" && (m.fmt === "MANGA" || !m.fmt) ? (m.cty === "KR" ? "Manhwa" : m.cty === "CN" || m.cty === "TW" ? "Manhua" : "Manga") : FMT[m.fmt] || (m.type === "ANIME" ? "Anime" : "Manga"));
const fmtLabel = m => _(fmtRaw(m));
function lenTxt(m) {
  const k = kind(m);
  if (k === "a") return m.fmt === "MOVIE" ? (m.dur ? _("{0} min", m.dur) : "") : m.eps ? _("{0} ep", m.eps) : "";
  const ch = m.ch ? _("{0} ch", m.ch) : "", vol = m.vol ? _("{0} vol", m.vol) : "";
  return k === "n" ? vol || ch : ch || vol;
}
const left = m => { const l = lenTxt(m); return l ? _("{0}, {1}", fmtLabel(m), l) : fmtLabel(m); };
const is18 = m => !!m.isAdult || (m.genres || []).includes(ADULT);
const adultTag = m => (is18(m) ? _(", ") + "18+" : "");
const right = m => { const x = mins(m); return x ? `${hm(x)}${m.ov ? "*" : ""}` : "?"; };
function tally(list = items()) {
  const t = { a: 0, m: 0, n: 0 }, c = { a: 0, m: 0, n: 0 }, left = { a: 0, m: 0, n: 0 };
  let u = 0, done = 0, drop = 0, hid = 0, part = 0;
  list.forEach(i => {
    const st = stateOf(i); if (st === "hidden") { hid++; return; }
    const k = kind(i), x = mins(i), d = st !== "open", f = doneFrac(i);
    if (st === "dropped") drop++;
    c[k]++; if (d) done++; else if (f > 0) part++;
    if (x) { t[k] += x; if (!d) left[k] += x * (1 - f); } else if (!d) u++;
  });
  return { t, c, u, left, done, drop, hid, part, vis: c.a + c.m + c.n, all: t.a + t.m + t.n, rem: left.a + left.m + left.n };
}
const KIND = { a: "Anime", m: "Manga", n: "Light novel" }, KINDS = { a: "Anime", m: "Manga", n: "Light novels" };
const coverImg = (m, lazy = true) => (m.cover ? `<img src="${esc(m.cover)}" alt=""${is18(m) ? ' class="ad"' : ""}${lazy ? ' loading="lazy"' : ""} decoding="async">` : "");
const tint = m => (m.color ? ` style="background-color:${esc(m.color)}"` : "");
