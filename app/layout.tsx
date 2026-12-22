import type { Metadata } from 'next';
import './globals.css';
import { AgentationFeedback } from '@/components/feedback/AgentationWrapper';
import { PlatformThemeProvider } from '@/components/theme/PlatformThemeProvider';
import { ensureHydratedFromSupabase } from '@/lib/storage/supabase-hydration';
import { fetchUploadAssetFromCloud } from '@/lib/storage/supabase-storage';
import { fetchPublishedArtifactFromCloud } from '@/lib/storage/supabase-storage';

// One-time app initialization: hydrate from Supabase after Render sleep/restart
let appInitialized = false;

async function initializeApp() {
  if (appInitialized) return;
  appInitialized = true;

  // Hydrate local Prisma + JSON from Supabase cloud (bounded, idempotent, 30s TTL)
  try {
    await ensureHydratedFromSupabase(false);
  } catch (e) {
    console.warn('[AppInit] Hydration warning:', e);
  }
}

// Trigger initialization on module load (server-side during SSR, client-side on first render)
if (typeof window === 'undefined') {
  // Server-side: start hydration but don't block page render
  initializeApp().catch(() => { });
} else {
  // Client-side: hydrate after mount
  if (typeof document !== 'undefined') {
    if (document.readyState === 'loading') {
      document.addEventListener('DOMContentLoaded', () => initializeApp());
    } else {
      initializeApp();
    }
  }
}

export const metadata: Metadata = {
  title: 'Sellerz - AI Store Builder & Merchant Cockpit',
  description: 'Autonomous multi-tenant commerce operating system and visual storefront studio',
  metadataBase: new URL(process.env.NEXT_PUBLIC_APP_URL ?? 'http://localhost:3000'),
  icons: {
    icon: '/static/sellerz-logo.jpeg',
    apple: '/static/sellerz-logo.jpeg',
  },
  openGraph: {
    type: 'website',
    locale: 'en_IN',
    siteName: 'Sellerz',
  },
};

