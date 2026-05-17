# 01 · PWA Setup

> Web app manifest, service worker, install prompt, and app shell.

## Purpose

Make Buffalo installable on mobile devices with a native-app feel. Builders should be able to add Buffalo to their home screen and launch it like any other app — full screen, fast load, persistent.

## Dependencies

- Next.js 15 app router
- Service worker compatible hosting (Vercel)

---

## 1.1 Web app manifest

`apps/web/public/manifest.json`:

```json
{
  "name": "Buffalo",
  "short_name": "Buffalo",
  "description": "Build in public. Prove your work.",
  "start_url": "/dashboard",
  "display": "standalone",
  "background_color": "#ffffff",
  "theme_color": "#1a1a1a",
  "orientation": "portrait-primary",
  "icons": [
    {
      "src": "/icons/icon-192.png",
      "sizes": "192x192",
      "type": "image/png",
      "purpose": "any maskable"
    },
    {
      "src": "/icons/icon-512.png",
      "sizes": "512x512",
      "type": "image/png",
      "purpose": "any maskable"
    },
    {
      "src": "/icons/icon-1024.png",
      "sizes": "1024x1024",
      "type": "image/png",
      "purpose": "any"
    }
  ],
  "screenshots": [
    {
      "src": "/screenshots/dashboard-mobile.png",
      "sizes": "390x844",
      "type": "image/png",
      "form_factor": "narrow",
      "label": "Builder dashboard"
    },
    {
      "src": "/screenshots/dashboard-desktop.png",
      "sizes": "1920x1080",
      "type": "image/png",
      "form_factor": "wide",
      "label": "Builder dashboard"
    }
  ],
  "categories": ["productivity", "business"],
  "shortcuts": [
    {
      "name": "Quick Log",
      "short_name": "Log",
      "url": "/dashboard/log",
      "icons": [{ "src": "/icons/shortcut-log.png", "sizes": "96x96" }]
    },
    {
      "name": "My Projects",
      "short_name": "Projects",
      "url": "/dashboard/projects",
      "icons": [{ "src": "/icons/shortcut-projects.png", "sizes": "96x96" }]
    }
  ],
  "share_target": {
    "action": "/api/share-target",
    "method": "POST",
    "enctype": "multipart/form-data",
    "params": {
      "title": "title",
      "text": "text",
      "url": "url",
      "files": [
        {
          "name": "media",
          "accept": ["image/*", "video/*"]
        }
      ]
    }
  }
}
```

### Link in layout

`apps/web/app/layout.tsx`:

```tsx
export const metadata: Metadata = {
  manifest: "/manifest.json",
  appleWebApp: {
    capable: true,
    statusBarStyle: "black-translucent",
    title: "Buffalo",
  },
  formatDetection: {
    telephone: false,
  },
};
```

---

## 1.2 Service worker

Using `next-pwa` or Workbox directly.

### Configuration

`next.config.js`:

```js
const withPWA = require("next-pwa")({
  dest: "public",
  register: true,
  skipWaiting: true,
  disable: process.env.NODE_ENV === "development",
  runtimeCaching: [
    {
      urlPattern: /^https:\/\/fonts\.(?:googleapis|gstatic)\.com\/.*/i,
      handler: "CacheFirst",
      options: {
        cacheName: "google-fonts",
        expiration: { maxEntries: 20, maxAgeSeconds: 60 * 60 * 24 * 365 },
      },
    },
    {
      urlPattern: /\.(?:jpg|jpeg|gif|png|svg|ico|webp)$/i,
      handler: "StaleWhileRevalidate",
      options: {
        cacheName: "static-images",
        expiration: { maxEntries: 100, maxAgeSeconds: 60 * 60 * 24 * 30 },
      },
    },
    {
      urlPattern: /^https:\/\/buffalo\.build\/api\/.*/i,
      handler: "NetworkFirst",
      options: {
        cacheName: "api-cache",
        networkTimeoutSeconds: 10,
        expiration: { maxEntries: 50, maxAgeSeconds: 60 * 5 },
      },
    },
  ],
});

module.exports = withPWA({
  // ... rest of Next.js config
});
```

### Caching strategies

| Resource               | Strategy             | Rationale                       |
| ---------------------- | -------------------- | ------------------------------- |
| App shell (HTML)       | NetworkFirst         | Always fresh layout             |
| Static assets (JS/CSS) | CacheFirst           | Immutable, versioned            |
| Images                 | StaleWhileRevalidate | Show cached, refresh background |
| Fonts                  | CacheFirst           | Rarely change                   |
| API responses          | NetworkFirst         | Data freshness priority         |
| Offline page           | CacheOnly            | Pre-cached fallback             |

---

## 1.3 App shell

### Critical CSS

Inline critical CSS for app shell:

```tsx
// apps/web/app/layout.tsx
<head>
  <style dangerouslySetInnerHTML={{ __html: criticalCSS }} />
</head>
```

Critical CSS covers:

- Navigation skeleton
- Loading states
- Basic typography
- Brand colors

### Shell components

```
App Shell
├── Header (logo, nav toggle, profile avatar)
├── Main content area (skeleton)
└── Bottom nav (mobile only)
```

### Pre-cached routes

Service worker pre-caches:

- `/dashboard` — main entry
- `/dashboard/log` — quick logging
- `/offline` — offline fallback

---

## 1.4 Install prompt

### Detection

