const fs = require('fs');
const c = fs.readFileSync('d:/sellerhub/stitch-designs/landing_page.html', 'utf8');
['id="calculator"', 'id="pricing"', 'id="faq"'].forEach(target => {
  console.log(target, c.includes(target));
});

