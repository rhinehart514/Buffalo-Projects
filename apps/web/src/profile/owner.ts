"use client";

import { useSyncExternalStore } from "react";
import { z } from "zod";

import { watchSignedIn } from "@/services/http/clientAuth";

interface OwnerAuthUser {
  getIdToken(): Promise<string>;
}

export type SubscribeToOwnerAuth = (
  onUser: (user: OwnerAuthUser | null) => void,
) => () => void;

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

async function readOwnBuilder(user: OwnerAuthUser): Promise<Owner> {
  const response = await fetch("/api/builder", {
    headers: { Authorization: `Bearer ${await user.getIdToken()}` },
  });
  return response.ok
    ? ownerResponse.parse(await response.json()).builder
    : null;
}

function createOwnerStore(subscribeToAuth: SubscribeToOwnerAuth) {
  // `settled`: auth has answered and, for a signed-in reader, their builder was read.
  let state: OwnerState = UNSETTLED;
  // Counts what auth has said; an answer to an older one is dropped.
  let latest = 0;
  let detach: (() => void) | undefined;
  const listeners = new Set<() => void>();
  const publish = (value: Owner, settled: boolean) => {
    state = { owner: value, settled };
    listeners.forEach((listener) => listener());
  };
  const read = async (user: OwnerAuthUser, asked: number) => {
    const owner = await readOwnBuilder(user).catch(() => null);
    if (asked === latest) {
      publish(owner, true);
    }
  };
  const subscribe = (listener: () => void) => {
    listeners.add(listener);
    if (listeners.size === 1) {
      detach = subscribeToAuth((user) => {
        const asked = ++latest;
        publish(null, !user);
        if (user) {
          void read(user, asked);
        }
      });
    }
    return () => {
      listeners.delete(listener);
      if (!listeners.size) {
        latest++;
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
  subscribeToAuth: SubscribeToOwnerAuth = watchSignedIn,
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
  subscribeToAuth: SubscribeToOwnerAuth = watchSignedIn,
): string | null | undefined {
  const { owner, settled } = useOwnerState(subscribeToAuth);
  if (owner?.handle) {
    return owner.handle;
  }
  return settled ? null : undefined;
}
