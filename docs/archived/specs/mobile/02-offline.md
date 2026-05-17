# 02 · Offline Support

> Offline queue, background sync, conflict resolution, and data persistence.

## Purpose

Builders log work from anywhere — coffee shops, subways, job sites. Connectivity is unreliable. Buffalo must capture work entries offline and sync when connection returns, without losing data or creating duplicates.

## Dependencies

- `01-pwa-setup.md` — service worker infrastructure
- `../backend/03-evidence-ingestion.md` — work entry API
- IndexedDB for local storage

---

## 2.1 Architecture

```
┌─────────────────────────────────────────────────────────────┐
│                       User Action                            │
│                  (log work, edit draft)                     │
└─────────────────────────────┬───────────────────────────────┘
                              │
                              ▼
┌─────────────────────────────────────────────────────────────┐
│                    Offline Store                             │
│              (IndexedDB via Dexie.js)                        │
│                                                              │
│  ┌─────────────┐  ┌─────────────┐  ┌─────────────────────┐  │
│  │ pendingOps  │  │ localDrafts │  │ cachedData          │  │
│  │ (queue)     │  │ (user work) │  │ (server responses)  │  │
│  └─────────────┘  └─────────────┘  └─────────────────────┘  │
└─────────────────────────────┬───────────────────────────────┘
                              │
                              ▼
┌─────────────────────────────────────────────────────────────┐
│                    Sync Manager                              │
│                                                              │
│  Online? ──┬── Yes ──► Process queue ──► API call           │
│            │                              ▲                  │
│            └── No ───► Wait for online ───┘                 │
│                        (Background Sync API)                 │
└─────────────────────────────────────────────────────────────┘
```

---

## 2.2 Local storage schema

Using Dexie.js (IndexedDB wrapper):

```ts
// apps/web/src/lib/offlineDb.ts
import Dexie, { Table } from "dexie";

interface PendingOperation {
  id: string; // UUID
  type: "create" | "update" | "delete";
  resource: "workEntry" | "milestone" | "metric";
  payload: unknown;
  createdAt: Date;
  retryCount: number;
  lastError?: string;
  status: "pending" | "syncing" | "failed";
}

interface LocalDraft {
  id: string; // UUID (local)
  serverId?: string; // Server ID after sync
  type: "workEntry" | "milestone";
  data: unknown;
  createdAt: Date;
  updatedAt: Date;
  syncedAt?: Date;
  dirty: boolean; // Has unsaved changes
}

interface CachedData {
  key: string; // e.g., 'builder:me:projects'
  data: unknown;
  fetchedAt: Date;
  expiresAt: Date;
}

class OfflineDatabase extends Dexie {
  pendingOps!: Table<PendingOperation>;
  localDrafts!: Table<LocalDraft>;
  cachedData!: Table<CachedData>;

  constructor() {
    super("buffalo-offline");

    this.version(1).stores({
      pendingOps: "id, type, resource, status, createdAt",
      localDrafts: "id, serverId, type, dirty, updatedAt",
      cachedData: "key, expiresAt",
    });
  }
}

export const offlineDb = new OfflineDatabase();
```

---

## 2.3 Pending operations queue

### Enqueue operation

```ts
// apps/web/src/lib/offlineQueue.ts
import { v4 as uuid } from "uuid";
import { offlineDb } from "./offlineDb";

export async function enqueueOperation(
  type: "create" | "update" | "delete",
  resource: string,
  payload: unknown,
): Promise<string> {
  const id = uuid();

  await offlineDb.pendingOps.add({
    id,
    type,
    resource,
    payload,
    createdAt: new Date(),
    retryCount: 0,
    status: "pending",
  });

  // Trigger sync attempt
  requestSync();

  return id;
}
```

### Process queue

```ts
export async function processQueue(): Promise<void> {
  if (!navigator.onLine) return;

  const pending = await offlineDb.pendingOps
    .where("status")
    .equals("pending")
    .sortBy("createdAt");

  for (const op of pending) {
    try {
      await offlineDb.pendingOps.update(op.id, { status: "syncing" });

      await syncOperation(op);

      await offlineDb.pendingOps.delete(op.id);
    } catch (error) {
      const retryCount = op.retryCount + 1;

      if (retryCount >= MAX_RETRIES) {
        await offlineDb.pendingOps.update(op.id, {
          status: "failed",
          retryCount,
          lastError: error.message,
        });
      } else {
        await offlineDb.pendingOps.update(op.id, {
          status: "pending",
          retryCount,
          lastError: error.message,
        });
      }
    }
  }
}

async function syncOperation(op: PendingOperation): Promise<void> {
  const endpoints = {
    workEntry: {
      create: "/api/builder/me/workEntries",
      update: (id: string) => `/api/builder/me/workEntries/${id}`,
      delete: (id: string) => `/api/builder/me/workEntries/${id}`,
    },
    // ... other resources
  };

  const endpoint = endpoints[op.resource];

  switch (op.type) {
    case "create":
      await fetch(endpoint.create, {
        method: "POST",
        body: JSON.stringify(op.payload),
      });
      break;
    case "update":
      await fetch(endpoint.update(op.payload.id), {
        method: "PATCH",
        body: JSON.stringify(op.payload),
      });
      break;
    case "delete":
      await fetch(endpoint.delete(op.payload.id), {
        method: "DELETE",
      });
      break;
  }
}
```

