const https = require('https');
const fs = require('fs');
const path = require('path');

const targetLang = process.argv[2] || 'ml';
const strings = JSON.parse(fs.readFileSync('scripts/real_translatable_strings.json', 'utf8'));

const outDir = path.join('stitch-designs', 'translations');
if (!fs.existsSync(outDir)) {
  fs.mkdirSync(outDir, { recursive: true });
}
const outFile = path.join(outDir, `${targetLang}.json`);

let existing = {};
if (fs.existsSync(outFile)) {
  try {
    existing = JSON.parse(fs.readFileSync(outFile, 'utf8'));
  } catch (e) {}
}

function translateGtx(text, lang) {
  return new Promise((resolve) => {
    // If text already translated and not empty
    if (existing[text] && existing[text] !== text) {
      return resolve(existing[text]);
    }
    const tl = lang === 'zh-CN' ? 'zh-CN' : lang;
    const url = 'https://translate.googleapis.com/translate_a/single?client=dict-chrome-ex&sl=en&tl=' + encodeURIComponent(tl) + '&dt=t&q=' + encodeURIComponent(text);
    
    const req = https.get(url, (res) => {
      let d = '';
      res.on('data', c => d += c);
      res.on('end', () => {
        try {
          const json = JSON.parse(d);
          const t = json[0].map(item => item[0]).join('');
          resolve(t || text);
        } catch(e) { resolve(text); }
      });
    });
    req.on('error', () => resolve(text));
    req.setTimeout(4000, () => {
      req.destroy();
      resolve(text);
    });
  });
}

async function run() {
  console.log(`Building full translation bundle for: ${targetLang} (${strings.length} strings)...`);
  const t0 = Date.now();
  const concurrency = 25;
  const bundle = { ...existing };

  for (let i = 0; i < strings.length; i += concurrency) {
    const chunk = strings.slice(i, i + concurrency);
    const translatedChunk = await Promise.all(chunk.map(s => translateGtx(s, targetLang)));
    chunk.forEach((s, idx) => {
      bundle[s] = translatedChunk[idx];
    });
    if ((i + concurrency) % 250 === 0 || i + concurrency >= strings.length) {
      console.log(`Progress: ${Math.min(i + concurrency, strings.length)} / ${strings.length} (${Math.round((Math.min(i + concurrency, strings.length) / strings.length) * 100)}%)`);
      // Incremental save
      fs.writeFileSync(outFile, JSON.stringify(bundle, null, 2), 'utf8');
    }
  }

  fs.writeFileSync(outFile, JSON.stringify(bundle, null, 2), 'utf8');
  console.log(`Done! Saved ${Object.keys(bundle).length} translations to ${outFile} in ${Math.round((Date.now() - t0) / 1000)}s`);
}

run().catch(console.error);

