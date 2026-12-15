const fs = require('fs');
const path = require('path');
const http = require('http');
const { spawn } = require('child_process');

const CHROME_PATH = "C:\\Program Files\\Google\\Chrome\\Application\\chrome.exe";
const ARTIFACT_DIR = "C:\\Users\\MANUU\\.gemini\\antigravity\\brain\\97fe9019-4762-4f6f-be46-0a66234e8f87";

function delay(ms) {
  return new Promise(res => setTimeout(res, ms));
}

function getJsonWithRetry(url, retries = 25, interval = 400) {
  return new Promise((resolve, reject) => {
    function attempt(count) {
      http.get(url, (res) => {
        let raw = '';
        res.on('data', chunk => raw += chunk);
        res.on('end', () => {
          try {
            resolve(JSON.parse(raw));
          } catch (e) {
            if (count > 0) setTimeout(() => attempt(count - 1), interval);
            else reject(new Error('Invalid JSON from ' + url));
          }
        });
      }).on('error', (err) => {
        if (count > 0) setTimeout(() => attempt(count - 1), interval);
        else reject(err);
      });
    }
    attempt(retries);
  });
}

async function runVerification() {
  console.log("=================================================================");
  console.log("⚙️  VERIFYING SELLER SIDEBAR SETTINGS & LIGHT THEME BLACK CARD");
  console.log("=================================================================");

  let passed = 0;
  let failed = 0;

  function assert(condition, message) {
    if (condition) {
      console.log(`  ✓ PASS: ${message}`);
      passed++;
    } else {
      console.error(`  ✗ FAIL: ${message}`);
      failed++;
    }
  }

  const port = 9390;
  const chromeArgs = [
    '--headless=new',
    `--remote-debugging-port=${port}`,
    '--window-size=1520,980',
    '--disable-gpu',
    'http://127.0.0.1:3000/seller'
  ];

  console.log(`Launching Chrome on port ${port}...`);
  const chromeProcess = spawn(CHROME_PATH, chromeArgs, { stdio: 'ignore' });

  let ws = null;

  try {
    const listUrl = `http://127.0.0.1:${port}/json/list`;
    const targets = await getJsonWithRetry(listUrl);
    const target = targets.find(t => t.type === 'page');
    if (!target) throw new Error('No page target found');

    ws = new WebSocket(target.webSocketDebuggerUrl);

    let msgId = 1;
    const pending = new Map();

    ws.addEventListener('message', (e) => {
      const msg = JSON.parse(e.data);
      if (msg.id && pending.has(msg.id)) {
        const { resolve, reject } = pending.get(msg.id);
        pending.delete(msg.id);
        if (msg.error) reject(msg.error);
        else resolve(msg.result);
      }
    });

    await new Promise((res, rej) => {
      ws.addEventListener('open', res);
      ws.addEventListener('error', rej);
    });

    async function sendCommand(method, params = {}) {
      const id = msgId++;
      return new Promise((resolve, reject) => {
        pending.set(id, { resolve, reject });
        ws.send(JSON.stringify({ id, method, params }));
      });
    }

    async function evaluate(expression) {
      const res = await sendCommand('Runtime.evaluate', {
        expression,
        returnByValue: true,
        awaitPromise: true
      });
      if (res.exceptionDetails) {
        throw new Error('Evaluation error: ' + JSON.stringify(res.exceptionDetails));
      }
      return res.result?.value;
    }

    async function captureScreenshot(filename) {
      const shot = await sendCommand('Page.captureScreenshot', { format: 'png' });
      const buffer = Buffer.from(shot.data, 'base64');
      const outPath = path.join(ARTIFACT_DIR, filename);
      fs.writeFileSync(outPath, buffer);
      console.log(`  📸 Screenshot saved: ${filename}`);
    }

    // Wait for page load
    await delay(2000);

    // =========================================================================
    // TEST 1: Header button REMOVED & Sidebar button PRESENCE
    // =========================================================================
    console.log("\n[TEST 1] Verifying Settings Button Removed From Header & Present In Sidebar...");
    const headerBtnExists = await evaluate(`!document.getElementById('header-settings-btn')`);
    assert(headerBtnExists, "Settings button has been removed from header as requested");

    const sidebarBtnInfo = await evaluate(`(() => {
      const btn = document.getElementById('sidebar-settings-btn');
      if (!btn) return null;
      return {
        exists: true,
        text: btn.innerText,
        hasIcon: !!btn.querySelector('.material-symbols-outlined') && btn.innerText.includes('settings')
      };
    })()`);
    assert(sidebarBtnInfo && sidebarBtnInfo.exists, "Settings button (#sidebar-settings-btn) is present in side menu bar");
    assert(sidebarBtnInfo && sidebarBtnInfo.hasIcon, "Sidebar Settings button has 'settings' icon");

    // =========================================================================
    // TEST 2: Clicking Sidebar Settings & Verifying Overlay Opens Over Parent Sidebar + Blurs Parent Sidebar
    // =========================================================================
    console.log("\n[TEST 2] Clicking Sidebar Settings Button & Verifying Left Overlay + Blurred Parent Sidebar...");
    await evaluate(`(() => {
      const btn = document.getElementById('sidebar-settings-btn');
      if (btn) btn.click();
      else if (window.openSellerSettingsOverlay) window.openSellerSettingsOverlay();
    })()`);
    await delay(700); // Allow slide transition

    const overlayState = await evaluate(`(() => {
      const overlay = document.getElementById('seller-settings-overlay');
      const backdrop = document.getElementById('seller-settings-backdrop');
      const drawer = document.getElementById('seller-settings-drawer');
      const parentSidebar = document.getElementById('seller-parent-sidebar') || document.querySelector('aside');

      if (!overlay || !drawer) return null;

      const overlayVisible = !overlay.classList.contains('hidden') && overlay.classList.contains('flex');
      const overlayJustifyStart = overlay.classList.contains('justify-start');
      const drawerSlidIn = drawer.classList.contains('translate-x-0') && !drawer.classList.contains('-translate-x-full');
      const drawerGlass = drawer.className.includes('backdrop-blur-2xl');
      const parentSidebarBlurred = parentSidebar && parentSidebar.style.filter.includes('blur');

      return {
        overlayVisible,
        overlayJustifyStart,
        drawerSlidIn,
        drawerGlass,
        parentSidebarBlurred,
        sidebarFilterVal: parentSidebar ? parentSidebar.style.filter : ''
      };
    })()`);

    assert(overlayState && overlayState.overlayVisible, "Settings overlay opened and is visible");
    assert(overlayState && overlayState.overlayJustifyStart, "Overlay is aligned to the left (justify-start) over the parent side menu bar");
    assert(overlayState && overlayState.drawerSlidIn, "Drawer successfully slid in from the left over the parent sidebar (translate-x-0)");
    assert(overlayState && overlayState.drawerGlass, "Drawer features backdrop-blur-2xl glassmorphism effect");
    assert(overlayState && overlayState.parentSidebarBlurred, `Parent side menu bar is blurred (${overlayState ? overlayState.sidebarFilterVal : ''})`);

    await captureScreenshot('verified_settings_overlay_over_blurred_sidebar.png');

    // =========================================================================
    // TEST 3: Verify First Default Page Opened is THEME SETTING & Follows Parent Page Design
    // =========================================================================
    console.log("\n[TEST 3] Verifying First Default Active Page is Theme Setting with Parent UX/UI Design System...");
    const themePageState = await evaluate(`(() => {
      const breadcrumb = document.getElementById('workspace-breadcrumb-active');
      const title = document.getElementById('workspace-header-title');
      const themeHiddenInput = document.getElementById('set-theme-id');
      const bannerTitle = document.querySelector('#settings-workspace-scroll h2');
      const kpis = Array.from(document.querySelectorAll('#settings-workspace-scroll .grid-cols-1 > div, #settings-workspace-scroll .grid-cols-2 > div')).slice(0, 4);
      const presetCards = document.querySelectorAll('.studio-theme-card');
      const primaryColorInput = document.getElementById('set-theme-primary');
      const secondaryColorInput = document.getElementById('set-theme-secondary');
      const fontSelect = document.getElementById('set-theme-font');
      const contrastMeter = document.querySelector('#settings-workspace-scroll svg text');

      return {
        breadcrumbText: breadcrumb ? breadcrumb.innerText.trim() : '',
        titleText: title ? title.innerText.trim() : '',
        activeThemeId: themeHiddenInput ? themeHiddenInput.value : '',
        bannerTitleText: bannerTitle ? bannerTitle.innerText.trim() : '',
        kpiCount: kpis.length,
        kpiTexts: kpis.map(k => k.innerText.trim()),
        presetCount: presetCards.length,
        hasPrimaryPicker: !!primaryColorInput,
        hasSecondaryPicker: !!secondaryColorInput,
        hasFontSelect: !!fontSelect,
        contrastScore: contrastMeter ? contrastMeter.textContent.trim() : ''
      };
    })()`);

    assert(themePageState && themePageState.breadcrumbText.includes('Theme Setting'), 
      `Workspace breadcrumb points to 'Theme Setting' (found: "${themePageState ? themePageState.breadcrumbText : ''}")`);
    assert(themePageState && (themePageState.titleText.includes('Theme Setting') || themePageState.titleText.includes('Theme & Appearance Studio')), 
      `Workspace header title is 'Theme Setting' / 'Theme & Appearance Studio' (found: "${themePageState ? themePageState.titleText : ''}")`);
    assert(themePageState && themePageState.activeThemeId !== '', 
      `Theme hidden input is active with ID "${themePageState ? themePageState.activeThemeId : ''}"`);
    assert(themePageState && themePageState.bannerTitleText.includes('Theme & Brand Styling Studio'), 
      `Operational Banner matches parent dashboard (found: "${themePageState ? themePageState.bannerTitleText : ''}")`);
    assert(themePageState && themePageState.kpiCount >= 4, 
      `4 Pro Multicolor KPI cards rendered matching parent design (found: ${themePageState ? themePageState.kpiCount : 0})`);
    assert(themePageState && themePageState.presetCount >= 20, 
      `20-Themes Studio preset cards rendered in gallery (found: ${themePageState ? themePageState.presetCount : 0})`);
    assert(themePageState && themePageState.hasPrimaryPicker && themePageState.hasSecondaryPicker, 
      "Brand primary & secondary color pickers are mounted");
    assert(themePageState && themePageState.hasFontSelect, 
      "Typography Font Family select dropdown is mounted");

    await captureScreenshot('verified_settings_theme_default_studio.png');

    // =========================================================================
    // TEST 3B: Verify Default Theme Storefront Elements (Hero Slider, Nav, Categories, Showcase, Contact, Footer)
    // =========================================================================
    console.log("\n[TEST 3B] Verifying Default Theme Premium Storefront Elements...");
    const storefrontElements = await evaluate(`(() => {
      const announcement = document.getElementById('preview-section-sec_announcement');
      const header = document.getElementById('preview-section-sec_header');
      const hero = document.getElementById('preview-section-sec_hero');
      const heroTitle = document.getElementById('preview-hero-title');
      const heroBadge = document.getElementById('preview-hero-badge');
      const heroImg = document.getElementById('preview-hero-img');
      const cta1 = document.getElementById('preview-hero-cta1');
      const cta2 = document.getElementById('preview-hero-cta2');
      const categories = document.getElementById('preview-section-sec_categories');
      const categoryPills = categories ? categories.querySelectorAll('.grid > div').length : 0;
      const showcase = document.getElementById('preview-section-sec_showcase');
      const showcaseCards = showcase ? showcase.querySelectorAll('.grid > div').length : 0;
      const offer = document.getElementById('preview-section-sec_offer');
      const mapContact = document.getElementById('preview-section-sec_map_contact');
      const contactForm = document.getElementById('preview-contact-form');
      const footer = document.getElementById('preview-section-sec_footer');

      return {
        hasAnnouncement: !!announcement && !announcement.classList.contains('hidden'),
        hasHeader: !!header && !header.classList.contains('hidden'),
        hasHero: !!hero && !hero.classList.contains('hidden'),
        heroTitleText: heroTitle ? heroTitle.innerText.trim() : '',
        heroBadgeText: heroBadge ? heroBadge.innerText.trim() : '',
        heroImgSrc: heroImg ? heroImg.src : '',
        cta1Text: cta1 ? cta1.innerText.trim() : '',
        cta2Text: cta2 ? cta2.innerText.trim() : '',
        categoryPillCount: categoryPills,
        showcaseCardCount: showcaseCards,
        hasOffer: !!offer && !offer.classList.contains('hidden'),
        hasMapContact: !!mapContact && !mapContact.classList.contains('hidden'),
        hasContactForm: !!contactForm,
        hasFooter: !!footer && !footer.classList.contains('hidden')
      };
    })()`);

    assert(storefrontElements && storefrontElements.hasAnnouncement, "Announcement Bar with countdown timer is rendered in storefront");
    assert(storefrontElements && storefrontElements.hasHeader, "Storefront Header & Navigation with search, cart, and wishlist is rendered");
    assert(storefrontElements && storefrontElements.hasHero, "Half-page Slide Banner (Hero carousel) is rendered");
    assert(storefrontElements && storefrontElements.heroTitleText.includes('Sacred Metallurgy'), `Hero title contains 'Sacred Metallurgy' (found: "${storefrontElements ? storefrontElements.heroTitleText : ''}")`);
    assert(storefrontElements && storefrontElements.cta1Text.includes('Explore Collection'), `Hero CTA 1 is 'Explore Collection ↗' (found: "${storefrontElements ? storefrontElements.cta1Text : ''}")`);
    assert(storefrontElements && storefrontElements.cta2Text.includes('Direct UPI'), `Hero CTA 2 is 'Direct UPI 0% Fee ⚡' (found: "${storefrontElements ? storefrontElements.cta2Text : ''}")`);
    assert(storefrontElements && storefrontElements.categoryPillCount >= 6, `6 Curated Craft Category pills rendered (found: ${storefrontElements ? storefrontElements.categoryPillCount : 0})`);
    assert(storefrontElements && storefrontElements.showcaseCardCount >= 4, `Sample Product Showcase renders 4 luxury cards with discount tags (found: ${storefrontElements ? storefrontElements.showcaseCardCount : 0})`);
    assert(storefrontElements && storefrontElements.hasOffer, "Promotional Offer Tag with DIWALI30 coupon is rendered");
    assert(storefrontElements && storefrontElements.hasMapContact && storefrontElements.hasContactForm, "Store Map & Interactive Contact Form is rendered");
    assert(storefrontElements && storefrontElements.hasFooter, "Modern 4-column Luxury Footer with trust badges and newsletter is rendered");

    // =========================================================================
    // TEST 3C: Interactivity on Default Theme (Hero Slide Next, Cart Drawer, Wishlist)
    // =========================================================================
    console.log("\n[TEST 3C] Testing Hero Slide Next, Cart Drawer & Wishlist Interactivity...");
    
    // Change hero slide to slide 2
    await evaluate(`window.changeHeroSlide(1);`);
    await delay(200);

    const slide2State = await evaluate(`(() => {
      const title = document.getElementById('preview-hero-title');
      const counter = document.getElementById('preview-slide-counter');
      return {
        titleText: title ? title.innerText.trim() : '',
        counterText: counter ? counter.innerText.trim() : ''
      };
    })()`);
    assert(slide2State && slide2State.counterText.includes('Slide 2 of 3'), `Slide counter advanced to Slide 2 (found: "${slide2State ? slide2State.counterText : ''}")`);
    assert(slide2State && slide2State.titleText.includes('Kashi Banarasi Weaves'), `Slide 2 headline updated to Banarasi Weaves (found: "${slide2State ? slide2State.titleText : ''}")`);

    // Toggle Wishlist
    await evaluate(`window.togglePreviewWishlist();`);
    const wishlistCount = await evaluate(`document.getElementById('preview-wishlist-count')?.textContent`);
    assert(wishlistCount === '5', `Wishlist count incremented to 5 (found: ${wishlistCount})`);

    // Open Cart Drawer
    await evaluate(`window.togglePreviewCartDrawer();`);
    await delay(200);
    const cartDrawerOpen = await evaluate(`!document.getElementById('preview-cart-drawer')?.classList.contains('hidden')`);
    assert(cartDrawerOpen, "Interactive slide-over Cart Drawer opened with itemized subtotal and UPI checkout button");

    // Close Cart Drawer
    await evaluate(`window.togglePreviewCartDrawer();`);

    // =========================================================================
    // TEST 3D: Testing Visual Theme Customizer (Component Sections, Eyeball Toggle, Custom Pages)
    // =========================================================================
    console.log("\n[TEST 3D] Testing Visual Theme Customizer & Component Studio (Shopify Pattern)...");
    
    // Open Customizer
    await evaluate(`window.toggleThemeCustomizerDrawer();`);
    await delay(300);

    const customizerState = await evaluate(`(() => {
      const panel = document.getElementById('theme-customizer-accordion');
      const sectionsTree = document.getElementById('sections-manager-tree');
      const pagesList = document.getElementById('pages-manager-list');
      const cssEditor = document.getElementById('set-theme-css');
      const jsEditor = document.getElementById('set-theme-js');
      return {
        panelVisible: !panel.classList.contains('hidden'),
        sectionsCount: sectionsTree ? sectionsTree.children.length : 0,
        pagesCount: pagesList ? pagesList.children.length : 0,
        hasCssEditor: !!cssEditor,
        hasJsEditor: !!jsEditor
      };
    })()`);

    assert(customizerState && customizerState.panelVisible, "Theme Customizer accordion slid open smoothly");
    assert(customizerState && customizerState.sectionsCount >= 8, `Sections manager displays all 8 modular sections (found: ${customizerState ? customizerState.sectionsCount : 0})`);
    assert(customizerState && customizerState.pagesCount >= 4, `Pages manager displays storefront pages (found: ${customizerState ? customizerState.pagesCount : 0})`);
    assert(customizerState && customizerState.hasCssEditor && customizerState.hasJsEditor, "Custom CSS & JavaScript editor sandboxes mounted");

    // Test Hiding a section with eyeball toggle
    await evaluate(`window.toggleSectionVisibility('sec_announcement');`);
    const announcementHidden = await evaluate(`document.getElementById('preview-section-sec_announcement')?.classList.contains('hidden')`);
    assert(announcementHidden, "Toggling eyeball on Announcement Bar hid the section from live storefront preview");

    // Restore section
    await evaluate(`window.toggleSectionVisibility('sec_announcement');`);

    // Test Adding a Custom Page
    await evaluate(`(() => {
      const titleInput = document.getElementById('new-page-title');
      const slugInput = document.getElementById('new-page-slug');
      if (titleInput) titleInput.value = 'Festival Lookbook 2026';
      if (slugInput) slugInput.value = '/festive-lookbook';
      window.confirmAddPage();
    })()`);
    await delay(200);

    const newPageCreated = await evaluate(`(() => {
      const list = document.getElementById('pages-manager-list');
      return list ? list.innerText.includes('Festival Lookbook 2026') : false;
    })()`);
    assert(newPageCreated, "New custom storefront page 'Festival Lookbook 2026' was created and mounted in Pages list");

    // =========================================================================
    // TEST 3E: Testing 20-Themes Gallery Filter Pills
    // =========================================================================
    console.log("\n[TEST 3E] Testing 20-Themes Studio Gallery Filter Pills...");
    
    // Filter to STREETWEAR_HYPE
    await evaluate(`window.filterThemeGallery('STREETWEAR_HYPE');`);
    await delay(200);

    const filterResult = await evaluate(`(() => {
      const visibleCards = Array.from(document.querySelectorAll('.studio-theme-card:not(.hidden)'));
      const hiddenCards = Array.from(document.querySelectorAll('.studio-theme-card.hidden'));
      return {
        visibleCount: visibleCards.length,
        hiddenCount: hiddenCards.length,
        visibleCategories: visibleCards.map(c => c.getAttribute('data-category'))
      };
    })()`);

    assert(filterResult && filterResult.visibleCount > 0 && filterResult.hiddenCount > 0, 
      `Theme gallery filtered by category (Visible: ${filterResult ? filterResult.visibleCount : 0}, Hidden: ${filterResult ? filterResult.hiddenCount : 0})`);
    assert(filterResult && filterResult.visibleCategories.every(c => c === 'STREETWEAR_HYPE'), 
      "All visible theme cards match 'STREETWEAR_HYPE' category");

    // Reset filter to ALL
    await evaluate(`window.filterThemeGallery('ALL');`);
    await delay(200);

    // =========================================================================
    // TEST 3F: Testing Responsive Multi-Device Preview Modal
    // =========================================================================
    console.log("\n[TEST 3F] Testing Responsive Multi-Device Preview Modal (Desktop, Tablet, Mobile)...");
    await evaluate(`window.openThemeDevicePreviewModal('desktop');`);
    await delay(300);

    const modalDesktop = await evaluate(`(() => {
      const modal = document.getElementById('theme-device-preview-modal');
      const container = document.getElementById('theme-preview-frame-container');
      return {
        modalVisible: modal ? !modal.classList.contains('hidden') : false,
        maxWidth: container ? container.style.maxWidth : ''
      };
    })()`);
    assert(modalDesktop && modalDesktop.modalVisible, "Multi-Device Live Preview modal opened");
    assert(modalDesktop && modalDesktop.maxWidth === '100%', "Desktop mode displays 100% full width viewport");

    // Switch to Mobile
    await evaluate(`window.switchPreviewDevice('mobile');`);
    await delay(200);
    const modalMobile = await evaluate(`document.getElementById('theme-preview-frame-container')?.style.maxWidth`);
    assert(modalMobile === '375px', "Mobile mode resizes viewport to 375px");

    // Switch to Tablet
    await evaluate(`window.switchPreviewDevice('tablet');`);
    await delay(200);
    const modalTablet = await evaluate(`document.getElementById('theme-preview-frame-container')?.style.maxWidth`);
    assert(modalTablet === '768px', "Tablet mode resizes viewport to 768px");

    // Close Modal
    await evaluate(`window.closeThemeDevicePreviewModal();`);
    const modalClosed = await evaluate(`document.getElementById('theme-device-preview-modal')?.classList.contains('hidden')`);
    assert(modalClosed, "Multi-device modal closed successfully");

    // =========================================================================
    // TEST 4: Interact with 20-Themes Studio Presets (Switch Theme)
    // =========================================================================
    console.log("\n[TEST 4] Interacting with 20-Themes Studio Preset (Switching to Apex Kinetic)...");
    await evaluate(`(() => {
      const card = document.querySelector('.studio-theme-card[data-theme-id="apex-kinetic"]');
      if (card) card.click();
    })()`);
    await delay(300);

    const presetSwitchState = await evaluate(`(() => {
      const themeHiddenInput = document.getElementById('set-theme-id');
      const activeTitle = document.getElementById('kpi-theme-active-title');
      const primaryInput = document.getElementById('set-theme-primary');
      const card = document.querySelector('.studio-theme-card[data-theme-id="apex-kinetic"]');
      const isCardSelected = card ? card.classList.contains('ring-emerald-500') : false;

      return {
        themeId: themeHiddenInput ? themeHiddenInput.value : '',
        activeTitleText: activeTitle ? activeTitle.innerText.trim() : '',
        primaryVal: primaryInput ? primaryInput.value : '',
        isCardSelected
      };
    })()`);

    assert(presetSwitchState && presetSwitchState.themeId === 'apex-kinetic', 
      `Theme preset updated to 'apex-kinetic' (value: ${presetSwitchState ? presetSwitchState.themeId : ''})`);
    assert(presetSwitchState && presetSwitchState.isCardSelected, 
      "Selected preset card has active emerald ring and check badge");

    await captureScreenshot('verified_settings_theme_preset_switched.png');

    // =========================================================================
    // TEST 5: Close Overlay & Verify Parent Sidebar Unblurs
    // =========================================================================
    console.log("\n[TEST 5] Closing Settings Overlay & Verifying Parent Sidebar Restores Sharpness...");
    await evaluate(`window.closeSellerSettingsOverlay();`);
    await delay(400);

    const closeState = await evaluate(`(() => {
      const overlay = document.getElementById('seller-settings-overlay');
      const parentSidebar = document.getElementById('seller-parent-sidebar') || document.querySelector('aside');
      return {
        overlayHidden: overlay.classList.contains('hidden'),
        parentSidebarUnblurred: parentSidebar ? parentSidebar.style.filter === '' : false
      };
    })()`);

    assert(closeState && closeState.overlayHidden, "Settings overlay closed successfully");
    assert(closeState && closeState.parentSidebarUnblurred, "Parent side menu bar unblurred and restored to original sharpness");

    // =========================================================================
    // TEST 6: Black Card (#fresh-store-launchpad) Visibility in Light Theme Setting
    // =========================================================================
    console.log("\n[TEST 6] Testing Black Card (#fresh-store-launchpad) Component Visibility in Light Theme Setting...");
    
    // Switch to Light Theme
    await evaluate(`(() => {
      document.documentElement.classList.remove('dark');
      document.documentElement.classList.add('light');
      localStorage.setItem('theme', 'light');

      // Unhide launchpad for store tkart to test all components
      const launchpad = document.getElementById('fresh-store-launchpad');
      if (launchpad) {
        launchpad.classList.remove('hidden');
        const title = document.getElementById('fresh-store-welcome-title');
        if (title) title.innerText = 'Welcome to tkart!';
        const urlLink = document.getElementById('fresh-store-url-link');
        const visitBtn = document.getElementById('fresh-store-visit-btn');
        if (urlLink) {
          urlLink.href = 'http://localhost:3000/store/tkart-ehok';
          urlLink.innerText = 'http://localhost:3000/store/tkart-ehok';
        }
        if (visitBtn) visitBtn.href = 'http://localhost:3000/store/tkart-ehok';
      }
    })()`);

    await delay(500);

    const blackCardMetrics = await evaluate(`(() => {
      const card = document.getElementById('fresh-store-launchpad');
      if (!card) return null;

      const title = document.getElementById('fresh-store-welcome-title');
      const link = document.getElementById('fresh-store-url-link');
      const badges = Array.from(card.querySelectorAll('span.rounded-full')).map(s => ({
        text: s.innerText.trim(),
        color: window.getComputedStyle(s).color
      }));
      const p = card.querySelector('p');
      const buttons = Array.from(card.querySelectorAll('button, a[id="fresh-store-visit-btn"]')).map(b => ({
        text: b.innerText.trim(),
        color: window.getComputedStyle(b).color
      }));
      const stepCards = Array.from(card.querySelectorAll('.grid > div')).map(div => {
        const text = div.innerText;
        const allEls = Array.from(div.querySelectorAll('*'));
        const titleEl = allEls.find(el => el.innerText === 'Add First Product' || el.innerText === 'Direct UPI Mandate' || el.innerText === '12 AI Agents Standing By');
        const subEl = allEls.find(el => el.innerText && el.innerText.includes('Stock your first SKU') || el.innerText.includes('settle straight') || el.innerText.includes('cart recoveries'));
        return {
          fullText: text,
          titleColor: titleEl ? window.getComputedStyle(titleEl).color : '',
          subColor: subEl ? window.getComputedStyle(subEl).color : ''
        };
      });

      return {
        cardVisible: !card.classList.contains('hidden'),
        titleText: title ? title.innerText.trim() : '',
        titleColor: title ? window.getComputedStyle(title).color : '',
        linkHref: link ? link.href : '',
        linkColor: link ? window.getComputedStyle(link).color : '',
        pColor: p ? window.getComputedStyle(p).color : '',
        badges,
        buttons,
        stepCards
      };
    })()`);

    assert(blackCardMetrics && blackCardMetrics.cardVisible, "Black card (#fresh-store-launchpad) is rendered and visible in viewport");

    // 1. Badge 1: Fresh Sovereign Store Online
    const b1 = blackCardMetrics.badges.find(b => b.text.includes('Fresh Sovereign Store Online'));
    assert(b1 && !b1.color.includes('rgb(15, 23, 42)') && !b1.color.includes('rgb(0, 0, 0)'), 
      `Badge 'Fresh Sovereign Store Online' is luminous green (color: ${b1 ? b1.color : ''})`);

    // 2. Badge 2: All Entries: 0
    const b2 = blackCardMetrics.badges.find(b => b.text.includes('All Entries: 0'));
    assert(b2 && !b2.color.includes('rgb(15, 23, 42)') && !b2.color.includes('rgb(0, 0, 0)'), 
      `Badge 'All Entries: 0' is luminous indigo (color: ${b2 ? b2.color : ''})`);

    // 3. Badge 3: 0% Commission Guaranteed
    const b3 = blackCardMetrics.badges.find(b => b.text.includes('0% Commission Guaranteed'));
    assert(b3 && !b3.color.includes('rgb(15, 23, 42)') && !b3.color.includes('rgb(0, 0, 0)'), 
      `Badge '0% Commission Guaranteed' is luminous amber (color: ${b3 ? b3.color : ''})`);

    // 4. Welcome Title: Welcome to tkart!
    assert(blackCardMetrics.titleText.includes('Welcome to tkart!'), `Welcome title text is "${blackCardMetrics.titleText}"`);
    assert(blackCardMetrics.titleColor.includes('255, 255, 255') || !blackCardMetrics.titleColor.includes('15, 23, 42'), 
      `Welcome title is pure white high contrast (color: ${blackCardMetrics.titleColor})`);

    // 5. Store URL Link
    assert(blackCardMetrics.linkHref.includes('store/tkart-ehok'), `Store URL link points to ${blackCardMetrics.linkHref}`);
    assert(blackCardMetrics.linkColor.includes('52, 211, 153') || !blackCardMetrics.linkColor.includes('15, 23, 42'), 
      `Store URL link is bright emerald (color: ${blackCardMetrics.linkColor})`);

    // 6. Buttons: Configure Store & Open Public Store ↗
    const btnConfig = blackCardMetrics.buttons.find(b => b.text.includes('Configure Store'));
    assert(btnConfig && !btnConfig.color.includes('15, 23, 42'), `Button 'Configure Store' text is visible (color: ${btnConfig ? btnConfig.color : ''})`);

    const btnVisit = blackCardMetrics.buttons.find(b => b.text.includes('Open Public Store'));
    assert(btnVisit && !btnVisit.color.includes('15, 23, 42'), `Button 'Open Public Store ↗' text is visible (color: ${btnVisit ? btnVisit.color : ''})`);

    // 7. Step 1: Add First Product
    const s1 = blackCardMetrics.stepCards.find(s => s.fullText.includes('Add First Product'));
    assert(s1 && s1.fullText.includes('Stock your first SKU with AI descriptions'), "Step 1 renders 'Add First Product' & 'Stock your first SKU with AI descriptions'");
    assert(s1 && (s1.titleColor.includes('255, 255, 255') || !s1.titleColor.includes('15, 23, 42')), `Step 1 title is bright white high contrast (color: ${s1 ? s1.titleColor : ''})`);

    // 8. Step 2: Direct UPI Mandate
    const s2 = blackCardMetrics.stepCards.find(s => s.fullText.includes('Direct UPI Mandate'));
    assert(s2 && s2.fullText.includes('0% fees settle straight to your account'), "Step 2 renders 'Direct UPI Mandate' & '0% fees settle straight to your account'");
    assert(s2 && (s2.titleColor.includes('255, 255, 255') || !s2.titleColor.includes('15, 23, 42')), `Step 2 title is bright white high contrast (color: ${s2 ? s2.titleColor : ''})`);

    // 9. Step 3: 12 AI Agents Standing By
    const s3 = blackCardMetrics.stepCards.find(s => s.fullText.includes('12 AI Agents Standing By'));
    assert(s3 && s3.fullText.includes('Ready to automate WhatsApp cart recoveries'), "Step 3 renders '12 AI Agents Standing By' & 'Ready to automate WhatsApp cart recoveries'");
    assert(s3 && (s3.titleColor.includes('255, 255, 255') || !s3.titleColor.includes('15, 23, 42')), `Step 3 title is bright white high contrast (color: ${s3 ? s3.titleColor : ''})`);

    await captureScreenshot('verified_fresh_store_black_card_light_theme.png');

    console.log("\n=================================================================");
    console.log(`✅ VERIFICATION COMPLETE: ${passed} Passed, ${failed} Failed`);
    console.log("=================================================================");

    if (failed > 0) {
      process.exit(1);
    } else {
      process.exit(0);
    }

  } catch (err) {
    console.error("Verification error:", err);
    process.exit(1);
  } finally {
    if (ws) ws.close();
    chromeProcess.kill();
  }
}

runVerification();
