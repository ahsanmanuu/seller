const fs = require('fs');
const path = require('path');

const files = [
  'stitch-designs/seller_dashboard.html',
  'stitch-designs/seller_orders.html',
  'stitch-designs/seller_typography.html',
  'stitch-designs/theme_studio.html'
];

files.forEach(file => {
  const content = fs.readFileSync(file, 'utf8');
  console.log(`\n=== Inspecting ${file} ===`);
  
  // Find all buttons
  const buttonMatches = content.match(/<button[^>]*>[\s\S]*?<\/button>/gi) || [];
  console.log(`Total buttons found: ${buttonMatches.length}`);
  
  let potentialDarkInLight = 0;
  buttonMatches.forEach((btn, idx) => {
    const classMatch = btn.match(/class=["']([^"']*)["']/i);
    const cls = classMatch ? classMatch[1] : '';
    // Look for dark backgrounds that are not prefixed with dark:
    // e.g., bg-slate-900, bg-slate-800, bg-gray-900, bg-[#..., etc.
    const tokens = cls.split(/\s+/);
    tokens.forEach(tok => {
      if (/^bg-(slate|gray|zinc|neutral)-(800|900|950)/.test(tok) || /^bg-\[#(0|1)/.test(tok)) {
        console.log(`  Button #${idx} has dark background without dark: prefix -> class: "${cls}"`);
        potentialDarkInLight++;
      }
    });
  });

  // Find all select elements
  const selectMatches = content.match(/<select[^>]*>[\s\S]*?<\/select>/gi) || [];
  console.log(`Total selects found: ${selectMatches.length}`);
  selectMatches.forEach((sel, idx) => {
    const classMatch = sel.match(/class=["']([^"']*)["']/i);
    const idMatch = sel.match(/id=["']([^"']*)["']/i);
    const id = idMatch ? idMatch[1] : `select-${idx}`;
    const cls = classMatch ? classMatch[1] : '';
    const hasOptions = sel.includes('<option');
    console.log(`  Select #${idx} id="${id}" class="${cls}" hasOptions=${hasOptions}`);
  });
});

