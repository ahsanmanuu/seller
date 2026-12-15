const { spawn } = require('child_process');
const http = require('http');
const fs = require('fs');
const path = require('path');

const chromePath = 'C:\\Program Files\\Google\\Chrome\\Application\\chrome.exe';
const artifactDir = 'C:\\Users\\MANUU\\.gemini\\antigravity\\brain\\97fe9019-4762-4f6f-be46-0a66234e8f87';

function delay(ms) { return new Promise(r => setTimeout(r, ms)); }

function getJsonWithRetry(url, maxAttempts = 20) {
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
            if (attempts < maxAttempts) setTimeout(tryGet, 400);
            else reject(e);
          }
        });
      }).on('error', err => {
        if (attempts < maxAttempts) setTimeout(tryGet, 400);
        else reject(err);
      });
    };
    tryGet();
  });
}

function postJson(urlPath, payload) {
  return new Promise((resolve, reject) => {
    const data = JSON.stringify(payload);
    const req = http.request(
      {
        hostname: "127.0.0.1",
        port: 3000,
        path: urlPath,
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          "Content-Length": Buffer.byteLength(data),
        },
      },
      (res) => {
        let body = "";
        res.on("data", (chunk) => (body += chunk));
        res.on("end", () => {
          try {
            resolve({ status: res.statusCode, body: JSON.parse(body) });
          } catch (e) {
            resolve({ status: res.statusCode, raw: body });
          }
        });
      }
    );
    req.on("error", reject);
    req.write(data);
    req.end();
  });
}

