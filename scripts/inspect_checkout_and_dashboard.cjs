const fs = require('fs');
const path = require('path');

const userDashPath = path.join(__dirname, '..', 'stitch-designs', 'user_dashboard.html');
const userDashHtml = fs.readFileSync(userDashPath, 'utf8');

const idx = userDashHtml.indexOf('window.loadCustomerPortalData = async function');
console.log(userDashHtml.substring(idx));
