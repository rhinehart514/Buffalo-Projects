# 04 · Push Notifications (v2)

> Web Push via VAPID, subscription management, and notification strategies.

## Purpose

Re-engage builders who drift. Push notifications bring them back to log work, review coach drafts, or prepare for demo day. Done right, they're helpful nudges. Done wrong, they're spam that gets disabled.

**v2 scope.** Build after v1 proves the core logging loop works.

## Dependencies

- `01-pwa-setup.md` — service worker
- `../backend/12-notifications.md` — notification service
- VAPID keys generated

---

## 4.1 Web Push architecture

```
┌─────────────────┐     ┌─────────────────┐     ┌─────────────────┐
│  Buffalo        │     │   Push Service  │     │   Browser       │
│  Server         │────▶│   (FCM/WNS/etc) │────▶│   Service Worker│
└─────────────────┘     └─────────────────┘     └─────────────────┘
        │                                               │
        │  1. Send push via web-push library            │
        │                                               │
        └───────────────────────────────────────────────┘
                                                        │
                                                        ▼
                                                  Show notification
```

### Provider endpoints

Browser determines push service:

- Chrome/Edge: Firebase Cloud Messaging (FCM)
- Firefox: Mozilla Push Service
- Safari: Apple Push Notification service (APNs)

Server uses standardized Web Push protocol.

---

## 4.2 VAPID keys

### Generation

```bash
npx web-push generate-vapid-keys
```

Output:

```
Public Key: BEl62iUYgUivxI...
Private Key: UUxI4O8-FbRouA...
```

### Storage

- `NEXT_PUBLIC_VAPID_PUBLIC_KEY` — client-side, for subscription
- `VAPID_PRIVATE_KEY` — server-side only, for sending

---

## 4.3 Subscription flow

### Client-side subscription

```ts
// apps/web/src/lib/pushSubscription.ts
export async function subscribeToPush(): Promise<PushSubscription | null> {
  if (!("serviceWorker" in navigator) || !("PushManager" in window)) {
    return null;
  }

  const permission = await Notification.requestPermission();
  if (permission !== "granted") {
    return null;
  }

  const registration = await navigator.serviceWorker.ready;

  let subscription = await registration.pushManager.getSubscription();

  if (!subscription) {
    subscription = await registration.pushManager.subscribe({
      userVisibleOnly: true,
      applicationServerKey: urlBase64ToUint8Array(
        process.env.NEXT_PUBLIC_VAPID_PUBLIC_KEY!,
      ),
    });
  }

  // Save to server
  await saveSubscription(subscription);

  return subscription;
}

export async function unsubscribeFromPush(): Promise<void> {
  const registration = await navigator.serviceWorker.ready;
  const subscription = await registration.pushManager.getSubscription();

  if (subscription) {
    await subscription.unsubscribe();
    await removeSubscription(subscription.endpoint);
  }
}
```

### Server-side storage

```ts
// In NotificationPreference
interface PushSubscription {
  endpoint: string;
  keys: {
    p256dh: string;
    auth: string;
  };
  userAgent: string;
  subscribedAt: Date;
}

interface NotificationPreference {
  // ... existing fields
  push: {
    enabled: boolean;
    subscriptions: PushSubscription[];
  };
}
```

---

## 4.4 Sending notifications

### Server implementation

```ts
// apps/web/src/services/pushService.ts
import webPush from "web-push";

webPush.setVapidDetails(
  "mailto:support@buffalo.build",
  process.env.NEXT_PUBLIC_VAPID_PUBLIC_KEY!,
  process.env.VAPID_PRIVATE_KEY!,
);

interface PushPayload {
  title: string;
  body: string;
  icon?: string;
  badge?: string;
  tag?: string; // Replaces existing with same tag
  data?: {
    url?: string; // Where to navigate on click
    type?: string; // For analytics
  };
  actions?: Array<{
    action: string;
    title: string;
  }>;
}

export async function sendPushNotification(
  subscriptions: PushSubscription[],
  payload: PushPayload,
): Promise<void> {
  const results = await Promise.allSettled(
    subscriptions.map((sub) =>
      webPush.sendNotification(
        {
          endpoint: sub.endpoint,
          keys: sub.keys,
        },
        JSON.stringify(payload),
        {
          TTL: 60 * 60 * 24, // 24 hours
          urgency: "normal",
        },
      ),
    ),
  );

  // Handle expired subscriptions
  for (let i = 0; i < results.length; i++) {
    const result = results[i];
    if (result.status === "rejected") {
      if (result.reason.statusCode === 410) {
        // Subscription expired, remove it
        await removeSubscription(subscriptions[i].endpoint);
      }
    }
  }
}
```

