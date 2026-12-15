import fs from 'fs';
import path from 'path';

const landingPath = path.join(process.cwd(), 'stitch-designs', 'landing_page.html');
let html = fs.readFileSync(landingPath, 'utf8');

// Update all 4 hero forms to ensure clicking Start Free Trial immediately opens the login modal
for (let i = 0; i < 4; i++) {
  const oldInput = `<input id="hero-store-input-${i}" type="text" placeholder="`;
  // Replace required on input
  const inputRegex = new RegExp(`(<input id="hero-store-input-${i}"[^>]*?) required>`, 'g');
  if (inputRegex.test(html)) {
    html = html.replace(inputRegex, '$1>');
    console.log(`✓ Removed required from hero input ${i}`);
  }
}

// Add onclick="window.handleHeroStart(event)" to all 4 hero submit buttons
const oldHeroBtnRegex = /<button type="submit" class="w-full sm:w-auto px-6 py-3.5 rounded-xl text-sm font-bold text-white bg-gradient-to-r ([^"]+)"/g;
html = html.replace(oldHeroBtnRegex, '<button type="submit" onclick="window.handleHeroStart(event)" class="w-full sm:w-auto px-6 py-3.5 rounded-xl text-sm font-bold text-white bg-gradient-to-r $1"');
console.log('✓ Added onclick="window.handleHeroStart(event)" to hero submit buttons');

fs.writeFileSync(landingPath, html, 'utf8');
console.log('Hero buttons updated.');