async function run() {
  console.log("=== STEP 1: TEST REGISTRATION & WELCOME EMAIL DISPATCH ===");
  const testEmail = `merchant_${Date.now()}@teststore.in`;
  const regResp = await postJson("/api/seller/auth/register", {
    storeName: "Varanasi Silk Emporium",
    email: testEmail,
    mobile: "+91 9876501234",
    password: "Password123!",
    confirmPassword: "Password123!",
    agreementAccepted: true,
    agreementAcceptedAt: new Date().toISOString()
  });

  console.log("Registration Status:", regResp.status);
  console.log("Registration Response:", JSON.stringify(regResp.body, null, 2));

  if (regResp.status !== 201 || !regResp.body.success) {
    throw new Error("Registration API failed: " + JSON.stringify(regResp.body));
  }
  if (!regResp.body.emailResult) {
    throw new Error("Expected emailResult in registration response!");
  }
  console.log("✓ Registration Welcome Email Dispatched via:", regResp.body.emailResult.provider);
  if (regResp.body.emailResult.previewUrl) {
    console.log("✓ Ethereal Welcome Preview URL:", regResp.body.emailResult.previewUrl);
  }

  console.log("\n=== STEP 2: TEST FORGOT PASSWORD PASSKEY DISPATCH ===");
  const forgotResp = await postJson("/api/seller/auth/forgot-password", {
    email: testEmail
  });
  console.log("Forgot Password Status:", forgotResp.status);
  console.log("Forgot Password Response:", JSON.stringify(forgotResp.body, null, 2));

  if (forgotResp.status !== 200 || !forgotResp.body.success) {
    throw new Error("Forgot password API failed: " + JSON.stringify(forgotResp.body));
  }
  console.log("✓ Passkey recovery dispatched via:", forgotResp.body.provider);
  if (forgotResp.body.previewUrl) {
    console.log("✓ Ethereal Recovery Preview URL:", forgotResp.body.previewUrl);
  }

  console.log("\n=== STEP 3: TEST RESEND PASSKEY DISPATCH (NEW CODE GENERATION) ===");
  const resendResp = await postJson("/api/seller/auth/forgot-password", {
    email: testEmail
  });
  console.log("Resend Passkey Status:", resendResp.status);
  console.log("Resend Passkey Response:", JSON.stringify(resendResp.body, null, 2));

  if (resendResp.status !== 200 || !resendResp.body.success) {
    throw new Error("Resend passkey API failed: " + JSON.stringify(resendResp.body));
  }
  console.log("✓ Resend passkey successfully dispatched!");

  console.log("\n=== STEP 4: BROWSER CDP INTERACTION & VISUAL VERIFICATION ===");
  const chrome = spawn(chromePath, [
    '--headless=new',
    '--disable-gpu',
    '--remote-debugging-port=9310',
    '--window-size=1440,960',
    'http://127.0.0.1:3000/'
  ]);

  try {
    const targets = await getJsonWithRetry('http://127.0.0.1:9310/json');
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
    await delay(1500);

    // 4.1 OPEN FORGOT PASSWORD TAB
    console.log("Opening Forgot Password modal in browser...");
    await send('Runtime.evaluate', { expression: `window.toggleAuthModal('forgot');` });
    await delay(600);

    // Enter email in forgot-email
    await send('Runtime.evaluate', {
      expression: `(() => {
        const input = document.getElementById('forgot-email');
        if (input) input.value = '${testEmail}';
      })()`
    });

    // Submit step 1
    console.log("Submitting Step 1 forgot password form...");
    await send('Runtime.evaluate', { expression: `window.handleForgotPasswordSubmit(new Event('submit'));` });
    await delay(1200);

    // Capture Step 2 Initial
    const step2InitShot = await send('Page.captureScreenshot', { format: 'png' });
    fs.writeFileSync(path.join(artifactDir, 'verified_forgot_step2_initial.png'), Buffer.from(step2InitShot.data, 'base64'));
    console.log("✓ Saved: verified_forgot_step2_initial.png");

    // 4.2 CLICK RESEND PASSKEY IN STEP 2
    console.log("Clicking 'Resend Passkey' button in Step 2...");
    await send('Runtime.evaluate', { expression: `window.resendForgotPasskey();` });
    await delay(1200);

    // Inspect Resend button state and alert banner
    const resendEval = await send('Runtime.evaluate', {
      expression: `(() => {
        const btn = document.getElementById('resend-passkey-btn');
        const btnText = document.getElementById('resend-passkey-btn-text')?.innerText;
        const alertTitle = document.getElementById('forgot-step-2-status-title')?.innerText;
        const alertDesc = document.getElementById('forgot-step-2-text')?.innerText;
        const previewLink = document.getElementById('forgot-dev-preview-link');
        return {
          btnText,
          alertTitle,
          alertDesc,
          isDisabled: btn ? btn.disabled : false,
          previewUrl: previewLink ? previewLink.href : null,
          previewVisible: previewLink ? !previewLink.classList.contains('hidden') : false
        };
      })()`,
      returnByValue: true
    });
    console.log("Step 2 Resend Live State:", resendEval.result.value);

    // Capture Step 2 with Resend Cooldown
    const step2ResentShot = await send('Page.captureScreenshot', { format: 'png' });
    fs.writeFileSync(path.join(artifactDir, 'verified_forgot_step2_resent_cooldown.png'), Buffer.from(step2ResentShot.data, 'base64'));
    console.log("✓ Saved: verified_forgot_step2_resent_cooldown.png");

    // 4.3 SWITCH TO REGISTER TAB
    console.log("Inspecting Register Tab with Onboarding & Welcome Email Banner...");
    await send('Runtime.evaluate', { expression: `window.switchAuthModalTab('register');` });
    await delay(600);

    const regShot = await send('Page.captureScreenshot', { format: 'png' });
    fs.writeFileSync(path.join(artifactDir, 'verified_register_panel_email_ready.png'), Buffer.from(regShot.data, 'base64'));
    console.log("✓ Saved: verified_register_panel_email_ready.png");

    ws.close();
  } finally {
    chrome.kill();
  }

  console.log("\n========================================================");
  console.log("🎉 ALL TESTS & BROWSER INTERACTIONS COMPLETED 100% CLEAN!");
  console.log("========================================================");
}

run().catch(err => {
  console.error("Test failed with error:", err);
  process.exit(1);
});