### Service worker handler

```ts
// apps/web/public/sw.js
self.addEventListener("push", (event) => {
  const payload = event.data?.json() ?? {
    title: "Buffalo",
    body: "You have a new notification",
  };

  event.waitUntil(
    self.registration.showNotification(payload.title, {
      body: payload.body,
      icon: payload.icon || "/icons/icon-192.png",
      badge: payload.badge || "/icons/badge-72.png",
      tag: payload.tag,
      data: payload.data,
      actions: payload.actions,
      vibrate: [200, 100, 200],
      requireInteraction: false,
    }),
  );
});

self.addEventListener("notificationclick", (event) => {
  event.notification.close();

  const url = event.notification.data?.url || "/dashboard";

  event.waitUntil(
    clients.matchAll({ type: "window" }).then((clientList) => {
      // If app is open, focus it
      for (const client of clientList) {
        if (client.url.includes("buffalo.build") && "focus" in client) {
          client.focus();
          client.navigate(url);
          return;
        }
      }
      // Otherwise open new window
      return clients.openWindow(url);
    }),
  );
});
```

---

## 4.5 Notification types

### Drift nudge

When builder hasn't logged in 7+ days:

```ts
{
  title: "How's your project going?",
  body: "You haven't logged progress in a while. Quick update?",
  icon: "/icons/nudge.png",
  tag: "drift-nudge",
  data: { url: "/dashboard/log", type: "drift-nudge" },
  actions: [
    { action: "log", title: "Log now" },
    { action: "dismiss", title: "Later" },
  ],
}
```

### Coach draft ready

```ts
{
  title: "New draft from Coach",
  body: "Your weekly summary is ready for review",
  icon: "/icons/coach.png",
  tag: "coach-draft",
  data: { url: "/dashboard/coach", type: "coach-draft" },
}
```

### Demo day reminder

```ts
{
  title: "Demo Day Tomorrow",
  body: "Final prep time! Review your pitch deck.",
  icon: "/icons/demo-day.png",
  tag: "demo-day-reminder",
  data: { url: "/dashboard/demo", type: "demo-reminder" },
}
```

### Vouch received

```ts
{
  title: "New vouch from Sarah",
  body: "Sarah vouched for your React skills",
  icon: "/icons/vouch.png",
  tag: `vouch-${vouchId}`,
  data: { url: `/dashboard/vouches/${vouchId}`, type: "vouch-received" },
}
```

---

## 4.6 Permission flow

### When to ask

**Don't** ask on first visit. Build value first.

**Good times:**

- After builder completes onboarding
- After first milestone published
- When they enable a feature that benefits from push
- When they're about to leave a page where push would help

### UI

```tsx
function PushPermissionCard() {
  const { pushSupported, pushEnabled, subscribe } = usePushNotifications();

  if (!pushSupported || pushEnabled) return null;

  return (
    <div className="bg-blue-50 rounded-lg p-4">
      <div className="flex gap-3">
        <BellIcon className="w-6 h-6 text-blue-600" />
        <div className="flex-1">
          <h3 className="font-medium">Stay on track</h3>
          <p className="text-sm text-gray-600">
            Get gentle reminders when it's time to log progress
          </p>
        </div>
        <button onClick={subscribe} className="btn-secondary">
          Enable
        </button>
      </div>
    </div>
  );
}
```

### Permission denied handling

If user denies:

- Don't ask again for 30 days
- Show instructions to enable manually if they change mind

