const fs = require('fs');
const path = require('path');

const storePath = path.join(__dirname, '..', 'stitch-designs', 'storefront_home.html');
const storeHtml = fs.readFileSync(storePath, 'utf8');

const scriptStart = storeHtml.indexOf('window.portalData = {');
const scriptEnd = storeHtml.indexOf('window.loadCustomerPortalData();');
console.log('Script indices:', scriptStart, scriptEnd);
if (scriptStart !== -1 && scriptEnd !== -1) {
  const scriptContent = storeHtml.substring(scriptStart, scriptEnd + 35);
  console.log('Script length:', scriptContent.length);
}
