// Overí licencie obrázkov, ktoré majú názov súboru z Wikimedia Commons.
// Použitie: node tools/licencie-commons.mjs <priecinok-s-obrazkami> [--zapis]
//   bez --zapis: iba vypíše tabuľku
//   s --zapis:   vytvorí v priečinku súbor LICENCIE.md (autor, licencia, odkaz)
import fs from 'node:fs';
import path from 'node:path';

const dir = process.argv[2];
const zapis = process.argv.includes('--zapis');
if (!dir) { console.error('Zadaj priečinok s obrázkami.'); process.exit(1); }

const UA = 'ziacke-aplikacie-kontrola-licencii/1.0';
const FREE = /^(cc0|public domain|pd|cc[ -]by|cc[ -]by-sa|attribution|gfdl)/i;
const strip = s => (s || '').replace(/<[^>]*>/g, '').replace(/&amp;/g, '&').replace(/\s+/g, ' ').trim();

const files = fs.readdirSync(dir).filter(f => /\.(jpe?g|png|webp|gif)$/i.test(f));
const rows = [];
for (const f of files) {
  const title = 'File:' + f.replace(/ /g, '_');
  const url = 'https://commons.wikimedia.org/w/api.php?action=query&format=json&prop=imageinfo&iiprop=extmetadata&titles=' + encodeURIComponent(title);
  let r = null;
  for (let pokus = 0; pokus < 5 && !r; pokus++) {
    try {
      const res = await fetch(url, { headers: { 'User-Agent': UA } });
      if (res.ok) r = await res.json(); else await new Promise(k => setTimeout(k, 3000 * (pokus + 1)));
    } catch { await new Promise(k => setTimeout(k, 3000)); }
  }
  const page = r && r.query && Object.values(r.query.pages)[0];
  const m = page && page.imageinfo && page.imageinfo[0].extmetadata;
  if (!m) { rows.push({ f, ok: false, licencia: 'NENÁJDENÉ na Commons', autor: '', odkaz: '' }); continue; }
  const lic = strip(m.LicenseShortName && m.LicenseShortName.value);
  rows.push({
    f, ok: FREE.test(lic), licencia: lic || '?', autor: strip(m.Artist && m.Artist.value).slice(0, 80),
    odkaz: 'https://commons.wikimedia.org/wiki/' + encodeURI(title),
  });
  await new Promise(r => setTimeout(r, 700));
}
for (const x of rows) console.log((x.ok ? 'OK   ' : 'CHYBA'), x.f, '|', x.licencia, '|', x.autor);
console.log(`\nVoľné: ${rows.filter(x => x.ok).length} / ${rows.length}`);
if (zapis) {
  const md = ['# Zdroje a licencie obrázkov', '', '| Súbor | Autor | Licencia | Zdroj |', '|---|---|---|---|',
    ...rows.map(x => `| ${x.f} | ${x.autor} | ${x.licencia} | ${x.odkaz ? `[Commons](${x.odkaz})` : ''} |`), ''].join('\n');
  fs.writeFileSync(path.join(dir, 'LICENCIE.md'), md);
}