export default function RootLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return (
    <html lang="en" suppressHydrationWarning>
      <head>
        {/* Preconnect to critical third-party origins */}
        <link rel="preconnect" href="https://fonts.googleapis.com" />
        <link rel="preconnect" href="https://fonts.gstatic.com" crossOrigin="anonymous" />
        <link rel="preconnect" href="https://cdn.jsdelivr.net" crossOrigin="anonymous" />

        {/* DNS prefetch for other external resources */}
        <link rel="dns-prefetch" href="https://fonts.googleapis.com" />
        <link rel="dns-prefetch" href="https://fonts.gstatic.com" />
        <link rel="dns-prefetch" href="https://cdn.jsdelivr.net" />

        {/* Optimized Google Fonts loading with font-display: swap */}
        <link
          rel="preload"
          as="style"
          href="https://fonts.googleapis.com/css2?family=Cinzel:wght@400;600;700;800;900&family=Cormorant+Garamond:ital,wght@0,400;0,600;0,700;1,400&family=Inter:wght@300;400;500;600;700&family=Montserrat:wght@400;500;600;700;800&family=Outfit:wght@400;500;600;700;800&family=Playfair+Display:ital,wght@0,400;0,600;0,700;1,400&family=Plus+Jakarta+Sans:wght@300;400;500;600;700;800&family=Space+Grotesk:wght@300;400;500;600;700&family=Syne:wght@400;600;700;800&family=Caveat:wght@400;600;700&display=swap"
        />
        <link
          rel="stylesheet"
          href="https://fonts.googleapis.com/css2?family=Cinzel:wght@400;600;700;800;900&family=Cormorant+Garamond:ital,wght@0,400;0,600;0,700;1,400&family=Inter:wght@300;400;500;600;700&family=Montserrat:wght@400;500;600;700;800&family=Outfit:wght@400;500;600;700;800&family=Playfair+Display:ital,wght@0,400;0,600;0,700;1,400&family=Plus+Jakarta+Sans:wght@300;400;500;600;700;800&family=Space+Grotesk:wght@300;400;500;600;700&family=Syne:wght@400;600;700;800&family=Caveat:wght@400;600;700&display=swap"
        />
        <link
          rel="stylesheet"
          href="https://fonts.googleapis.com/css2?family=Material+Symbols+Outlined:opsz,wght,FILL,GRAD@20..48,100..700,0..1,-50..200"
        />

        {/* Bootstrap CSS removed from global root layout to prevent `!important` `.bg-white` and `.flex-wrap` overrides on Tailwind light/dark builder and admin panels; storefront `.sovereign-bootstrap-component` elements are styled via scoped rules in globals.css */}

        {/* Bootstrap Icons with SRI */}
        <link
          rel="stylesheet"
          href="https://cdn.jsdelivr.net/npm/bootstrap-icons@1.11.3/font/bootstrap-icons.min.css"
          integrity="sha384-tViUnnbYAV00FLIhhi3v/dWt3Jxw4gZQcNoSCxCIFNJVCx7/D55/wXsrNIRANwdD"
          crossOrigin="anonymous"
        />

        {/* Bootstrap JS with SRI - loaded as module for better caching */}
        <script
          type="module"
          src="https://cdn.jsdelivr.net/npm/bootstrap@5.3.3/dist/js/bootstrap.bundle.min.js"
          integrity="sha384-YvpcrYf0tY3lHB60NNkmXc5s9fDVZLESaAA55NDzOxhy9GkcIdslK1eN7N6jIeHz"
          crossOrigin="anonymous"
          defer
        />

        {/* Theme initialization script - runs before hydration to prevent flash */}
        <script
          dangerouslySetInnerHTML={{
            __html: `
              (function() {
                try {
                  var saved = localStorage.getItem('sellerhub_mode') || localStorage.getItem('sellerhub_theme') || localStorage.getItem('theme');
                  var html = document.documentElement;
                  if (saved === 'light') {
                    html.classList.remove('dark');
                    html.classList.add('light');
                    html.setAttribute('data-theme', 'light');
                  } else {
                    html.classList.remove('light');
                    html.classList.add('dark');
                    html.setAttribute('data-theme', 'dark');
                  }
                } catch (e) {}
              })();
            `,
          }}
        />

        {/* Performance monitoring */}
        <script
          dangerouslySetInnerHTML={{
            __html: `
              (function() {
                if ('performance' in window && 'PerformanceObserver' in window) {
                  try {
                    var observer = new PerformanceObserver(function(list) {
                      var entries = list.getEntries();
                      entries.forEach(function(entry) {
                        if (entry.entryType === 'largest-contentful-paint') {
                          console.log('[Perf] LCP:', entry.startTime.toFixed(2) + 'ms');
                        }
                        if (entry.entryType === 'first-input') {
                          console.log('[Perf] FID:', entry.processingStart - entry.startTime + 'ms');
                        }
                        if (entry.entryType === 'layout-shift' && !entry.hadRecentInput) {
                          console.log('[Perf] CLS:', entry.value.toFixed(4));
                        }
                      });
                    });
                    observer.observe({ type: 'largest-contentful-paint', buffered: true });
                    observer.observe({ type: 'first-input', buffered: true });
                    observer.observe({ type: 'layout-shift', buffered: true });
                  } catch (e) {}
                }
              })();
            `,
          }}
        />
      </head>
      <body className="bg-slate-50 dark:bg-sovereign-canvas text-slate-900 dark:text-slate-100 antialiased min-h-screen overflow-x-clip transition-colors duration-150">
        <PlatformThemeProvider>
          {children}
          <AgentationFeedback />
        </PlatformThemeProvider>
        <script src="/static/realtime-sync.js" defer />
      </body>
    </html>
  );
}

