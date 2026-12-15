const fs = require('fs');
let html = fs.readFileSync('stitch-designs/seller_dashboard.html', 'utf8');

// Replace mojibake characters
html = html.split('â— ').join('● ');
html = html.split('âœ“').join('✓');
html = html.split('â€¢').join('•');

// Fix store age display in Section 2 so it never overflows
const oldAgeTarget = `<div id="profile-store-age" class="text-xs font-bold font-mono text-emerald-500 mt-0.5">5 Years, 0 Months (Established)</div>`;
const newAgeReplacement = `<div id="profile-store-age" class="text-xs font-bold font-mono text-emerald-500 mt-0.5 leading-snug">5 Years, 0 Months</div>
            <div id="profile-store-age-sub" class="text-[10px] font-mono text-emerald-400/80 truncate">Established Sovereign Merchant</div>`;

if (html.includes(oldAgeTarget)) {
  html = html.replace(oldAgeTarget, newAgeReplacement);
  console.log('Replaced oldAgeTarget successfully');
} else {
  console.log('oldAgeTarget not matched verbatim, checking with regex');
  html = html.replace(/<div id="profile-store-age"[^>]*>[^<]*<\/div>/, newAgeReplacement);
}

// Update the js populator in openMerchantProfileModal to split storeAge cleanly
const oldJs = `if (data.storeAge && document.getElementById('profile-store-age')) document.getElementById('profile-store-age').textContent = data.storeAge;`;
const newJs = `if (data.storeAge && document.getElementById('profile-store-age')) {
          const parts = data.storeAge.split('(');
          document.getElementById('profile-store-age').textContent = parts[0].trim();
          const sub = document.getElementById('profile-store-age-sub');
          if (sub && parts[1]) sub.textContent = parts[1].replace(')', '').trim();
        }`;

if (html.includes(oldJs)) {
  html = html.replace(oldJs, newJs);
  console.log('Replaced JS populator successfully');
}

fs.writeFileSync('stitch-designs/seller_dashboard.html', html, 'utf8');
console.log('Done refining seller_dashboard.html');

