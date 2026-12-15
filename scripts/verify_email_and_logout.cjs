const fs = require('fs');
const path = require('path');

const landingHtml = fs.readFileSync(path.join(__dirname, '..', 'stitch-designs', 'landing_page.html'), 'utf8');
const userDashHtml = fs.readFileSync(path.join(__dirname, '..', 'stitch-designs', 'user_dashboard.html'), 'utf8');
const storeHtml = fs.readFileSync(path.join(__dirname, '..', 'stitch-designs', 'storefront_home.html'), 'utf8');

console.log('--- Landing Page ---');
console.log('guest-email:', landingHtml.includes('id="guest-email"'));
console.log('chk-login-email:', landingHtml.includes('id="chk-login-email"'));
console.log('header-buyer-pill:', landingHtml.includes('id="header-buyer-pill"'));
console.log('handleHeaderBuyerLogout:', landingHtml.includes('handleHeaderBuyerLogout'));

console.log('\n--- User Dashboard ---');
console.log('header-logout-btn:', userDashHtml.includes('id="header-logout-btn"'));
console.log('handleBuyerLogout:', userDashHtml.includes('handleBuyerLogout'));
console.log('portal-tab-orders:', userDashHtml.includes('id="portal-tab-orders"'));
console.log('portal-tab-tickets:', userDashHtml.includes('id="portal-tab-tickets"'));
console.log('portal-tab-warranty:', userDashHtml.includes('id="portal-tab-warranty"'));
console.log('portal-tab-profile:', userDashHtml.includes('id="portal-tab-profile"'));
console.log('portal-tab-wallet:', userDashHtml.includes('id="portal-tab-wallet"'));
console.log('portal-tab-feedback:', userDashHtml.includes('id="portal-tab-feedback"'));
console.log('portal-tab-addresses:', userDashHtml.includes('id="portal-tab-addresses"'));

console.log('\n--- Storefront Home ---');
console.log('handleStorefrontLogout:', storeHtml.includes('handleStorefrontLogout'));