---

## 2.4 Background sync

### Register sync

```ts
// apps/web/src/lib/backgroundSync.ts
export async function requestSync(): Promise<void> {
  if (
    "serviceWorker" in navigator &&
    "sync" in ServiceWorkerRegistration.prototype
  ) {
    const registration = await navigator.serviceWorker.ready;
    await registration.sync.register("buffalo-sync");
  } else {
    // Fallback: try sync immediately
    await processQueue();
  }
}
```

### Service worker handler

```ts
// apps/web/public/sw.js (or via next-pwa)
self.addEventListener("sync", (event) => {
  if (event.tag === "buffalo-sync") {
    event.waitUntil(processQueue());
  }
});
```

### Online/offline listeners

```ts
// apps/web/src/hooks/useOnlineStatus.ts
export function useOnlineStatus() {
  const [isOnline, setIsOnline] = useState(navigator.onLine);

  useEffect(() => {
    const handleOnline = () => {
      setIsOnline(true);
      processQueue(); // Sync when back online
    };

    const handleOffline = () => setIsOnline(false);

    window.addEventListener("online", handleOnline);
    window.addEventListener("offline", handleOffline);

    return () => {
      window.removeEventListener("online", handleOnline);
      window.removeEventListener("offline", handleOffline);
    };
  }, []);

  return isOnline;
}
```

---

## 2.5 Conflict resolution

### Optimistic updates

Local changes apply immediately to UI. On sync:

1. **No conflict:** Server accepts, done.
2. **Conflict (409):** Server has newer version.

### Conflict strategy

For work entries (log data): **Last Write Wins** with merge.

```ts
interface ConflictResolution {
  localVersion: WorkEntry;
  serverVersion: WorkEntry;
  resolvedVersion: WorkEntry;
  strategy: "local-wins" | "server-wins" | "merged";
}

function resolveWorkEntryConflict(
  local: WorkEntry,
  server: WorkEntry,
): WorkEntry {
  // If local has more content, prefer local
  if (local.description.length > server.description.length) {
    return {
      ...server,
      description: local.description,
      photos: [...new Set([...local.photos, ...server.photos])],
    };
  }

  // Otherwise prefer server but keep local photos
  return {
    ...server,
    photos: [...new Set([...local.photos, ...server.photos])],
  };
}
```

### User notification

On conflict, show toast:

```tsx
toast.info("Your update was merged with a newer version.");
```

For critical conflicts (rare), show modal with diff.

---

## 2.6 Draft persistence

### Auto-save drafts

Every 5 seconds while editing:

```ts
// apps/web/src/hooks/useDraftPersistence.ts
export function useDraftPersistence<T>(
  key: string,
  initialValue: T,
  saveDelay = 5000,
) {
  const [value, setValue] = useState<T>(initialValue);
  const [isSaving, setIsSaving] = useState(false);

  // Load from IndexedDB on mount
  useEffect(() => {
    offlineDb.localDrafts.get(key).then((draft) => {
      if (draft) setValue(draft.data as T);
    });
  }, [key]);

  // Debounced save
  useEffect(() => {
    const timeout = setTimeout(async () => {
      setIsSaving(true);
      await offlineDb.localDrafts.put({
        id: key,
        type: "workEntry",
        data: value,
        updatedAt: new Date(),
        dirty: true,
      });
      setIsSaving(false);
    }, saveDelay);

    return () => clearTimeout(timeout);
  }, [value, key, saveDelay]);

  return { value, setValue, isSaving };
}
```

### Clear draft on submit

```ts
async function submitWorkEntry(data: WorkEntryInput) {
  // Submit to queue/server
  await createWorkEntry(data);

  // Clear local draft
  await offlineDb.localDrafts.delete(draftKey);
}
```

---

## 2.7 Cached data

### Read-through cache

