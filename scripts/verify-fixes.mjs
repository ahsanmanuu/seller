import fs from 'fs';

const base = './published/artisancrafts';
const indexHtml = fs.readFileSync(`${base}/index.html`, 'utf8');
const loginHtml = fs.readFileSync(`${base}/login.html`, 'utf8');
const registerHtml = fs.readFileSync(`${base}/register.html`, 'utf8');
const productHtml = fs.readFileSync(`${base}/product.html`, 'utf8');
const cartHtml = fs.readFileSync(`${base}/cart.html`, 'utf8');
const shopHtml = fs.readFileSync(`${base}/shop.html`, 'utf8');
const storeJs = fs.readFileSync(`${base}/assets/js/store.js`, 'utf8');
const productsJson = JSON.parse(fs.readFileSync(`${base}/data/products.json`, 'utf8'));

console.log('=== VERIFICATION OF FIXES ===');
console.log('1. about.html exists on disk:', fs.existsSync(`${base}/about.html`));
console.log('2. index.html navbar links to about.html:', indexHtml.includes('href="about.html"'));
console.log('3. index.html hero background:#a0a4b0 removed:', !indexHtml.includes('#a0a4b0'));
console.log('4. index.html hero has clickable link:', indexHtml.includes('href="shop.html"'));
console.log('5. index.html product cards link to product.html?id=:', indexHtml.includes('href="product.html?id='));
console.log('6. login.html has <form id="sovereign-login-form">:', loginHtml.includes('<form id="sovereign-login-form"'));
console.log('7. register.html has <form id="sovereign-register-form">:', registerHtml.includes('<form id="sovereign-register-form"'));
console.log('8. product.html has #sovereign-product-detail-container:', productHtml.includes('id="sovereign-product-detail-container"'));
console.log('9. product.html has #product-detail-title:', productHtml.includes('id="product-detail-title"'));
console.log('10. product.html has #product-add-to-cart-btn:', productHtml.includes('id="product-add-to-cart-btn"'));
console.log('11. cart.html has NO duplicate checkout form:', !cartHtml.includes('id="sec_cart_checkout_summary"'));
console.log('12. shop.html header has cart icon button:', shopHtml.includes('class="cart-icon-btn') || shopHtml.includes('cart-badge'));
console.log('13. store.js fallback has dynamic storeId (no dtech-cart):', !storeJs.includes("storeId: 'dtech-cart'"));
console.log('14. products.json product count:', productsJson.length);
console.log('15. products.json distinct names:', [...new Set(productsJson.map(p => p.name))]);
