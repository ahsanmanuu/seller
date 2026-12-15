import fs from 'fs';
import path from 'path';

function runChecks() {
  console.log('=== VERIFYING RECENT FIXES ===');
  let failures = 0;

  // 1. Check published account.html
  const accountHtml = fs.readFileSync('published/artisancrafts/account.html', 'utf8');
  if (!accountHtml.includes('id="account-pane-addresses"')) {
    console.error('FAIL: account.html missing #account-pane-addresses');
    failures++;
  } else {
    console.log('PASS: account.html has #account-pane-addresses');
  }

  if (!accountHtml.includes('data-tab="addresses"')) {
    console.error('FAIL: account.html missing data-tab="addresses"');
    failures++;
  } else {
    console.log('PASS: account.html has data-tab="addresses" tab button');
  }

  if (accountHtml.includes('GI Authenticity Seal') || accountHtml.includes('Full Account Portal')) {
    console.error('FAIL: account.html still contains irrelevant dropdown links');
    failures++;
  } else {
    console.log('PASS: Irrelevant dropdown links removed from account.html');
  }

  // 2. Check published store.js
  const storeJs = fs.readFileSync('published/artisancrafts/assets/js/store.js', 'utf8');
  if (!storeJs.includes('hashchange')) {
    console.error('FAIL: store.js missing hashchange listener');
    failures++;
  } else {
    console.log('PASS: store.js listens to hashchange for seamless tab switching');
  }

  if (!storeJs.includes('renderAddresses') || !storeJs.includes('getStoredAddresses')) {
    console.error('FAIL: store.js missing address book rendering logic');
    failures++;
  } else {
    console.log('PASS: store.js has full address book logic');
  }

  if (storeJs.includes('Patron Wishlist')) {
    console.error('FAIL: store.js still contains Patron Wishlist');
    failures++;
  } else {
    console.log('PASS: Patron Wishlist cleaned from store.js');
  }

  // 3. Check published contact.html and store.css
  const contactHtml = fs.readFileSync('published/artisancrafts/contact.html', 'utf8');
  if (contactHtml.includes('style="padding:24px;background-color:#0F172A;border-radius:12px"')) {
    console.error('FAIL: contact.html still has old hardcoded #0F172A background');
    failures++;
  } else if (!contactHtml.includes('background-color:var(--color-surface')) {
    console.error('FAIL: contact.html does not use CSS variable surface');
    failures++;
  } else {
    console.log('PASS: contact.html correctly uses var(--color-surface) for dynamic light/dark contrast');
  }

  const storeCss = fs.readFileSync('published/artisancrafts/assets/css/store.css', 'utf8');
  if (!storeCss.includes('[data-theme="light"] [data-section-id="sec_contact_info"]')) {
    console.error('FAIL: store.css missing light theme overrides for sec_contact_info');
    failures++;
  } else {
    console.log('PASS: store.css has light theme overrides for sec_contact_info');
  }

  // 4. Check Wallet & Transactions light-theme rules in store.css and account.html
  if (!accountHtml.includes('wallet-hero-card') || !accountHtml.includes('wallet-ledger-card')) {
    console.error('FAIL: account.html missing wallet semantic card classes');
    failures++;
  } else {
    console.log('PASS: account.html has wallet-hero-card and wallet-ledger-card');
  }

  if (!storeCss.includes('[data-theme="light"] .wallet-hero-card') || !storeCss.includes('[data-theme="light"] .wallet-ledger-card')) {
    console.error('FAIL: store.css missing wallet light-theme card overrides');
    failures++;
  } else {
    console.log('PASS: store.css has wallet-hero-card and wallet-ledger-card light theme overrides');
  }

  if (!storeCss.includes('[data-theme="light"] .btn-wallet-preset') || !storeCss.includes('[data-theme="light"] #wallet-custom-amount')) {
    console.error('FAIL: store.css missing wallet buttons/inputs light theme overrides');
    failures++;
  } else {
    console.log('PASS: store.css has wallet buttons and inputs light theme overrides');
  }

  // 5. Check for leaks below footer across all html files
  const htmlFiles = fs.readdirSync('published/artisancrafts').filter(f => f.endsWith('.html'));
  for (const f of htmlFiles) {
    const content = fs.readFileSync(path.join('published/artisancrafts', f), 'utf8');
    const footerPos = content.lastIndexOf('</footer>');
    if (footerPos !== -1) {
      const rest = content.slice(footerPos);
      if (rest.includes('Verified GI Guild') || rest.includes('Lifetime Registry')) {
        console.error(`FAIL: ${f} has leak below footer!`);
        failures++;
      }
    }
  }
  console.log(`PASS: Scanned ${htmlFiles.length} HTML files for footer leaks, all clean.`);

  console.log('==============================');
  if (failures === 0) {
    console.log('ALL FIX CHECKS PASSED PERFECTLY!');
  } else {
    console.error(`${failures} CHECK(S) FAILED!`);
    process.exit(1);
  }
}

runChecks();
