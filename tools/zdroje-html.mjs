// Vytvorí zdroje.html (autori a licencie obrázkov) v priečinku aplikácie.
// Použitie: node tools/zdroje-html.mjs <priecinok-aplikacie> [mapovanie.txt]
// Zdroje: LICENCIE.json (od stiahni-commons.mjs) + voliteľne mapovanie "povodny-nazov.jpg -> novy.jpg" (obrázky z Commons, premenované).
import fs from 'node:fs';
import path from 'node:path';
const app = process.argv[2], mapFile = process.argv[3];
const img = path.join(app, process.env.IMG || '03_OBRAZKY');
const lic = JSON.parse(fs.readFileSync(path.join(img, 'LICENCIE.json'), 'utf8'));
const strip = s => (s || '').replace(/<[^>]*>/g, '').replace(/&amp;/g, '&').replace(/\s+/g, ' ').trim();
const wait = ms => new Promise(r => setTimeout(r, ms));
if (mapFile) {
  for (const line of fs.readFileSync(mapFile, 'utf8').split(/\r?\n/)) {
    const m = line.match(/^(\S.*?\.(?:jpe?g|png))\s*->\s*(\S+\.jpg)/i);
    if (!m || lic[m[2]] || !fs.existsSync(path.join(img, m[2]))) continue;
    const title = 'File:' + m[1].replace(/ /g, '_');
    const url = 'https://commons.wikimedia.org/w/api.php?action=query&format=json&prop=imageinfo&iiprop=extmetadata&titles=' + encodeURIComponent(title);
    let r = null;
    for (let i = 0; i < 5 && !r; i++) { try { const x = await fetch(url, { headers: { 'User-Agent': 'ziacke-aplikacie-obrazky/1.0' } }); if (x.ok) r = await x.json(); else await wait(4000); } catch { await wait(4000); } }
    const e = r && r.query && Object.values(r.query.pages)[0].imageinfo && Object.values(r.query.pages)[0].imageinfo[0].extmetadata;
    if (e) lic[m[2]] = { titul: title.replace(/_/g, ' '), autor: strip(e.Artist && e.Artist.value).slice(0, 90), licencia: strip(e.LicenseShortName && e.LicenseShortName.value), odkaz: 'https://commons.wikimedia.org/wiki/' + encodeURI(title) };
    else console.log('bez licencie:', m[1]);
    await wait(900);
  }
  fs.writeFileSync(path.join(img, 'LICENCIE.json'), JSON.stringify(lic, null, 1));
}
const esc = s => String(s).replace(/&/g, '&amp;').replace(/</g, '&lt;');
const rows = Object.entries(lic).sort(([a], [b]) => a.localeCompare(b, 'en', { numeric: true }))
  .map(([f, x]) => `<tr><td>${esc(f)}</td><td>${esc(x.autor || '—')}</td><td>${esc(x.licencia)}</td><td><a href="${esc(x.odkaz)}" rel="noopener">${esc(x.titul.replace(/^File:/, ''))}</a></td></tr>`).join('\n');
fs.writeFileSync(path.join(app, 'zdroje.html'), `<!DOCTYPE html>
<html lang="sk"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1">
<title>Zdroje obrázkov</title>
<style>body{font-family:system-ui,sans-serif;max-width:1000px;margin:1.5rem auto;padding:0 1rem}table{border-collapse:collapse;width:100%;font-size:.9rem}td,th{border:1px solid #ccc;padding:.35rem .5rem;text-align:left}th{background:#f3f3f3}</style>
</head><body><h1>Zdroje obrázkov</h1>
<p>Fotografie pochádzajú z <a href="https://commons.wikimedia.org" rel="noopener">Wikimedia Commons</a> a sú zverejnené pod voľnými licenciami (CC0, CC BY, CC BY-SA, verejná doména). Autori sú uvedení nižšie.</p>
<p><a href="index.html">← Späť do aplikácie</a></p>
<table><thead><tr><th>Súbor v aplikácii</th><th>Autor</th><th>Licencia</th><th>Originál</th></tr></thead><tbody>
${rows}
</tbody></table></body></html>
`);
console.log('zdroje.html:', Object.keys(lic).length, 'obrázkov');
