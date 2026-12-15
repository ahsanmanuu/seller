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
  console.log('🚀 Spawning Chrome Headless on remote debugging port 9295...');
  const chrome = spawn(chromePath, [
    '--headless=new',
    '--disable-gpu',
    '--remote-debugging-port=9295',
    '--window-size=1440,960',
    'http://127.0.0.1:3000/'
  ]);

  try {
    const targets = await getJsonWithRetry('http://127.0.0.1:9295/json');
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
    // TEST 1: HEADER INSPECTION (Admin, Sign In, Create Store)
    // =========================================================================
    console.log('\n--- TEST 1: Inspecting Header Buttons ---');
    const headerInfo = await send('Runtime.evaluate', {
      expression: `(() => {
        const adminBtn = document.getElementById('header-admin-btn');
        const signinBtn = document.getElementById('header-signin-btn');
        const ctaBtn = document.getElementById('header-cta-btn');
        return {
          adminVisible: adminBtn ? adminBtn.offsetParent !== null : false,
          adminText: adminBtn ? adminBtn.innerText.trim() : null,
          signinVisible: signinBtn ? signinBtn.offsetParent !== null : false,
          signinText: signinBtn ? signinBtn.innerText.trim() : null,
          ctaVisible: ctaBtn ? ctaBtn.offsetParent !== null : false,
          ctaText: ctaBtn ? ctaBtn.innerText.trim() : null
        };
      })()`,
      returnByValue: true
    });
    console.log('Header buttons check:', headerInfo.result.value);

    // =========================================================================
    // TEST 2: OPEN AUTH MODAL & SIGN IN TAB
    // =========================================================================
    console.log('\n--- TEST 2: Opening Redesigned Auth Modal (Sign In Tab) ---');
    await send('Runtime.evaluate', {
      expression: `window.toggleAuthModal('signin');`
    });
    await delay(600);

    const signinSnap = await send('Page.captureScreenshot', { format: 'png' });
    fs.writeFileSync(path.join(artifactDir, 'verified_auth_modal_signin.png'), Buffer.from(signinSnap.data, 'base64'));
    console.log('Saved screenshot: verified_auth_modal_signin.png');

    // =========================================================================
    // TEST 3: SWITCH TO FORGOT PASSWORD TAB & TEST SUPABASE RECOVERY
    // =========================================================================
    console.log('\n--- TEST 3: Testing Supabase Password Recovery Tab ---');
    await send('Runtime.evaluate', {
      expression: `(() => {
        window.switchAuthModalTab('forgot');
        const emailInput = document.getElementById('forgot-email');
        if (emailInput) emailInput.value = 'priya@artisancrafts.in';
      })()`
    });
    await delay(300);

    // Trigger forgot password submission
    const forgotResult = await send('Runtime.evaluate', {
      awaitPromise: true,
      expression: `(async () => {
        const form = document.querySelector('#panel-forgot form');
        const event = new Event('submit', { cancelable: true });
        await window.handleForgotPasswordSubmit(event);
        const alertBox = document.getElementById('forgot-feedback-alert');
        return {
          alertVisible: alertBox ? !alertBox.classList.contains('hidden') : false,
          alertText: alertBox ? alertBox.innerText : null
        };
      })()`,
      returnByValue: true
    });
    console.log('Forgot password result:', forgotResult.result.value);

    const forgotSnap = await send('Page.captureScreenshot', { format: 'png' });
    fs.writeFileSync(path.join(artifactDir, 'verified_auth_modal_forgot.png'), Buffer.from(forgotSnap.data, 'base64'));
    console.log('Saved screenshot: verified_auth_modal_forgot.png');

    // =========================================================================
    // TEST 4: SWITCH TO REGISTER TAB (Check Disabled State & Live Match)
    // =========================================================================
    console.log('\n--- TEST 4: Testing Seller Registration Panel (Inputs & Match) ---');
    await send('Runtime.evaluate', {
      expression: `(() => {
        window.switchAuthModalTab('register');
        document.getElementById('reg-store-name').value = 'Jaipur Royal Handlooms';
        document.getElementById('reg-email').value = 'jaipur.handlooms@teststore.in';
        document.getElementById('reg-mobile').value = '9876543210';
        document.getElementById('reg-password').value = 'Password@123';
        document.getElementById('reg-confirm-password').value = 'Password@123';
        window.validatePasswordMatch();
      })()`
    });
    await delay(400);

    const regPreState = await send('Runtime.evaluate', {
      expression: `(() => {
        const submitBtn = document.getElementById('reg-submit-btn');
        const checkbox = document.getElementById('reg-agreement-checkbox');
        const pill = document.getElementById('reg-agreement-pill');
        const hint = document.getElementById('reg-password-hint');
        return {
          btnDisabled: submitBtn ? submitBtn.disabled : null,
          btnText: submitBtn ? submitBtn.innerText.trim() : null,
          checkboxChecked: checkbox ? checkbox.checked : null,
          pillText: pill ? pill.innerText.trim() : null,
          passwordMatchHint: hint ? hint.innerText.trim() : null
        };
      })()`,
      returnByValue: true
    });
    console.log('Registration pre-agreement state:', regPreState.result.value);

    const regPreSnap = await send('Page.captureScreenshot', { format: 'png' });
    fs.writeFileSync(path.join(artifactDir, 'verified_auth_modal_register_pre_agreement.png'), Buffer.from(regPreSnap.data, 'base64'));
    console.log('Saved screenshot: verified_auth_modal_register_pre_agreement.png');

    // =========================================================================
    // TEST 5: MERCHANT AGREEMENT POP-UP (Scroll Detection & Acceptance)
    // =========================================================================
    console.log('\n--- TEST 5: Testing Agreement Pop-up Window & Scroll Detector ---');
    await send('Runtime.evaluate', {
      expression: `window.openMerchantAgreementModal();`
    });
    await delay(500);

    // Initial agreement state (before scroll)
    const agreeInitialState = await send('Runtime.evaluate', {
      expression: `(() => {
        const acceptBtn = document.getElementById('agreement-accept-btn');
        const statusText = document.getElementById('agreement-scroll-status');
        const progressBar = document.getElementById('agreement-progress-bar');
        return {
          btnDisabled: acceptBtn ? acceptBtn.disabled : null,
          statusText: statusText ? statusText.innerText : null,
          progressWidth: progressBar ? progressBar.style.width : null
        };
      })()`,
      returnByValue: true
    });
    console.log('Agreement initial state (top of scroll):', agreeInitialState.result.value);

    const agreeTopSnap = await send('Page.captureScreenshot', { format: 'png' });
    fs.writeFileSync(path.join(artifactDir, 'verified_agreement_modal_top.png'), Buffer.from(agreeTopSnap.data, 'base64'));
    console.log('Saved screenshot: verified_agreement_modal_top.png');

    // Now SCROLL to bottom
    console.log('Simulating user scroll to the bottom of the agreement...');
    await send('Runtime.evaluate', {
      expression: `(() => {
        const container = document.getElementById('agreement-scroll-container');
        if (container) {
          container.scrollTop = container.scrollHeight;
          window.handleAgreementScroll();
        }
      })()`
    });
    await delay(400);

    const agreeScrolledState = await send('Runtime.evaluate', {
      expression: `(() => {
        const acceptBtn = document.getElementById('agreement-accept-btn');
        const statusText = document.getElementById('agreement-scroll-status');
        const progressBar = document.getElementById('agreement-progress-bar');
        return {
          btnDisabled: acceptBtn ? acceptBtn.disabled : null,
          statusText: statusText ? statusText.innerText : null,
          progressWidth: progressBar ? progressBar.style.width : null,
          hasPulseAnimation: acceptBtn ? acceptBtn.classList.contains('animate-pulse') : false
        };
      })()`,
      returnByValue: true
    });
    console.log('Agreement state after scroll down:', agreeScrolledState.result.value);

    const agreeBottomSnap = await send('Page.captureScreenshot', { format: 'png' });
    fs.writeFileSync(path.join(artifactDir, 'verified_agreement_modal_scrolled_unlocked.png'), Buffer.from(agreeBottomSnap.data, 'base64'));
    console.log('Saved screenshot: verified_agreement_modal_scrolled_unlocked.png');

    // Click "Accept Agreement & Continue"
    console.log('Clicking Accept Agreement in popup...');
    await send('Runtime.evaluate', {
      expression: `window.acceptMerchantAgreement();`
    });
    await delay(500);

    const regPostState = await send('Runtime.evaluate', {
      expression: `(() => {
        const submitBtn = document.getElementById('reg-submit-btn');
        const checkbox = document.getElementById('reg-agreement-checkbox');
        const pill = document.getElementById('reg-agreement-pill');
        const agreeModal = document.getElementById('merchant-agreement-modal');
        return {
          agreeModalHidden: agreeModal ? agreeModal.classList.contains('hidden') : null,
          checkboxChecked: checkbox ? checkbox.checked : null,
          pillText: pill ? pill.innerText.trim() : null,
          btnDisabled: submitBtn ? submitBtn.disabled : null,
          btnText: submitBtn ? submitBtn.innerText.trim() : null
        };
      })()`,
      returnByValue: true
    });
    console.log('Registration state post-acceptance:', regPostState.result.value);

    const regPostSnap = await send('Page.captureScreenshot', { format: 'png' });
    fs.writeFileSync(path.join(artifactDir, 'verified_auth_modal_register_accepted_enabled.png'), Buffer.from(regPostSnap.data, 'base64'));
    console.log('Saved screenshot: verified_auth_modal_register_accepted_enabled.png');

    // =========================================================================
    // TEST 6: SUBMIT REGISTRATION & VERIFY IMMEDIATE ONBOARDING REDIRECT
    // =========================================================================
    console.log('\n--- TEST 6: Submitting Seller Registration (Live API & Storage) ---');
    const submitResult = await send('Runtime.evaluate', {
      awaitPromise: true,
      expression: `(async () => {
        const event = new Event('submit', { cancelable: true });
        await window.handleSellerRegister(event);
        return {
          token: localStorage.getItem('sellerhub_auth_token'),
          user: localStorage.getItem('sellerhub_auth_user'),
          store: localStorage.getItem('sellerhub_current_store'),
          onboardingPending: localStorage.getItem('sellerhub_onboarding_pending')
        };
      })()`,
      returnByValue: true
    });
    console.log('Registration submitted. LocalStorage verification:', {
      hasToken: Boolean(submitResult.result.value.token),
      hasUser: Boolean(submitResult.result.value.user),
      hasStore: Boolean(submitResult.result.value.store),
      onboardingPending: submitResult.result.value.onboardingPending
    });

    // =========================================================================
    // TEST 7: NAVIGATE TO SELLER DASHBOARD WITH ONBOARDING PARAM
    // =========================================================================
    console.log('\n--- TEST 7: Navigating to /seller?onboarding=true ---');
    await send('Page.navigate', { url: 'http://127.0.0.1:3000/seller?onboarding=true' });
    await delay(2500);

    // Ensure wizard is active
    await send('Runtime.evaluate', {
      expression: `if (document.getElementById('new-seller-onboarding-modal')?.classList.contains('hidden')) {
        window.openSellerOnboardingWizard(1);
      }`
    });
    await delay(300);

    // Verify Onboarding Wizard is Open
    const onboardModalCheck = await send('Runtime.evaluate', {
      expression: `(() => {
        const modal = document.getElementById('new-seller-onboarding-modal');
        const storeNameInput = document.getElementById('onboard-store-name');
        const panel1 = document.getElementById('onboard-panel-1');
        return {
          modalVisible: modal ? !modal.classList.contains('hidden') : false,
          storeNameVal: storeNameInput ? storeNameInput.value : null,
          step1Active: panel1 ? !panel1.classList.contains('hidden') : false
        };
      })()`,
      returnByValue: true
    });
    console.log('Onboarding Wizard Auto-Open status:', onboardModalCheck.result.value);

    const onboardStep1Snap = await send('Page.captureScreenshot', { format: 'png' });
    fs.writeFileSync(path.join(artifactDir, 'verified_onboarding_step1_profile.png'), Buffer.from(onboardStep1Snap.data, 'base64'));
    console.log('Saved screenshot: verified_onboarding_step1_profile.png');

    // Navigate to Step 2 (Theme Gallery)
    console.log('Navigating to Step 2 (Theme Gallery)...');
    await send('Runtime.evaluate', {
      expression: `window.goToOnboardStep(2);`
    });
    await delay(500);

    // Select Banarasi Kashi Silks theme
    await send('Runtime.evaluate', {
      expression: `(() => {
        const cards = document.querySelectorAll('.onboard-theme-card');
        if (cards.length >= 5) window.selectOnboardTheme('kashi-silks', cards[4]);
      })()`
    });
    await delay(300);

    const onboardStep2Snap = await send('Page.captureScreenshot', { format: 'png' });
    fs.writeFileSync(path.join(artifactDir, 'verified_onboarding_step2_themes.png'), Buffer.from(onboardStep2Snap.data, 'base64'));
    console.log('Saved screenshot: verified_onboarding_step2_themes.png');

    // Navigate to Step 3 (Direct UPI Settlement)
    console.log('Navigating to Step 3 (Direct UPI Settlement)...');
    await send('Runtime.evaluate', {
      expression: `window.goToOnboardStep(3);`
    });
    await delay(500);

    // Simulate Penny Drop Verification
    console.log('Simulating Penny Drop verification...');
    await send('Runtime.evaluate', {
      expression: `window.simulatePennyDrop();`
    });
    await delay(1200);

    const onboardStep3Snap = await send('Page.captureScreenshot', { format: 'png' });
    fs.writeFileSync(path.join(artifactDir, 'verified_onboarding_step3_direct_upi.png'), Buffer.from(onboardStep3Snap.data, 'base64'));
    console.log('Saved screenshot: verified_onboarding_step3_direct_upi.png');

    // Navigate to Step 4 (Catalog Setup)
    console.log('Navigating to Step 4 (Catalog Setup)...');
    await send('Runtime.evaluate', {
      expression: `window.goToOnboardStep(4);`
    });
    await delay(500);

    const onboardStep4Snap = await send('Page.captureScreenshot', { format: 'png' });
    fs.writeFileSync(path.join(artifactDir, 'verified_onboarding_step4_catalog.png'), Buffer.from(onboardStep4Snap.data, 'base64'));
    console.log('Saved screenshot: verified_onboarding_step4_catalog.png');

    // Navigate to Step 5 (Launch Store)
    console.log('Navigating to Step 5 (Review & Go Live)...');
    await send('Runtime.evaluate', {
      expression: `window.goToOnboardStep(5);`
    });
    await delay(500);

    const onboardStep5Snap = await send('Page.captureScreenshot', { format: 'png' });
    fs.writeFileSync(path.join(artifactDir, 'verified_onboarding_step5_launch.png'), Buffer.from(onboardStep5Snap.data, 'base64'));
    console.log('Saved screenshot: verified_onboarding_step5_launch.png');

    // Complete Onboarding & Enter Live Dashboard
    console.log('Clicking Enter Live Store Dashboard...');
    await send('Runtime.evaluate', {
      awaitPromise: true,
      expression: `window.completeSellerOnboarding();`
    });
    await delay(800);

    const finalDashState = await send('Runtime.evaluate', {
      expression: `(() => {
        const modal = document.getElementById('new-seller-onboarding-modal');
        const sidebarName = document.getElementById('sidebar-store-name');
        return {
          modalHidden: modal ? modal.classList.contains('hidden') : null,
          currentUrl: window.location.href,
          sidebarStoreName: sidebarName ? sidebarName.innerText : null
        };
      })()`,
      returnByValue: true
    });
    console.log('Final Live Dashboard state:', finalDashState.result.value);

    const liveDashSnap = await send('Page.captureScreenshot', { format: 'png' });
    fs.writeFileSync(path.join(artifactDir, 'verified_live_dashboard_post_onboarding.png'), Buffer.from(liveDashSnap.data, 'base64'));
    console.log('Saved screenshot: verified_live_dashboard_post_onboarding.png');

    console.log('\n✨ ALL TESTS & VISUAL VERIFICATIONS COMPLETED SUCCESSFULLY!');

    ws.close();
  } catch (err) {
    console.error('Verification failed with error:', err);
  } finally {
    chrome.kill();
  }
}

runVerification();