```tsx
// apps/web/src/hooks/useInstallPrompt.ts
import { useState, useEffect } from "react";

interface BeforeInstallPromptEvent extends Event {
  prompt: () => Promise<void>;
  userChoice: Promise<{ outcome: "accepted" | "dismissed" }>;
}

export function useInstallPrompt() {
  const [promptEvent, setPromptEvent] =
    useState<BeforeInstallPromptEvent | null>(null);
  const [isInstalled, setIsInstalled] = useState(false);

  useEffect(() => {
    // Check if already installed
    if (window.matchMedia("(display-mode: standalone)").matches) {
      setIsInstalled(true);
      return;
    }

    const handler = (e: Event) => {
      e.preventDefault();
      setPromptEvent(e as BeforeInstallPromptEvent);
    };

    window.addEventListener("beforeinstallprompt", handler);
    return () => window.removeEventListener("beforeinstallprompt", handler);
  }, []);

  const prompt = async () => {
    if (!promptEvent) return;
    promptEvent.prompt();
    const { outcome } = await promptEvent.userChoice;
    if (outcome === "accepted") {
      setIsInstalled(true);
    }
    setPromptEvent(null);
  };

  return { canPrompt: !!promptEvent, isInstalled, prompt };
}
```

### Prompt timing

Show install prompt:

- After first successful evidence log (value demonstrated)
- After 3rd session (engagement established)
- Never on first visit
- Never if dismissed in last 30 days

### UI

```tsx
function InstallBanner() {
  const { canPrompt, prompt } = useInstallPrompt();

  if (!canPrompt) return null;

  return (
    <div className="fixed bottom-20 inset-x-4 bg-white shadow-lg rounded-lg p-4">
      <div className="flex items-center gap-3">
        <img src="/icons/icon-64.png" className="w-12 h-12 rounded-lg" />
        <div className="flex-1">
          <p className="font-medium">Add Buffalo to Home Screen</p>
          <p className="text-sm text-gray-600">Quick access to log your work</p>
        </div>
        <button onClick={prompt} className="btn-primary">
          Add
        </button>
      </div>
    </div>
  );
}
```

---

## 1.5 iOS-specific handling

iOS doesn't support `beforeinstallprompt`. Manual instructions needed.

### Detection

```ts
const isIOS = /iPad|iPhone|iPod/.test(navigator.userAgent);
const isInStandaloneMode = "standalone" in navigator && navigator.standalone;
const shouldShowIOSPrompt = isIOS && !isInStandaloneMode;
```

### Instructions modal

```tsx
function IOSInstallModal() {
  return (
    <Modal>
      <h2>Add Buffalo to Home Screen</h2>
      <ol className="space-y-3">
        <li className="flex gap-2">
          <span>1.</span>
          <span>
            Tap the Share button <ShareIcon />
          </span>
        </li>
        <li className="flex gap-2">
          <span>2.</span>
          <span>Scroll down and tap "Add to Home Screen"</span>
        </li>
        <li className="flex gap-2">
          <span>3.</span>
          <span>Tap "Add" in the top right</span>
        </li>
      </ol>
    </Modal>
  );
}
```

---

## 1.6 Status bar

### Meta tags

```tsx
<meta name="theme-color" content="#1a1a1a" />
<meta name="apple-mobile-web-app-status-bar-style" content="black-translucent" />
```

### Dynamic theme color

Change based on route:

```tsx
// Dashboard: dark header
<meta name="theme-color" content="#1a1a1a" />

// Public pages: light header
<meta name="theme-color" content="#ffffff" />
```

---

## 1.7 Offline page

`apps/web/app/offline/page.tsx`:

```tsx
export default function OfflinePage() {
  return (
    <div className="min-h-screen flex items-center justify-center p-4">
      <div className="text-center">
        <WifiOffIcon className="w-16 h-16 mx-auto text-gray-400" />
        <h1 className="mt-4 text-xl font-semibold">You're offline</h1>
        <p className="mt-2 text-gray-600">
          Check your connection and try again.
        </p>
        <button
          onClick={() => window.location.reload()}
          className="mt-4 btn-secondary"
        >
          Retry
        </button>
      </div>
    </div>
  );
}
```

Service worker serves this when network fails and no cache available.

---

## 1.8 Share target

Handle shares from other apps.

`apps/web/app/api/share-target/route.ts`:

```ts
export async function POST(request: Request) {
  const formData = await request.formData();
  const title = formData.get("title") as string;
  const text = formData.get("text") as string;
  const url = formData.get("url") as string;
  const media = formData.getAll("media") as File[];

  // Store in session/local storage for the log form to pick up
  // Redirect to log page
  const params = new URLSearchParams();
  if (title) params.set("title", title);
  if (text) params.set("text", text);
  if (url) params.set("url", url);
  // Media handled separately via temp storage

  return Response.redirect(`/dashboard/log?${params.toString()}`);
}
```

---

## 1.9 Performance budget

| Metric                  | Budget     |
| ----------------------- | ---------- |
| Time to Interactive     | < 3s on 3G |
| App shell paint         | < 1s       |
| Service worker install  | < 2s       |
| Cached page load        | < 500ms    |
| Install prompt response | < 100ms    |

---

## 1.10 Testing

### Unit

- Manifest JSON valid.
- Install prompt hook state transitions.
- iOS detection works.

### Integration

- Service worker registers on first load.
- Cached assets served offline.
- Install prompt appears at right time.

### Manual checklist

- [ ] Lighthouse PWA audit passes
- [ ] Add to Home Screen works on Android Chrome
- [ ] Add to Home Screen works on iOS Safari
- [ ] App launches in standalone mode
- [ ] Offline page shows when disconnected
- [ ] Share target receives content

---

## 1.11 Estimate

| Area                   | Days |
| ---------------------- | ---- |
| Manifest + icons       | 0.5  |
| Service worker config  | 1    |
| App shell optimization | 0.5  |
| Install prompt logic   | 0.5  |
| iOS handling           | 0.25 |
| Share target           | 0.25 |

**Total: ~3 engineering-days**
