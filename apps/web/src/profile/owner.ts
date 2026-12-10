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

interface OwnerState {
  readonly owner: Owner;
  readonly settled: boolean;
}
const UNSETTLED: OwnerState = { owner: null, settled: false };

function createOwnerStore(subscribeToAuth: SubscribeToOwnerAuth) {
  // `settled`: auth has answered and, for a signed-in reader, their builder was read.
  let state: OwnerState = UNSETTLED;
  let generation = 0;
  let detach: (() => void) | undefined;
  const listeners = new Set<() => void>();
  const publish = (value: Owner, settled: boolean) => {
    state = { owner: value, settled };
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
        publish(null, !user);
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
              publish(parsed?.success ? parsed.data.builder : null, true);
            }
          } catch {
            if (
              generation === attachedGeneration &&
              request === currentRequest
            ) {
              publish(null, true);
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
            publish(null, true);
          }
        });
    }
    return () => {
      listeners.delete(listener);
      if (!listeners.size) {
        generation++;
        detach?.();
        detach = undefined;
        state = UNSETTLED;
      }
    };
  };
  return { subscribe, snapshot: () => state };
}

const stores = new WeakMap<
  SubscribeToOwnerAuth,
  ReturnType<typeof createOwnerStore>
>();
const serverSnapshot = () => UNSETTLED;

/**
 * Whether the reader owns `handle`: "checking" until auth answers (and, when
 * someone is signed in, their builder is read), then "owner" or "visitor".
 * Only the viewer's own authenticated record can establish ownership.
 */
export function useProfileOwnership(
  handle: string,
  subscribeToAuth: SubscribeToOwnerAuth = subscribeToFirebaseAuth,
): "checking" | "owner" | "visitor" {
  const { owner, settled } = useOwnerState(subscribeToAuth);
  if (handle !== "" && owner?.handle === handle) {
    return "owner";
  }
  return settled ? "visitor" : "checking";
}

function useOwnerState(subscribeToAuth: SubscribeToOwnerAuth): OwnerState {
  let store = stores.get(subscribeToAuth);
  if (!store) {
    store = createOwnerStore(subscribeToAuth);
    stores.set(subscribeToAuth, store);
  }
  return useSyncExternalStore(store.subscribe, store.snapshot, serverSnapshot);
}

/**
 * The signed-in reader's own handle: undefined until auth answers, null when
 * nobody is signed in or they have no Builder yet.
 */
export function useReaderHandle(
  subscribeToAuth: SubscribeToOwnerAuth = subscribeToFirebaseAuth,
): string | null | undefined {
  const { owner, settled } = useOwnerState(subscribeToAuth);
  if (owner?.handle) {
    return owner.handle;
  }
  return settled ? null : undefined;
}
