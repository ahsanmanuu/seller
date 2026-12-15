const fs = require('fs');

let css = fs.readFileSync('stitch-designs/platform_theme.css', 'utf8');
const search = `.material-symbols-outlined,
.material-symbols-outlined *,
.material-icons,
.material-icons *,
[data-icon],
[data-icon] * {
  font-family: 'Material Symbols Outlined' !important;
  font-style: normal !important;
  font-weight: normal !important;
  font-variant: normal !important;
  text-transform: none !important;
  line-height: 1 !important;
  letter-spacing: normal !important;
  display: inline-block !important;`;

const replace = `.material-symbols-outlined:not(.hidden):not([style*="display: none"]):not([style*="display:none"]),
.material-symbols-outlined:not(.hidden):not([style*="display: none"]):not([style*="display:none"]) *,
.material-icons:not(.hidden):not([style*="display: none"]):not([style*="display:none"]),
.material-icons:not(.hidden):not([style*="display: none"]):not([style*="display:none"]) *,
[data-icon]:not(.hidden):not([style*="display: none"]):not([style*="display:none"]),
[data-icon]:not(.hidden):not([style*="display: none"]):not([style*="display:none"]) * {
  font-family: 'Material Symbols Outlined' !important;
  font-style: normal !important;
  font-weight: normal !important;
  font-variant: normal !important;
  text-transform: none !important;
  line-height: 1 !important;
  letter-spacing: normal !important;
  display: inline-block !important;`;

const isCrlf = css.includes('\r\n');
const s = isCrlf ? search.replace(/\n/g, '\r\n') : search;
const r = isCrlf ? replace.replace(/\n/g, '\r\n') : replace;

if (css.includes(s)) {
  css = css.replace(s, r);
  css += (isCrlf ? '\r\n' : '\n') + `.hidden, .sort-check-icon.hidden, [style*="display: none"], [style*="display:none"] { display: none !important; }` + (isCrlf ? '\r\n' : '\n');
  fs.writeFileSync('stitch-designs/platform_theme.css', css);
  console.log('Successfully patched stitch-designs/platform_theme.css!');
} else {
  console.log('Search block not matched.');
}

