# Mobile & PWA Specs — Buffalo Open-Source Accelerator Protocol

> Progressive Web App, offline support, responsive design, and mobile-first logging UX.

**Status:** Deferred reference. This material captures mobile/PWA direction and
may mention legacy `/dashboard` examples. Current app IA lives in
[../../../PRODUCT_IA_UX.md](../../../PRODUCT_IA_UX.md).

## What this is

Buffalo is mobile-first for builders. The logging UX (SMS, quick photos, voice notes) happens on phones. This spec covers the PWA infrastructure, offline capabilities, responsive design system, and mobile-specific features. No native apps in v1.

## Stack (locked)

- **PWA:** Next.js 15 + `next-pwa` (or similar).
- **Service Worker:** Workbox for caching strategies.
- **Push:** Web Push API via VAPID (v2).
- **Storage:** IndexedDB (Dexie.js) for offline queue.
- **Responsive:** Tailwind CSS breakpoints, mobile-first.
- **Media:** Camera API, MediaRecorder for voice (v2).

## Directory index

| Doc                                          | Module                                                 | Status |
| -------------------------------------------- | ------------------------------------------------------ | ------ |
| [01-pwa-setup.md](./01-pwa-setup.md)         | Manifest, service worker, install prompt, app shell    | v1     |
| [02-offline.md](./02-offline.md)             | Offline queue, sync, conflict resolution               | v1     |
| [03-responsive.md](./03-responsive.md)       | Breakpoints, mobile layouts, touch targets             | v1     |
| [04-push.md](./04-push.md)                   | Web Push notifications, VAPID, subscription management | v2     |
| [05-media-capture.md](./05-media-capture.md) | Camera, voice notes, media optimization                | v2     |

## Design principles

### 1. Mobile-first, desktop-capable

- Design for 375px first, scale up.
- Touch targets minimum 44x44px.
- No hover-dependent interactions.
- Thumb-zone awareness for primary actions.

### 2. Offline-tolerant

- Core logging works offline.
- Queued actions sync when online.
- Clear visual feedback for offline state.
- Never lose user data due to connectivity.

### 3. Fast on slow networks

- App shell loads in < 3s on 3G.
- Aggressive caching for static assets.
- Skeleton loaders, not spinners.
- Lazy load below-fold content.

### 4. Native-feeling

- Add to Home Screen prompt at right moment.
- Standalone display mode.
- Status bar theming.
- Smooth animations at 60fps.

## Build order

1. **01-pwa-setup.md** — foundational PWA infrastructure
2. **03-responsive.md** — mobile layouts for core flows
3. **02-offline.md** — offline queue for logging
4. **04-push.md** (v2) — engagement layer
5. **05-media-capture.md** (v2) — rich logging

## Total estimate

**v1 (PWA + offline + responsive):**

| Module        | Days             |
| ------------- | ---------------- |
| 01-pwa-setup  | 3                |
| 02-offline    | 5                |
| 03-responsive | 4                |
| **v1 total**  | **~12 eng-days** |

**v2 (push + media):**

| Module           | Days            |
| ---------------- | --------------- |
| 04-push          | 4               |
| 05-media-capture | 5               |
| **v2 total**     | **~9 eng-days** |

## Definition of done (per doc)

A mobile spec is "done" when:

1. User flows documented with mobile wireframes/descriptions.
2. Technical implementation specified (APIs, libraries, config).
3. Offline behavior explicitly covered.
4. Performance budget defined (load time, interaction latency).
5. Testing plan includes real device testing.
6. Estimate in engineering-days.
