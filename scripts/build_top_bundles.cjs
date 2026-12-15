const { fork } = require('child_process');

const langs = ['fr', 'hi', 'es', 'de', 'ta', 'te', 'bn', 'kn', 'pa', 'mr', 'gu', 'ur', 'ar', 'ja', 'zh-CN', 'pt', 'it', 'ru', 'ko'];

async function runAll() {
  console.log('Starting parallel bundle builds for languages:', langs.join(', '));
  // Run 3 languages at a time to stay within gentle rate limits
  const pool = 3;
  for (let i = 0; i < langs.length; i += pool) {
    const chunk = langs.slice(i, i + pool);
    console.log(`\n=== Building chunk: ${chunk.join(', ')} ===`);
    await Promise.all(chunk.map(lang => {
      return new Promise((resolve) => {
        const p = fork('scripts/build_language_bundle.cjs', [lang]);
        p.on('exit', () => resolve());
      });
    }));
  }
  console.log('\nAll language bundles built successfully!');
}

runAll().catch(console.error);

