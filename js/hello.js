"use strict";

let helloHidden = false, nextIdx = 0;
try { helloHidden = sessionStorage.getItem("hello-hide") === "1"; } catch (e) {}
function watchNext() {
  const its = items(), g = seriesGroups(its), pr = new Set(its.map((m, i) => NU().prio.includes(key(m)) && stateOf(m) === "open" ? g[i] : null)), first = new Map(), lastDone = new Map();
  its.forEach((m, i) => { if (stateOf(m) !== "open") { if (!first.has(g[i]) && alDone.has(key(m))) lastDone.set(g[i], m); return; } if (!first.has(g[i])) first.set(g[i], i); });
  return [...first.entries()].map(([gid, i]) => {
    const m = its[i], f = doneFrac(m), inf = alInfo.get(key(m)) || {}, left = minsLeft(m), prev = lastDone.get(gid);
    return { m, pr: pr.has(gid) ? 0 : 1, r: f > 0 && inf.st !== "DROPPED" && inf.st !== "PAUSED" ? 0 : inf.st === "PAUSED" ? 1 : prev ? 2 : 3, left, prev };
  }).sort((a, b) => a.pr - b.pr || a.r - b.r || (a.left || 1e9) - (b.left || 1e9)).map((x, i, arr) => {
    const t = x.left ? hm(x.left) : _`unknown length`, pt = progTxt(x.m);
    x.why = x.r === 0 && pt ? _`You're ${pt}, with about ${t} to go.` : x.r === 1 ? _`You paused this with about ${t} left.` : x.r === 2 ? _`It follows ${x.prev.title}. About ${t}.` : x.pr && i === arr.findIndex(y => y.r === 3) ? _`The quickest one you haven't started, at about ${t}.` : _`Not started yet. About ${t}.`;
    if (NU().prio.includes(key(x.m))) x.why = _`One of your priorities.` + " " + x.why;
    return x;
  });
}
function funFact(its, T) {
  const c = [], open = its.filter(m => stateOf(m) === "open" && minsLeft(m) > 0).sort((a, b) => minsLeft(b) - minsLeft(a)), last = open[open.length - 1];
  if (T.rem > 120) c.push(_`What's left is about as long as ${num(Math.max(1, Math.round(T.rem / 110)))} movies.`);
  if (T.rem > 60) c.push(_`Nonstop, you'd be through it in ${(T.rem / 1440).toFixed(1)} days.`);
  if (open.length > 1) c.push(_`The longest one left is ${open[0].title}, at about ${hm(minsLeft(open[0]))}.`, _`The shortest one left is ${last.title}, at about ${hm(minsLeft(last))}.`);
  const eps = Math.round(its.filter(m => kind(m) === "a" && m.fmt !== "MOVIE").reduce((a, m) => a + (m.eps || 0) * (1 - doneFrac(m)), 0));
  if (eps > 1) c.push(_`There are ${num(eps)} episodes left across your anime.`);
  const pages = Math.round(its.filter(m => kind(m) === "m").reduce((a, m) => a + (m.vol ? m.vol * PV : m.ch * 19) * (1 - doneFrac(m)), 0));
  if (pages > 100) c.push(_`There are roughly ${num(pages)} manga pages left to read.`);
  const gc = {}; its.forEach(m => (m.genres || []).forEach(g => gc[g] = (gc[g] || 0) + 1));
  const tg = Object.entries(gc).sort((a, b) => b[1] - a[1])[0];
  if (tg && tg[1] > 1) c.push(_`${_(tg[0])} is your most common genre, in ${tg[1]} of ${its.length} titles.`);
  return c.length ? c[Math.floor((Date.now() - new Date(new Date().getFullYear(), 0, 0)) / DAY) % c.length] : "";
}
function renderHello() {
  const el = $("#hello"), its = items(), T = tally(its), n = T.vis;
  if (!n || helloHidden) { el.hidden = true; el.innerHTML = ""; return; }
  el.hidden = false;
  const d = deadline(), done = T.done, now = Date.now(), ok = !!(S.user && alSig);
  const spent = its.reduce((a, m) => a + (stateOf(m) === "hidden" ? 0 : mins(m) * doneFrac(m)), 0), pct = T.all ? Math.round(spent / T.all * 100) : 0;
  const yf = Math.max(0, Math.min(1, (now - d.jan) / (d.end - d.jan))), ypct = Math.round(yf * 100);
  let say = _n(n, "{0} title on your list", "{0} titles on your list"), more = T.rem ? _`About ${hm(T.rem)} in all.` : "";
  if (ok) {
    say = done === n ? _`Resolution done` : _`${done} of ${n} done`;
    if (done === n) more = T.drop ? _`You went through every title and dropped ${T.drop}.` : _`You finished every title.`;
    else if (now < d.jan) more = _`${S.year} hasn't started yet, so anything you watch now is a head start.`;
    else if (now > d.end) more = _`The year is over. You got through ${pct}% of your list.`;
    else { const diff = Math.round((spent / (T.all || 1) - yf) * 365); more = diff >= 2 ? _`You're about ${diff} days ahead of schedule.` : diff <= -2 ? _`You're about ${-diff} days behind. About ${hm(T.rem / Math.max(1, d.days))} a day gets you there.` : _`You're right on schedule.`; }
    if (T.drop && done < n) more += " " + _n(T.drop, "{0} of those was dropped.", "{0} of those were dropped.");
  }
  const cands = watchNext(), pick = cands.length ? cands[nextIdx % cands.length] : null, fact = funFact(its, T);
  const recent = its.map(m => ({ m, c: (alInfo.get(key(m)) || {}).c || 0 })).filter(x => x.c && !x.m.rw && alDone.has(key(x.m))).sort((a, b) => b.c - a.c).slice(0, 3);
  const warn = S.user && alErr ? `<div class="hwarn" role="alert"><p><b>${ok ? _`AniList isn't answering, so this is your progress from ${dStamp(alAt)}.` : _`Couldn't load your progress from AniList.`}</b> ${esc(alErr.msg)} <span class="alcd"></span></p><button type="button" class="lk" data-act="al-retry">${_`Try again now`}</button></div>` : "";
  el.innerHTML = `${warn}<div class="hmain">
    <div class="hsay"><h2>${esc(say)}</h2><p>${esc(more)}</p>
      ${ok && now <= d.end ? `<div class="hbar" role="img" aria-label="${esc(_`You're ${pct}% through your list and ${ypct}% through ${S.year}`)}"><i style="width:${pct}%"></i>${now >= d.jan ? `<b style="left:${ypct}%"></b>` : ""}</div><p class="hkey"><span>${_`${pct}% of the time on your list`}</span>${now >= d.jan ? `<span class="yr">${_`${ypct}% of ${S.year} gone`}</span>` : ""}</p>` : ""}
      ${S.user && !ok && !alErr ? `<p class="hload">${_`Loading your progress from AniList…`}</p>` : ""}
      ${!S.user ? `<p>${_`Connect AniList to see what you've finished and whether you're on track.`} <button type="button" class="lk" data-act="user">${_`Connect AniList`}</button></p>` : ""}
      ${recent.length ? `<p class="hrec">${_`Recently finished:`} ${recent.map(x => `<button type="button" class="lk" data-open="${esc(key(x.m))}">${esc(x.m.title)}</button>`).join(_(", "))}</p>` : ""}
      ${fact ? `<p class="hfact">${esc(fact)}</p>` : ""}</div>
    ${pick ? `<div class="hnext"><button type="button" class="hcov" data-open="${esc(key(pick.m))}" aria-label="${esc(_`${pick.m.title}, details`)}"${tint(pick.m)}>${coverImg(pick.m, false)}</button><div><span class="hl">${kind(pick.m) === "a" ? _`Watch next` : _`Read next`}</span><button type="button" class="hnt" data-open="${esc(key(pick.m))}">${esc(pick.m.title)}</button><p>${esc(pick.why)}</p>${cands.length > 1 ? `<div class="hna"><button type="button" class="lk" data-act="next-other">${_`Something else`}</button><button type="button" class="lk" data-act="surprise">${_`Surprise me`}</button></div>` : ""}</div></div>` : ""}
  </div><button type="button" class="ib bare hclose" data-act="hello-hide" aria-label="${_`Hide this until next time`}" title="${_`Hide this until next time`}">${ic("x")}</button>`;
  tickAL();
}
