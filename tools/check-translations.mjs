// lists missing and unused translations
import fs from "node:fs";
import vm from "node:vm";
const dir = new URL("../", import.meta.url), read = f => fs.readFileSync(new URL(f, dir), "utf8");
const keys = new Set(), files = fs.readdirSync(new URL("js/", dir)).filter(f => f.endsWith(".js") && f !== "lang-ja.js" && f !== "i18n.js");
const str = s => vm.runInNewContext(s);
for (const f of files) {
  const s = read("js/" + f);
  for (const m of s.matchAll(/(?<![\w$.])_`/g)) {
    let i = m.index + 2, k = "", n = 0;
    while (s[i] !== "`") {
      if (s[i] === "$" && s[i + 1] === "{") {
        k += `{${n++}}`; i += 2; let d = 1, q = 0;
        const skip = () => { while (d) { const c = s[i]; if (c === "`") { i++; tpl(); continue; } if (c === '"' || c === "'") { i++; while (s[i] !== c) i += s[i] === "\\" ? 2 : 1; } else if (c === "{") d++; else if (c === "}") d--; i++; } };
        const tpl = () => { while (s[i] !== "`") { if (s[i] === "$" && s[i + 1] === "{") { i += 2; const keep = d; d = 1; skip(); d = keep; } else i++; } i++; };
        skip();
      } else k += s[i++];
    }
    keys.add(k);
  }
  for (const m of s.matchAll(/(?<![\w$.])_\(("(?:[^"\\]|\\.)*")/g)) keys.add(str(m[1]));
  for (const m of s.matchAll(/_n\([^"`]*("(?:[^"\\]|\\.)*"),\s*("(?:[^"\\]|\\.)*")/g)) keys.add(str(m[2]));
  const block = (re, pick) => { const m = s.match(re); if (m) for (const x of m[1].matchAll(pick)) keys.add(x[1]); };
  for (const n of ["ORDERS", "TITLES", "FMT", "KIND", "KINDS", "REL", "DROPS", "DROP_HELP", "AL_LABEL"]) block(new RegExp(`\\b${n}\\s*=\\s*\\{([^}]*)\\}`), /:\s*"([^"]+)"/g);
  block(/GENRES = \[([^\]]*)\]/, /"([^"]+)"/g); for (const m of s.matchAll(/ADULT = "([^"]+)"/g)) keys.add(m[1]); block(/INKS=\[(.*)\];/, /\["([^"]+)"/g);
  for (const m of s.matchAll(/noun:"([^"]+)"/g)) keys.add("Search " + m[1]);
  if (f === "discover.js") for (const m of s.matchAll(/title: "([^"]+)"|(?:ANIME|MANGA|NOVEL): "([^"]{2,})"/g)) keys.add(m[1] || m[2]);
  if (f === "themes.js") for (const m of s.matchAll(/(?:name|note): "([^"]+)"/g)) keys.add(m[1]);
}
for (const w of ["episodes", "chapters", "volumes"]) keys.add("{0} " + w);
for (const m of read("index.html").matchAll(/data-t>([^<]+)</g)) keys.add(m[1]);
for (const m of read("index.html").matchAll(/data-t-label="([^"]+)"/g)) keys.add(m[1]);
const JA = vm.runInNewContext("const DICT={ja:{}};" + read("js/lang-ja.js").replace('"use strict";', "") + ";DICT.ja");
const slots = s => [...new Set(s.match(/\{\d\}/g) || [])].sort().join();
const missing = [...keys].filter(k => !(k in JA)), unused = Object.keys(JA).filter(k => !keys.has(k)), odd = Object.keys(JA).filter(k => keys.has(k) && [...slots(JA[k]).split(",")].some(x => x && !k.includes(x)));
if (process.argv.includes("--json")) console.log(JSON.stringify(missing));
else {
  console.log(`${keys.size} phrases, ${missing.length} missing, ${unused.length} unused, ${odd.length} with a wrong {number}`);
  for (const [t, l] of [["Missing", missing], ["Unused", unused], ["Wrong {number}", odd]]) if (l.length) console.log(`\n${t}:\n` + l.map(k => "  " + k).join("\n"));
  process.exitCode = missing.length || odd.length ? 1 : 0;
}
