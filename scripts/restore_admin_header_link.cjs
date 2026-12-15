const fs = require('fs');

const adminDesktopNav = `          <a href="/admin" onclick="if(!event.ctrlKey && !event.metaKey && !event.shiftKey){ event.preventDefault(); window.openAdminLoginModal(); }" class="px-2 xl:px-3 py-1.5 text-xs font-semibold theme-body hover:text-amber-500 dark:hover:text-amber-400 rounded-lg transition-all flex items-center gap-1.5 whitespace-nowrap cursor-pointer shrink-0" title="SuperAdmin Console & Authentication Panel">
            <span class="material-symbols-outlined text-sm text-amber-500 notranslate" translate="no">shield</span>
            <span>SuperAdmin</span>
          </a>`;

const adminMobileNav = `        <a href="/admin" onclick="window.toggleMobileNav(); window.openAdminLoginModal();" class="block px-3 py-2 text-xs font-semibold theme-body hover:text-amber-400 rounded-lg flex items-center gap-1.5">
          <span class="material-symbols-outlined text-sm text-amber-500 notranslate" translate="no">shield</span>
          <span>SuperAdmin Console</span>
        </a>`;

// 1. landing_page.html
let landing = fs.readFileSync('stitch-designs/landing_page.html', 'utf8');

if (!landing.includes('href="/admin"')) {
  // Add right after FAQ & Guides in desktop nav
  landing = landing.replace(
    '<span>FAQ &amp; Guides</span>\n          </a>\n        </nav>',
    `<span>FAQ &amp; Guides</span>\n          </a>\n${adminDesktopNav}\n        </nav>`
  );

  // Add right after FAQ & Guides in mobile drawer
  landing = landing.replace(
    '<span>FAQ &amp; Guides</span>\n        </a>\n        <div class="pt-3 border-t',
    `<span>FAQ &amp; Guides</span>\n        </a>\n${adminMobileNav}\n        <div class="pt-3 border-t`
  );

  fs.writeFileSync('stitch-designs/landing_page.html', landing, 'utf8');
  console.log('[PASS] Added SuperAdmin link to landing_page.html');
} else {
  console.log('[INFO] landing_page.html already has href="/admin"');
}

// 2. registered_stores.html
let reg = fs.readFileSync('stitch-designs/registered_stores.html', 'utf8');
if (!reg.includes('href="/admin"')) {
  reg = reg.replace(
    '<span>FAQ &amp; Guides</span>\n          </a>\n        </nav>',
    `<span>FAQ &amp; Guides</span>\n          </a>\n${adminDesktopNav}\n        </nav>`
  );
  reg = reg.replace(
    'FAQ &amp; Guides</a>\n      </div>',
    `FAQ &amp; Guides</a>\n${adminMobileNav}\n      </div>`
  );
  fs.writeFileSync('stitch-designs/registered_stores.html', reg, 'utf8');
  console.log('[PASS] Added SuperAdmin link to registered_stores.html');
} else {
  console.log('[INFO] registered_stores.html already has href="/admin"');
}

// 3. themes_showcase.html
let themes = fs.readFileSync('stitch-designs/themes_showcase.html', 'utf8');
if (!themes.includes('href="/admin"')) {
  themes = themes.replace(
    '<span>FAQ &amp; Guides</span>\n          </a>\n        </nav>',
    `<span>FAQ &amp; Guides</span>\n          </a>\n${adminDesktopNav}\n        </nav>`
  );
  themes = themes.replace(
    'FAQ &amp; Guides</a>\n      </div>',
    `FAQ &amp; Guides</a>\n${adminMobileNav}\n      </div>`
  );
  fs.writeFileSync('stitch-designs/themes_showcase.html', themes, 'utf8');
  console.log('[PASS] Added SuperAdmin link to themes_showcase.html');
} else {
  console.log('[INFO] themes_showcase.html already has href="/admin"');
}

// 4. exclusive_features.html
let feats = fs.readFileSync('stitch-designs/exclusive_features.html', 'utf8');
if (!feats.includes('href="/admin"')) {
  feats = feats.replace(
    '<span>FAQ &amp; Guides</span>\n          </a>\n        </nav>',
    `<span>FAQ &amp; Guides</span>\n          </a>\n${adminDesktopNav}\n        </nav>`
  );
  feats = feats.replace(
    'FAQ &amp; Guides</a>\n      </div>',
    `FAQ &amp; Guides</a>\n${adminMobileNav}\n      </div>`
  );
  fs.writeFileSync('stitch-designs/exclusive_features.html', feats, 'utf8');
  console.log('[PASS] Added SuperAdmin link to exclusive_features.html');
} else {
  console.log('[INFO] exclusive_features.html already has href="/admin"');
}

