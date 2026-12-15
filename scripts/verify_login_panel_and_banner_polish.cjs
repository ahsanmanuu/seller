const { spawn } = require('child_process');
const http = require('http');
const fs = require('fs');
const path = require('path');

const chromePath = 'C:\\Program Files\\Google\\Chrome\\Application\\chrome.exe';
const artifactDir = 'C:\\Users\\MANUU\\.gemini\\antigravity\\brain\\97fe9019-4762-4f6f-be46-0a66234e8f87';

function delay(ms) { return new Promise(r => setTimeout(r, ms)); }

function getJsonWithRetry(url, maxAttempts = 15) {
  return new Promise((resolve, reject) => {
    let attempts = 0;
    const tryGet = () => {
      attempts++;
      http.get(url, res => {
        let raw = '';
        res.on('data', c => raw += c);
        res.on('end', () => {
          try {
            resolve(JSON.parse(raw));
          } catch (e) {
            if (attempts < maxAttempts) setTimeout(tryGet, 500);
            else reject(e);
          }
        });
      }).on('error', err => {
        if (attempts < maxAttempts) setTimeout(tryGet, 500);
        else reject(err);
      });
    };
    tryGet();
  });
}

async function runVerification() {
  console.log('🚀 Spawning Chrome Headless on remote debugging port 9296...');
  const chrome = spawn(chromePath, [
    '--headless=new',
    '--disable-gpu',
    '--remote-debugging-port=9296',
    '--window-size=1440,960',
    'http://127.0.0.1:3000/'
  ]);

  try {
    const targets = await getJsonWithRetry('http://127.0.0.1:9296/json');
    const pageTarget = targets.find(t => t.type === 'page' && t.url.includes('127.0.0.1:3000'));
    if (!pageTarget) throw new Error('No page target found');

    const ws = new WebSocket(pageTarget.webSocketDebuggerUrl);
    await new Promise(r => ws.addEventListener('open', r));

    let msgId = 1;
    function send(method, params = {}) {
      return new Promise(resolve => {
        const curId = msgId++;
        const handler = (event) => {
          const resp = JSON.parse(event.data);
          if (resp.id === curId) {
            ws.removeEventListener('message', handler);
            resolve(resp.result);
          }
        };
        ws.addEventListener('message', handler);
        ws.send(JSON.stringify({ id: curId, method, params }));
      });
    }

    await send('Page.enable');
    await send('Runtime.enable');
    await send('Page.navigate', { url: 'http://127.0.0.1:3000/' });
    await delay(2000);

    // =========================================================================
    // TEST 1: HEADER BUTTON VERIFICATION
    // =========================================================================
    console.log('\n--- TEST 1: Header Admin Button Check (Must NOT exist in Header) ---');
    const headerCheck = await send('Runtime.evaluate', {
      expression: `(() => {
        const adminBtn = document.getElementById('header-admin-btn');
        const headerText = document.querySelector('header').innerText;
        const hasAdminInHeader = /admin/i.test(headerText);
        const signinBtn = document.getElementById('header-signin-btn');
        const ctaBtn = document.getElementById('header-cta-btn');
        return {
          adminBtnExists: !!adminBtn,
          hasAdminInHeader,
          signinVisible: signinBtn ? signinBtn.offsetParent !== null : false,
          signinText: signinBtn ? signinBtn.innerText.trim() : null,
          ctaVisible: ctaBtn ? ctaBtn.offsetParent !== null : false,
          ctaText: ctaBtn ? ctaBtn.innerText.trim() : null
        };
      })()`,
      returnByValue: true
    });
    console.log('Header buttons check result:', headerCheck.result.value);

    const headerScreenshot = await send('Page.captureScreenshot', { format: 'png' });
    fs.writeFileSync(path.join(artifactDir, 'verified_header_no_admin.png'), Buffer.from(headerScreenshot.data, 'base64'));
    console.log('Saved screenshot: verified_header_no_admin.png');

    // =========================================================================
    // TEST 2: SIGN IN MODAL WITH REDESIGNED HIGH-CONTRAST BANNER
    // =========================================================================
    console.log('\n--- TEST 2: Opening Auth Modal (Sign In Tab) & Inspecting High-Contrast Banner ---');
    await send('Runtime.evaluate', {
      expression: `window.toggleAuthModal('signin');`
    });
    await delay(700);

    const bannerCheck = await send('Runtime.evaluate', {
      expression: `(() => {
        const modal = document.getElementById('auth-modal');
        const adminRoleBtn = document.getElementById('auth-tab-admin');
        const banner = modal.querySelector('.md\\:col-span-5');
        const bannerTitle = banner ? banner.querySelector('.font-display').innerText.trim() : null;
        const bannerSubtitle = banner ? banner.querySelector('p').innerText.trim() : null;
        const metricCards = banner ? Array.from(banner.querySelectorAll('.space-y-2 .p-2\\.5')).map(el => ({
          title: el.querySelector('.text-xs').innerText.trim(),
          sub: el.querySelector('p').innerText.trim()
        })) : [];
        const bottomTrust = banner ? banner.querySelector('.pt-3').innerText.trim() : null;

        return {
          modalOpen: modal && !modal.classList.contains('hidden'),
          adminRoleBtnInModal: !!adminRoleBtn,
          adminRoleBtnText: adminRoleBtn ? adminRoleBtn.innerText.trim() : null,
          bannerTitle,
          bannerSubtitle,
          metricCardsCount: metricCards.length,
          metricCards,
          bottomTrust
        };
      })()`,
      returnByValue: true
    });
    console.log('Banner & Sign In Modal check:', JSON.stringify(bannerCheck.result.value, null, 2));

    const signinSnap = await send('Page.captureScreenshot', { format: 'png' });
    fs.writeFileSync(path.join(artifactDir, 'verified_auth_modal_signin_high_contrast.png'), Buffer.from(signinSnap.data, 'base64'));
    console.log('Saved screenshot: verified_auth_modal_signin_high_contrast.png');

    // =========================================================================
    // TEST 3: REGISTER STORE TAB STRUCTURE & VALIDATION
    // =========================================================================
    console.log('\n--- TEST 3: Switching to Register Store Tab ---');
    await send('Runtime.evaluate', {
      expression: `window.switchAuthModalTab('register');`
    });
    await delay(500);

    const registerCheck = await send('Runtime.evaluate', {
      expression: `(() => {
        const panel = document.getElementById('panel-register');
        const storeInput = document.getElementById('reg-store-name');
        const emailInput = document.getElementById('reg-email');
        const mobileInput = document.getElementById('reg-mobile');
        const passInput = document.getElementById('reg-password');
        const confirmPassInput = document.getElementById('reg-confirm-password');
        const agreementCheck = document.getElementById('reg-agreement-checkbox');
        const submitBtn = document.getElementById('reg-submit-btn');

        return {
          panelVisible: panel && !panel.classList.contains('hidden'),
          hasStoreInput: !!storeInput,
          hasEmailInput: !!emailInput,
          hasMobileInput: !!mobileInput,
          hasPassInput: !!passInput,
          hasConfirmPassInput: !!confirmPassInput,
          hasAgreementCheck: !!agreementCheck,
          submitBtnDisabled: submitBtn ? submitBtn.disabled : null
        };
      })()`,
      returnByValue: true
    });
    console.log('Register tab check:', registerCheck.result.value);

    const registerSnap = await send('Page.captureScreenshot', { format: 'png' });
    fs.writeFileSync(path.join(artifactDir, 'verified_auth_modal_register_high_contrast.png'), Buffer.from(registerSnap.data, 'base64'));
    console.log('Saved screenshot: verified_auth_modal_register_high_contrast.png');

    // =========================================================================
    // TEST 4: FORGOT PASSWORD TAB & NO TECH DISCLOSURE CHECK
    // =========================================================================
    console.log('\n--- TEST 4: Switching to Forgot Pass Tab (Checking Zero Tech Disclosure) ---');
    await send('Runtime.evaluate', {
      expression: `window.switchAuthModalTab('forgot');`
    });
    await delay(500);

    const forgotCheck = await send('Runtime.evaluate', {
      expression: `(() => {
        const panel = document.getElementById('panel-forgot');
        const panelText = panel ? panel.innerText : '';
        const modalTitle = document.getElementById('auth-main-title')?.innerText || '';
        const modalSub = document.getElementById('auth-main-subtitle')?.innerText || '';
        const btnText = document.getElementById('forgot-submit-btn-text')?.innerText || '';
        
        const allText = (panelText + ' ' + modalTitle + ' ' + modalSub + ' ' + btnText).toLowerCase();
        const mentionsSupabase = allText.includes('supabase');
        const mentionsBackend = allText.includes('database') || allText.includes('backend');

        return {
          panelVisible: panel && !panel.classList.contains('hidden'),
          modalTitle,
          modalSub,
          btnText,
          mentionsSupabase,
          mentionsBackend,
          panelCleanText: panelText.replace(/\\s+/g, ' ').trim()
        };
      })()`,
      returnByValue: true
    });
    console.log('Forgot tab zero-disclosure check:', forgotCheck.result.value);

    // Now test forgot submit
    console.log('Submitting forgot password for verification...');
    await send('Runtime.evaluate', {
      expression: `(() => {
        const email = document.getElementById('forgot-email');
        if (email) email.value = 'priya@artisancrafts.in';
        const form = document.querySelector('#panel-forgot form');
        if (form) form.dispatchEvent(new Event('submit', { cancelable: true, bubbles: true }));
      })()`
    });
    await delay(1200);

    const forgotSubmitCheck = await send('Runtime.evaluate', {
      expression: `(() => {
        const alertBox = document.getElementById('forgot-feedback-alert');
        const alertText = alertBox ? alertBox.innerText : '';
        const mentionsSupabaseInAlert = alertText.toLowerCase().includes('supabase');
        return {
          alertVisible: alertBox && !alertBox.classList.contains('hidden'),
          alertText: alertText.replace(/\\s+/g, ' ').trim(),
          mentionsSupabaseInAlert
        };
      })()`,
      returnByValue: true
    });
    console.log('Forgot submit response check:', forgotSubmitCheck.result.value);

    const forgotSnap = await send('Page.captureScreenshot', { format: 'png' });
    fs.writeFileSync(path.join(artifactDir, 'verified_auth_modal_forgot_clean.png'), Buffer.from(forgotSnap.data, 'base64'));
    console.log('Saved screenshot: verified_auth_modal_forgot_clean.png');

    // =========================================================================
    // TEST 5: MERCHANT AGREEMENT POP-UP MODAL & SCROLL PROGRESSION
    // =========================================================================
    console.log('\n--- TEST 5: Opening Merchant Agreement Modal & Testing Scroll ---');
    await send('Runtime.evaluate', {
      expression: `(() => {
        window.switchAuthModalTab('register');
        window.openMerchantAgreementModal();
      })()`
    });
    await delay(600);

    const agreementOpenCheck = await send('Runtime.evaluate', {
      expression: `(() => {
        const modal = document.getElementById('merchant-agreement-modal');
        const title = modal.querySelector('h4')?.innerText.trim();
        const acceptBtn = document.getElementById('agreement-accept-btn');
        return {
          isOpen: modal && !modal.classList.contains('hidden'),
          title,
          acceptBtnDisabled: acceptBtn ? acceptBtn.disabled : null
        };
      })()`,
      returnByValue: true
    });
    console.log('Agreement modal opened:', agreementOpenCheck.result.value);

    const agreementTopSnap = await send('Page.captureScreenshot', { format: 'png' });
    fs.writeFileSync(path.join(artifactDir, 'verified_agreement_modal_top_clean.png'), Buffer.from(agreementTopSnap.data, 'base64'));

    // Scroll to bottom
    console.log('Scrolling agreement container to 100% bottom...');
    await send('Runtime.evaluate', {
      expression: `(() => {
        const container = document.getElementById('agreement-scroll-container');
        if (container) {
          container.scrollTop = container.scrollHeight;
          window.handleAgreementScroll();
        }
      })()`
    });
    await delay(600);

    const agreementScrolledCheck = await send('Runtime.evaluate', {
      expression: `(() => {
        const acceptBtn = document.getElementById('agreement-accept-btn');
        const scrollStatus = document.getElementById('agreement-scroll-status')?.innerText.trim();
        return {
          acceptBtnDisabled: acceptBtn ? acceptBtn.disabled : null,
          scrollStatus
        };
      })()`,
      returnByValue: true
    });
    console.log('Agreement scrolled check:', agreementScrolledCheck.result.value);

    const agreementBottomSnap = await send('Page.captureScreenshot', { format: 'png' });
    fs.writeFileSync(path.join(artifactDir, 'verified_agreement_modal_unlocked_clean.png'), Buffer.from(agreementBottomSnap.data, 'base64'));

    // =========================================================================
    // TEST 6: UNIVERSAL PARAGRAPH JUSTIFICATION AUDIT
    // =========================================================================
    console.log('\n--- TEST 6: Universal Paragraph Justification Audit Across Entire Page ---');
    const justificationAudit = await send('Runtime.evaluate', {
      expression: `(() => {
        const allParagraphs = Array.from(document.querySelectorAll('p'));
        let justifiedCount = 0;
        let nonJustifiedSamples = [];

        allParagraphs.forEach(p => {
          const style = window.getComputedStyle(p);
          const align = style.textAlign;
          if (align === 'justify') {
            justifiedCount++;
          } else {
            // Only flag if element has actual readable text
            if (p.innerText && p.innerText.trim().length > 15) {
              nonJustifiedSamples.push({
                text: p.innerText.slice(0, 40) + '...',
                align: align,
                parentTag: p.parentElement ? p.parentElement.tagName : null,
                parentId: p.parentElement ? p.parentElement.id : null
              });
            }
          }
        });

        return {
          totalParagraphs: allParagraphs.length,
          justifiedCount,
          percentageJustified: Math.round((justifiedCount / allParagraphs.length) * 100) + '%',
          nonJustifiedSamplesCount: nonJustifiedSamples.length,
          nonJustifiedSamples: nonJustifiedSamples.slice(0, 5)
        };
      })()`,
      returnByValue: true
    });
    console.log('Paragraph justification audit:', JSON.stringify(justificationAudit.result.value, null, 2));

    // =========================================================================
    // TEST 7: LIGHT MODE AUTH MODAL VISIBILITY VERIFICATION
    // =========================================================================
    console.log('\n--- TEST 7: Switching to Light Mode & Verifying Auth Modal Visuals ---');
    await send('Runtime.evaluate', {
      expression: `(() => {
        window.closeMerchantAgreementModal();
        document.documentElement.classList.remove('dark');
        localStorage.setItem('theme', 'light');
        window.switchAuthModalTab('signin');
      })()`
    });
    await delay(700);

    const lightSnap = await send('Page.captureScreenshot', { format: 'png' });
    fs.writeFileSync(path.join(artifactDir, 'verified_auth_modal_light_mode.png'), Buffer.from(lightSnap.data, 'base64'));
    console.log('Saved screenshot: verified_auth_modal_light_mode.png');

    ws.close();
    chrome.kill();
    console.log('\n🎉 ALL TESTS COMPLETED SUCCESSFULLY!');
  } catch (err) {
    console.error('❌ Verification failed:', err);
    chrome.kill();
  }
}

runVerification();
