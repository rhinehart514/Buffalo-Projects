"use client";

import { useSyncExternalStore } from "react";
import { z } from "zod";

interface OwnerAuthUser {
  getIdToken(): Promise<string>;
}

export type SubscribeToOwnerAuth = (
  onUser: (user: OwnerAuthUser | null) => void,
) => Promise<() => void>;

export const subscribeToFirebaseAuth: SubscribeToOwnerAuth = async (onUser) => {
  const [{ onAuthStateChanged }, { requireFirebaseAuth }] = await Promise.all([
    import("firebase/auth"),
    import("@/services/firebaseAuthClient"),
  ]);
  return onAuthStateChanged(requireFirebaseAuth(), onUser);
};

const ownerResponse = z.object({
  builder: z
    .object({ handle: z.string().optional(), privacy: z.string().optional() })
    .nullish(),
});
type Owner = z.infer<typeof ownerResponse>["builder"];

function createOwnerStore(subscribeToAuth: SubscribeToOwnerAuth) {
  let owner: Owner = null;
  let generation = 0;
  let detach: (() => void) | undefined;
  const listeners = new Set<() => void>();
  const publish = (value: Owner) => {
    owner = value;
    listeners.forEach((listener) => listener());
  };
  const subscribe = (listener: () => void) => {
    listeners.add(listener);
    if (listeners.size === 1) {
      const attachedGeneration = ++generation;
      let request = 0;
      void subscribeToAuth((user) => {
        if (generation !== attachedGeneration) {
          return;
        }
        const currentRequest = ++request;
        publish(null);
        if (!user) {
          return;
        }
        void (async () => {
          try {
            const token = await user.getIdToken();
            const response = await fetch("/api/builder", {
              headers: { Authorization: `Bearer ${token}` },
            });
            const parsed = response.ok
              ? ownerResponse.safeParse(await response.json())
              : null;
            if (
              generation === attachedGeneration &&
              request === currentRequest
            ) {
              publish(parsed?.success ? parsed.data.builder : null);
            }
          } catch {
            if (
              generation === attachedGeneration &&
              request === currentRequest
            ) {
              publish(null);
            }
          }
        })();
      })
        .then((unsubscribe) => {
          if (generation === attachedGeneration) {
            detach = unsubscribe;
          } else {
            unsubscribe();
          }
        })
        .catch(() => {
          if (generation === attachedGeneration) {
            publish(null);
          }
        });
    }
    return () => {
      listeners.delete(listener);
      if (!listeners.size) {
        generation++;
        detach?.();
        detach = undefined;
        owner = null;
      }
    };
  };
  return { subscribe, snapshot: () => owner };
}

const stores = new WeakMap<
  SubscribeToOwnerAuth,
  ReturnType<typeof createOwnerStore>
>();
const serverSnapshot = () => null;

/** Only the viewer's own authenticated record can establish ownership. */
export function useProfileOwner(
  handle: string,
  subscribeToAuth: SubscribeToOwnerAuth = subscribeToFirebaseAuth,
) {
  let store = stores.get(subscribeToAuth);
  if (!store) {
    store = createOwnerStore(subscribeToAuth);
    stores.set(subscribeToAuth, store);
  }
  const owner = useSyncExternalStore(
    store.subscribe,
    store.snapshot,
    serverSnapshot,
  );
  return owner?.handle === handle ? owner : null;
}