```tsx
function PushBlockedHelp() {
  return (
    <details className="text-sm text-gray-600">
      <summary>Notifications blocked?</summary>
      <p className="mt-2">
        To enable notifications, click the lock icon in your address bar and
        change "Notifications" to "Allow".
      </p>
    </details>
  );
}
```

---

## 4.7 Notification preferences

### User controls

```tsx
interface PushPreferences {
  driftNudges: boolean; // Default: true
  coachDrafts: boolean; // Default: true
  vouchReceived: boolean; // Default: true
  cohortUpdates: boolean; // Default: true
  demoDayReminders: boolean; // Default: true
  weeklyDigest: boolean; // Default: false (email preferred)
}
```

### Settings UI

```tsx
function PushSettings() {
  const { preferences, updatePreferences } = usePushPreferences();

  return (
    <div className="space-y-4">
      <h2 className="font-medium">Push notifications</h2>

      <Toggle
        label="Drift reminders"
        description="Nudge when you haven't logged in a while"
        checked={preferences.driftNudges}
        onChange={(v) => updatePreferences({ driftNudges: v })}
      />

      <Toggle
        label="Coach drafts"
        description="Alert when coach has content ready"
        checked={preferences.coachDrafts}
        onChange={(v) => updatePreferences({ coachDrafts: v })}
      />

      {/* ... more toggles */}
    </div>
  );
}
```

---

## 4.8 Quiet hours

Respect user's time:

```ts
function shouldSendPush(preference: NotificationPreference): boolean {
  if (!preference.push.enabled) return false;

  const { quietHours } = preference;
  if (!quietHours.enabled) return true;

  const now = new Date();
  const userTime = convertToTimezone(now, quietHours.timezone);
  const hour = userTime.getHours();

  const [startHour] = quietHours.start.split(":").map(Number);
  const [endHour] = quietHours.end.split(":").map(Number);

  if (startHour > endHour) {
    // Overnight quiet hours (e.g., 22:00-07:00)
    return hour >= endHour && hour < startHour;
  } else {
    // Daytime quiet hours (unusual but supported)
    return hour < startHour || hour >= endHour;
  }
}
```

---

## 4.9 Analytics

Track notification effectiveness:

```ts
// On send
posthog.capture("push.sent", {
  type: payload.data?.type,
  tag: payload.tag,
});

// On click (via service worker message)
posthog.capture("push.clicked", {
  type: notification.data?.type,
  action: event.action,
});

// On dismiss (if implemented)
posthog.capture("push.dismissed", {
  type: notification.data?.type,
});
```

### Metrics

- **Delivery rate:** sent vs delivered
- **Click rate:** delivered vs clicked
- **Opt-out rate:** after which notification types do users disable?
- **Re-engagement:** does drift nudge lead to actual logging?

---

## 4.10 Error cases

| Scenario                | Detection             | Response                                 |
| ----------------------- | --------------------- | ---------------------------------------- |
| Subscription expired    | 410 from push service | Remove subscription, prompt re-subscribe |
| Invalid VAPID key       | 401 from push service | Alert, fix deployment                    |
| Quota exceeded          | 429 from push service | Backoff, retry later                     |
| User revoked permission | Permission denied     | Update preference, don't retry           |

---

## 4.11 Testing

### Unit

- VAPID key format validation.
- Payload construction correct.
- Quiet hours logic.

### Integration

- Subscribe → subscription saved to DB.
- Send push → appears in browser.
- Click notification → navigates correctly.

### Manual checklist

- [ ] Chrome desktop: subscribe, receive, click
- [ ] Chrome Android: subscribe, receive, click
- [ ] Firefox: subscribe, receive, click
- [ ] Safari (macOS 13+): subscribe, receive, click
- [ ] Quiet hours respected
- [ ] Expired subscription cleaned up

---

## 4.12 Estimate

| Area                            | Days |
| ------------------------------- | ---- |
| VAPID setup + subscription flow | 1    |
| Server-side sending             | 1    |
| Service worker handlers         | 0.5  |
| Notification types + payloads   | 0.5  |
| Preferences UI                  | 0.5  |
| Analytics integration           | 0.5  |

**Total: ~4 engineering-days** (v2)