```ts
// apps/web/src/lib/cachedFetch.ts
export async function cachedFetch<T>(
  key: string,
  fetcher: () => Promise<T>,
  ttl = 5 * 60 * 1000, // 5 minutes
): Promise<T> {
  // Check cache first
  const cached = await offlineDb.cachedData.get(key);

  if (cached && cached.expiresAt > new Date()) {
    // Return cached, refresh in background
    fetcher().then((data) => updateCache(key, data, ttl));
    return cached.data as T;
  }

  // Offline: return stale cache if available
  if (!navigator.onLine && cached) {
    return cached.data as T;
  }

  // Fetch fresh
  const data = await fetcher();
  await updateCache(key, data, ttl);
  return data;
}

async function updateCache(key: string, data: unknown, ttl: number) {
  await offlineDb.cachedData.put({
    key,
    data,
    fetchedAt: new Date(),
    expiresAt: new Date(Date.now() + ttl),
  });
}
```

### What to cache

| Data            | TTL      | Strategy               |
| --------------- | -------- | ---------------------- |
| Builder profile | 15 min   | Stale-while-revalidate |
| Projects list   | 5 min    | Stale-while-revalidate |
| Cohort info     | 30 min   | Stale-while-revalidate |
| Static content  | 24 hours | Cache-first            |

---

## 2.8 Storage limits

### IndexedDB quotas

- Typical: 50% of free disk space
- Minimum: ~50 MB
- Safari quirk: 1 GB limit, 7-day eviction if unused

### Quota management

```ts
async function checkStorageQuota() {
  if ("storage" in navigator && "estimate" in navigator.storage) {
    const { usage, quota } = await navigator.storage.estimate();
    const usedMB = (usage || 0) / 1024 / 1024;
    const quotaMB = (quota || 0) / 1024 / 1024;

    if (usedMB > quotaMB * 0.8) {
      // Approaching limit, prune old cached data
      await pruneOldCache();
    }
  }
}

async function pruneOldCache() {
  const oneWeekAgo = new Date(Date.now() - 7 * 24 * 60 * 60 * 1000);
  await offlineDb.cachedData.where("fetchedAt").below(oneWeekAgo).delete();
}
```

### Persistent storage

Request persistence to prevent eviction:

```ts
if ("storage" in navigator && "persist" in navigator.storage) {
  const isPersisted = await navigator.storage.persist();
  if (!isPersisted) {
    // May be evicted; warn user about sync importance
  }
}
```

---

## 2.9 UI indicators

### Sync status

```tsx
function SyncIndicator() {
  const { pendingCount, isSyncing, lastSyncAt, failedCount } = useSyncStatus();

  if (failedCount > 0) {
    return (
      <button onClick={retryFailedOps} className="text-red-500">
        <AlertIcon /> {failedCount} failed to sync
      </button>
    );
  }

  if (isSyncing) {
    return (
      <span className="text-blue-500">
        <SyncIcon className="animate-spin" /> Syncing...
      </span>
    );
  }

  if (pendingCount > 0) {
    return (
      <span className="text-yellow-500">
        <CloudIcon /> {pendingCount} pending
      </span>
    );
  }

  return (
    <span className="text-green-500">
      <CheckIcon /> Synced
    </span>
  );
}
```

### Offline banner

```tsx
function OfflineBanner() {
  const isOnline = useOnlineStatus();

  if (isOnline) return null;

  return (
    <div className="bg-yellow-100 text-yellow-800 px-4 py-2 text-center text-sm">
      You're offline. Changes will sync when you reconnect.
    </div>
  );
}
```

---

## 2.10 Error cases

| Scenario               | Detection          | Response                       |
| ---------------------- | ------------------ | ------------------------------ |
| Sync fails 3x          | retryCount >= 3    | Mark failed, show retry button |
| Conflict detected      | 409 response       | Apply resolution strategy      |
| Storage quota exceeded | QuotaExceededError | Prune cache, warn user         |
| Auth expired offline   | 401 on sync        | Queue auth refresh, retry      |

---

## 2.11 Testing

### Unit

- Enqueue/dequeue operations work.
- Conflict resolution produces expected merge.
- Cache TTL expires correctly.

### Integration

- Create work entry offline → comes online → syncs to server.
- Edit draft → close app → reopen → draft restored.
- Queue multiple operations → sync in order.

### Manual checklist

- [ ] Enable airplane mode, log work entry
- [ ] Disable airplane mode, entry syncs
- [ ] Sync indicator shows correct state
- [ ] Failed sync shows retry button
- [ ] Draft persists across page refresh
- [ ] Cache works for previously loaded pages

---

## 2.12 Estimate

| Area                           | Days |
| ------------------------------ | ---- |
| IndexedDB schema + Dexie setup | 0.5  |
| Pending operations queue       | 1    |
| Background sync integration    | 1    |
| Conflict resolution            | 1    |
| Draft persistence              | 0.5  |
| Cached data layer              | 0.5  |
| UI indicators                  | 0.5  |

**Total: ~5 engineering-days**
