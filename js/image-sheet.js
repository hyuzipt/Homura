"use strict";

const toBlob = cv => new Promise((res, rej) => cv.toBlob(b => (b ? res(b) : rej(new Error("no blob"))), "image/png"));
let imgURLs = [], partLinks = [];
function openImage() {
  const n = items().length; if (n < GOAL) return toast(_n(GOAL - n, "Add {0} more title first.", "Add {0} more titles first."));
  hideToast();
  if (!THEMES[S.imgTheme]) S.imgTheme = "light";
  openSheet(`${shd(_`Make image`)}
  <div class="field"><span>${_`Theme`}</span><div class="themes" id="themes" role="group">${Object.entries(THEMES).map(([id, t]) => `<button type="button" data-theme-id="${id}" aria-pressed="${id === S.imgTheme}"><img src="assets/themes/${id}.webp" alt="" width="300" height="225" loading="lazy" decoding="async"><b>${_(t.name)}</b><small>${_(t.note)}</small></button>`).join("")}</div></div>
  <div class="opts"><div class="field"><span>${_`Layout`}</span>${seg("lay", "v", [["one", _`One image`], ["parts", _`Parts for AniList`]], S.imgMode)}<small id="layhelp"></small></div>
  <div class="field"><span>${_`Titles in`}</span>${seg("itl", "v", Object.entries(TITLES).map(([v, l]) => [v, _(l)]), S.tl)}</div>
  <div class="field"><span>${_`Other text in`}</span>${seg("ilg", "v", Object.entries(LANGS), lang())}</div></div>
  ${shown(items()).some(is18) ? `<div class="field"><label class="chk"><input type="checkbox" id="iblur"${S.blurImg ? " checked" : ""}> ${_`Blur 18+ covers`}</label></div>` : ""}
  <div class="sact stick"><button type="button" class="btn primary" id="gen">${_`Make image`}</button></div>`, "wide");
  const help = () => $("#layhelp").textContent = S.imgMode === "one" ? _`Everything on one picture.` : _`Several panels that line up like a manga page in an AniList post, with the code to post them.`; help();
  onSeg("lay", v => { S.imgMode = v; save(); help(); });
  onSeg("itl", v => { S.tl = v; save(); relabel(); });
  onSeg("ilg", v => { S.lang = v; save(); relabel(); openImage(); });
  $$("#themes button").forEach(b => b.onclick = () => { S.imgTheme = b.dataset.themeId; save(); $$("#themes button").forEach(x => x.setAttribute("aria-pressed", String(x === b))); });
  const ib = $("#iblur"); if (ib) ib.onchange = () => { S.blurImg = ib.checked; save(); };
  $("#gen").onclick = makeImage;
  const on = $("#themes [aria-pressed=true]"); if (on) on.focus({ preventScroll: true });
}
async function makeImage() {
  const one = S.imgMode !== "parts", th = themeOf(S.imgTheme), total = shown(items()).length; let got = 0;
  if (!total) return toast(_`Every title in this list is hidden.`, { kind: "bad" });
  const tk = openSheet(`${shd(_`Drawing your image`)}<div class="drawing"><div class="hbar"><i id="gbar"></i></div><p id="gprog" aria-live="polite">${_`Getting the fonts…`}</p></div><div class="sact"><button type="button" class="lk" id="gstop">${_`Back to options`}</button></div>`);
  $("#gstop").onclick = openImage;
  const live = () => tk === sheetTok, say = (t, p) => { if (!live()) return; $("#gprog").textContent = t; $("#gbar").style.width = p + "%"; };
  const tick = () => { got++; say(_`Getting covers, ${Math.min(got, total)} of ${total}`, 5 + 85 * Math.min(1, got / total)); };
  try {
    await loadFonts(th); if (!live()) return;
    say(_`Getting covers, ${0} of ${total}`, 5);
    const base = `${S.name || "my"}-${S.year}-resolution`.replace(/[^\w.-]+/g, "-"), out = []; let missing = 0, rows = null;
    if (one) { const r = await drawOne(th, tick); if (!live()) return; say(_`Finishing up…`, 96); missing = r.missing; out.push({ blob: await toBlob(r.cv), name: `${base}-${S.imgTheme}.png` }); }
    else {
      rows = planParts(th); rows.forEach((r, i) => sizeRow(r, !i, th)); let idx = 0;
      for (const [ri, row] of rows.entries()) for (const [ui, u] of row.units.entries()) {
        const r = await drawPanel(u, row.H, !ri && !ui, th, tick); if (!live()) return;
        missing += r.missing; u.idx = ++idx; out.push({ blob: await toBlob(r.cv), name: `${base}-${S.imgTheme}-${idx}.png`, label: u.g.l + (u.parts ? _(", ") + _`${u.part} of ${u.parts}` : "") });
      }
    }
    if (live()) showImage(one, out, rows, missing, base);
  } catch (e) {
    console.error(e); if (!live()) return;
    openSheet(`${shd(_`The image didn't work`)}<p>${_`Something went wrong while drawing it. Check your connection and try again.`}</p><div class="sact"><button type="button" class="btn primary" id="gre">${_`Try again`}</button><button type="button" class="lk" id="gback">${_`Back to options`}</button></div>`);
    $("#gre").onclick = makeImage; $("#gback").onclick = openImage;
  }
}
function showImage(one, out, rows, missing, base) {
  imgURLs.forEach(x => URL.revokeObjectURL(x)); imgURLs = out.map(o => URL.createObjectURL(o.blob));
  if (partLinks.length !== out.length) partLinks = out.map(() => "");
  let files = null, canShare = false; try { files = out.map(o => new File([o.blob], o.name, { type: "image/png" })); canShare = !!(navigator.canShare && navigator.canShare({ files })); } catch (e) {}
  const note = [missing ? _n(missing, "{0} cover couldn't load, so its color is used instead.", "{0} covers couldn't load, so their colors are used instead.") : "", S.user && alErr ? (alSig ? _`AniList isn't answering, so this uses your last known progress.` : _`AniList isn't answering, so your progress isn't included.`) : ""].filter(Boolean).join(" ");
  const dl = (i, cls, l, id = "") => `<a class="${cls}" href="${imgURLs[i]}" download="${esc(out[i].name)}"${id ? ` id="${id}"` : ""}>${l}</a>`;
  openSheet(`${shd(one ? _`Your image` : _`Your panels`, note)}
  ${one ? `<a href="${imgURLs[0]}" target="_blank" rel="noopener" title="${_`Open full size`}"><img class="preview" src="${imgURLs[0]}" alt="${esc(resTitle())}"></a>`
    : `<div class="collage">${rows.map(r => `<div class="crow">${r.units.map(u => `<a href="${imgURLs[u.idx - 1]}" target="_blank" rel="noopener" style="width:${PCT[u.size]}%" title="${esc(out[u.idx - 1].label)}"><img src="${imgURLs[u.idx - 1]}" alt="${esc(out[u.idx - 1].label)}"></a>`).join("")}</div>`).join("")}</div>`}
  <div class="sact">${one ? dl(0, "btn primary", ic("dl") + _`Download image`, "gdl") : `<button type="button" class="btn primary" id="gzip">${ic("dl")}${_`Download all panels (.zip)`}</button>`}${canShare ? `<button type="button" class="btn" id="gsh">${_`Share`}</button>` : ""}<button type="button" class="btn" id="gopt">${_`Change options`}</button><button type="button" class="lk" id="gcp">${_`Copy the list as text`}</button></div>
  ${one ? "" : `<h3 class="sub2">${_`Post it on AniList`}</h3><p class="small">${_`Upload each panel to an image host, such as Postimages, and paste its direct link here. The code below fits the panels side by side.`}</p>
  <div class="plinks">${out.map((o, i) => `<label class="field"><span>${i + 1}. ${esc(o.label)} ${dl(i, "lk", _`download`)}</span><input type="url" data-plink="${i}" value="${esc(partLinks[i])}" placeholder="https://i.postimg.cc/…" autocomplete="off" spellcheck="false"></label>`).join("")}</div>
  <div class="field"><span>${_`Panel widths`}</span>${seg("aunit", "v", [["pct", _`Percent`], ["px", _`Pixels`]], "pct")}<small>${_`Percent fits both your profile and the home feed. If AniList shows the wrong size, try pixels.`}</small></div>
  <label class="field"><span>${_`AniList code`}</span><textarea id="acode" readonly rows="4"></textarea></label><div class="sact"><button type="button" class="btn" id="gac">${_`Copy AniList code`}</button></div>`}`, "wide");
  $("#gopt").onclick = openImage;
  if (one) $("#gdl").onclick = () => toast(_`Image downloaded.`);
  else {
    $("#gzip").onclick = async e => { const b = e.currentTarget; b.disabled = true; try { saveBlob(await makeZip(out), `${base}-panels.zip`); toast(_`Downloaded ${out.length} panels.`); } catch (x) { toast(_`Couldn't make the .zip. Download the panels one by one instead.`, { kind: "bad" }); } b.disabled = false; };
    let unit = "pct"; const code = () => rows.map(r => r.units.map(u => `img${unit === "pct" ? PCT[u.size] + "%" : DISP[u.size]}(${(partLinks[u.idx - 1] || "").trim() || `PASTE_LINK_${u.idx}`})`).join(" ")).join("\n"), upd = () => $("#acode").value = code(); upd();
    onSeg("aunit", v => { unit = v; upd(); });
    $$("[data-plink]").forEach(i => i.oninput = () => { partLinks[+i.dataset.plink] = i.value; upd(); });
    $("#gac").onclick = async () => { const left = partLinks.filter(x => !x.trim()).length, ok = await copyText(code()); toast(!ok ? _`Your browser blocked copying.` : left ? _n(left, "Copied, but {0} link is still missing.", "Copied, but {0} links are still missing.") : _`Copied. Paste it into a new activity on AniList.`, ok ? {} : { kind: "bad" }); };
  }
  if (canShare) $("#gsh").onclick = () => navigator.share({ files, title: resTitle() }).catch(e => { if (e.name !== "AbortError") toast(_`Sharing didn't work. Download it instead.`, { kind: "bad" }); });
  $("#gcp").onclick = async () => { const txt = `${resTitle()} (${headText().by})\n` + groupsOf().map(g => `\n${g.l}\n` + g.it.map(m => `- ${m.title} ${m.url}`).join("\n")).join("\n") + "\n", ok = await copyText(txt); toast(ok ? _`List copied.` : _`Your browser blocked copying.`, ok ? {} : { kind: "bad" }); };
}
