// Nájde na Wikimedia Commons voľné fotky podľa hľadaného výrazu, stiahne ich a zapíše licencie.
// Použitie: node tools/stiahni-commons.mjs <zoznam.json> <cielovy-priecinok>
// zoznam.json (hľadaj = vyhľadávanie, titul = presný názov súboru na Commons): [{ "subor": "l2_q1_1.jpg", "hladaj": "Notre-Dame de Paris flying buttresses" }, ...]
// Do cieľového priečinka uloží obrázky (šírka max. 1200 px) a súbor LICENCIE.json (autor, licencia, odkaz).
// Preskočí súbory, ktoré už existujú. Prijíma len CC0 / Public domain / CC BY / CC BY-SA.
import fs from 'node:fs';
import path from 'node:path';

const [, , zoznamPath, out] = process.argv;
if (!zoznamPath || !out) { console.error('node tools/stiahni-commons.mjs zoznam.json cielovy-priecinok'); process.exit(1); }
const UA = 'ziacke-aplikacie-obrazky/1.0';
const API = 'https://commons.wikimedia.org/w/api.php';
const FREE = /^(cc0|public domain|pd\b|cc[ -]by(-sa)?\b)/i;
const strip = s => (s || '').replace(/<[^>]*>/g, '').replace(/&amp;/g, '&').replace(/&#0?39;/g, "'").replace(/\s+/g, ' ').trim();
const wait = ms => new Promise(r => setTimeout(r, ms));

async function get(url, binary) {
  for (let i = 0; i < 6; i++) {
    try {
      const res = await fetch(url, { headers: { 'User-Agent': UA } });
      if (res.ok) return binary ? Buffer.from(await res.arrayBuffer()) : await res.json();
      await wait(4000 * (i + 1));
    } catch { await wait(4000); }
  }
  return null;
}

fs.mkdirSync(out, { recursive: true });
const licPath = path.join(out, 'LICENCIE.json');
const lic = fs.existsSync(licPath) ? JSON.parse(fs.readFileSync(licPath, 'utf8')) : {};
const items = JSON.parse(fs.readFileSync(zoznamPath, 'utf8'));

for (const it of items) {
  const cil = path.join(out, it.subor);
  if (fs.existsSync(cil)) { console.log('máme  ', it.subor); continue; }
  const q = it.titul
    ? `${API}?action=query&format=json&titles=${encodeURIComponent('File:' + it.titul)}&prop=imageinfo&iiprop=extmetadata|size|mime|url&iiurlwidth=1200`
    : `${API}?action=query&format=json&generator=search&gsrnamespace=6&gsrlimit=12&gsrsearch=${encodeURIComponent(it.hladaj + ' filetype:bitmap')}`
    + `&prop=imageinfo&iiprop=extmetadata|size|mime|url&iiurlwidth=1200`;
  const r = await get(q);
  await wait(2500);
  const pages = r && r.query ? Object.values(r.query.pages).sort((a, b) => a.index - b.index) : [];
  let best = null;
  for (const p of pages) {
    const ii = p.imageinfo && p.imageinfo[0];
    if (!ii || (!it.titul && (!/jpeg/.test(ii.mime) || ii.width < 1000))) continue;
    const m = ii.extmetadata || {};
    const l = strip(m.LicenseShortName && m.LicenseShortName.value);
    if (!FREE.test(l)) continue;
    if (/non-?free|fair use|\bnc\b|\bnd\b/i.test(l)) continue;
    best = { p, ii, l, autor: strip(m.Artist && m.Artist.value).slice(0, 90) };
    break;
  }
  if (!best) { console.log('NENÁJDENÉ', it.subor, '←', it.hladaj); continue; }
  const buf = await get(best.ii.thumburl || best.ii.url, true);
  await wait(2500);
  if (!buf) { console.log('CHYBA stiahnutia', it.subor); continue; }
  fs.writeFileSync(cil, buf);
  lic[it.subor] = { titul: best.p.title, autor: best.autor, licencia: best.l,
    odkaz: 'https://commons.wikimedia.org/wiki/' + encodeURI(best.p.title.replace(/ /g, '_')) };
  fs.writeFileSync(licPath, JSON.stringify(lic, null, 1));
  console.log('OK     ', it.subor, '←', best.p.title, '|', best.l, '|', best.autor);
}
