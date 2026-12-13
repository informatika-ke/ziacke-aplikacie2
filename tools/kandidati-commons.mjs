// Vypíše kandidátov z Wikimedia Commons (názov, licencia, rozmer) pre hľadaný výraz.
// Použitie: node tools/kandidati-commons.mjs "výraz1" "výraz2" ...
const UA = 'ziacke-aplikacie-obrazky/1.0';
const strip = s => (s || '').replace(/<[^>]*>/g, '').replace(/\s+/g, ' ').trim();
for (const q of process.argv.slice(2)) {
  const url = 'https://commons.wikimedia.org/w/api.php?action=query&format=json&generator=search&gsrnamespace=6&gsrlimit=10&prop=imageinfo&iiprop=extmetadata|size|mime&gsrsearch='
    + encodeURIComponent(q + ' filetype:bitmap');
  let r = null;
  for (let i = 0; i < 5 && !r; i++) { try { const x = await fetch(url, { headers: { 'User-Agent': UA } }); if (x.ok) r = await x.json(); else await new Promise(k => setTimeout(k, 4000)); } catch { await new Promise(k => setTimeout(k, 4000)); } }
  console.log('\n## ' + q);
  const pages = r && r.query ? Object.values(r.query.pages).sort((a, b) => a.index - b.index) : [];
  for (const p of pages) {
    const ii = p.imageinfo && p.imageinfo[0]; if (!ii) continue;
    console.log(`${ii.width}x${ii.height} | ${strip(ii.extmetadata.LicenseShortName && ii.extmetadata.LicenseShortName.value)} | ${p.title}`);
  }
  await new Promise(k => setTimeout(k, 2500));
}
