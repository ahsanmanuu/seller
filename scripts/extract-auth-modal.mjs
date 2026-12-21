import fs from 'fs';

const src = fs.readFileSync('stitch-designs/landing_page.html', 'utf8');
const lines = src.split('\n');

// 1-indexed inclusive ranges from landing_page.html:
//   3923..5501 => toggleAuthModal, switchUserAuthTab, ..., handleAuthSubmit (complete)
//   5502..5518 => sellerShowToast
const slice = (a, b) => lines.slice(a - 1, b).join('\n');

const controllers = slice(3923, 5501);
const toast = slice(5502, 5518);

const out = `${controllers}\n\n${toast}\n\n// Alias used by platform_theme.js to delegate to this full controller.\nwindow.openFullAuthModal = window.toggleAuthModal;\n`;

fs.writeFileSync('public/static/auth-modal.js', out, 'utf8');
console.log('auth-modal.js lines:', out.split('\n').length);
