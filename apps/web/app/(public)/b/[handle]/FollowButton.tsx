"use client";

/**
 * FollowButton — visible on /b/[handle] for signed-in non-owners.
 *
 * Three states:
 *  - unauth: small "Sign in to follow" link (low emphasis).
 *  - auth + not following: outline "Follow" button.
 *  - auth + following: solid "Following" pill, click to unfollow.
 *
 * Owner of the profile sees nothing — this is a mentor/recruiter affordance.
 */

import Link from "next/link";
import { useCallback, useEffect, useState } from "react";
import { toast } from "sonner";

import { Button } from "@/components/ui-next";
import { useAuthStore } from "@/stores/authStore";

interface FollowButtonProps {
  handle: string;
  ownerUid: string;
  initialCount?: number;
}

async function getIdToken(): Promise<string | null> {
  const { getAuth } = await import("firebase/auth");
  const currentUser = getAuth().currentUser;
  if (!currentUser) {
    return null;
  }
  return currentUser.getIdToken();
}

export function FollowButton({
  handle,
  ownerUid,
  initialCount = 0,
}: FollowButtonProps) {
  const { user, initialized, loading } = useAuthStore();
  const [following, setFollowing] = useState<boolean | null>(null);
  const [count, setCount] = useState<number>(initialCount);
  const [busy, setBusy] = useState(false);
  const isAuth = initialized && !loading && !!user;
  const isOwner = isAuth && user?.uid === ownerUid;

  // Load current state when signed in.
  useEffect(() => {
    if (!isAuth || isOwner) {
      return;
    }
    let cancelled = false;
    void (async () => {
      try {
        const token = await getIdToken();
        if (!token) {
          return;
        }
        const res = await fetch(`/api/builders/${handle}/follow`, {
          headers: { Authorization: `Bearer ${token}` },
        });
        if (!res.ok) {
          return;
        }
        const data = (await res.json()) as {
          isFollowing: boolean;
          count: number;
        };
        if (!cancelled) {
          setFollowing(data.isFollowing);
          setCount(data.count);
        }
      } catch {
        // best-effort; leave UI in default
      }
    })();
    return () => {
      cancelled = true;
    };
  }, [handle, isAuth, isOwner]);

  const handleToggle = useCallback(async () => {
    if (busy || following === null) {
      return;
    }
    const next = !following;
    setBusy(true);
    setFollowing(next);
    setCount((c) => Math.max(0, c + (next ? 1 : -1)));
    try {
      const token = await getIdToken();
      if (!token) {
        toast.error("Sign in to follow");
        setFollowing(!next);
        return;
      }
      const res = await fetch(`/api/builders/${handle}/follow`, {
        method: next ? "POST" : "DELETE",
        headers: { Authorization: `Bearer ${token}` },
      });
      if (!res.ok) {
        const body = (await res.json().catch(() => ({}))) as { error?: string };
        toast.error(body.error || "Couldn't update follow");
        setFollowing(!next);
        return;
      }
      const data = (await res.json()) as { count: number };
      setCount(data.count);
      if (next) {
        toast.success("Following. You'll be emailed when they ship next.");
      }
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Network error");
      setFollowing(!next);
    } finally {
      setBusy(false);
    }
  }, [busy, following, handle]);

  if (isOwner) {
    return count > 0 ? (
      <p className="font-mono text-[11px] text-foreground-tertiary">
        {count} {count === 1 ? "person follows" : "people follow"} your profile
      </p>
    ) : null;
  }

  if (!initialized || loading) {
    return null;
  }

  if (!isAuth) {
    return (
      <div className="flex flex-wrap items-center gap-3 text-[12.5px] text-foreground-secondary">
        <Link
          href={`/signin?next=/b/${handle}`}
          className="font-medium text-foreground underline underline-offset-4 hover:text-foreground/80"
        >
          Sign in to follow
        </Link>
        {count > 0 ? (
          <span className="font-mono text-[11px] text-foreground-tertiary">
            · {count} {count === 1 ? "follower" : "followers"}
          </span>
        ) : null}
      </div>
    );
  }

  return (
    <div className="flex flex-wrap items-center gap-3">
      <Button
        size="sm"
        variant={following ? "secondary" : "primary"}
        onClick={() => void handleToggle()}
        disabled={busy || following === null}
      >
        {following === null ? "…" : following ? "Following" : "Follow"}
      </Button>
      {count > 0 ? (
        <span className="font-mono text-[11px] text-foreground-tertiary">
          {count} {count === 1 ? "follower" : "followers"}
        </span>
      ) : null}
    </div>
  );
}
