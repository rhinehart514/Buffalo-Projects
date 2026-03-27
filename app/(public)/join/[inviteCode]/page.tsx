"use client";

import Link from "next/link";
import { useParams, useRouter } from "next/navigation";
import { useState } from "react";
import { toast } from "sonner";

import { getIdToken } from "@/lib/getIdToken";
import { useAuthStore } from "@/stores/authStore";

export default function JoinClassPage() {
  const params = useParams<{ inviteCode: string }>();
  const router = useRouter();
  const { user, loading: authLoading } = useAuthStore();
  const [joining, setJoining] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const inviteCode = params.inviteCode;

  // If user is logged in, we can try joining directly
  const handleJoin = async () => {
    setJoining(true);
    setError(null);

    try {
      const idToken = await getIdToken();
      if (!idToken) {
        // Not logged in — redirect to signup with join code
        router.push(`/signup?joinCode=${inviteCode}`);
        return;
      }

      const res = await fetch("/api/classes/join", {
        method: "POST",
        headers: {
          Authorization: `Bearer ${idToken}`,
          "Content-Type": "application/json",
        },
        body: JSON.stringify({ inviteCode }),
      });

      if (!res.ok) {
        const data = (await res.json().catch(() => ({}))) as {
          error?: string;
        };
        setError(data.error ?? "Failed to join class");
        return;
      }

      const data = (await res.json()) as {
        class: { name: string };
      };

      toast.success(`Joined ${data.class.name}!`);
      router.push("/dashboard");
    } catch (err) {
      console.error("Failed to res:", err);
      setError("Something went wrong. Please try again.");
    } finally {
      setJoining(false);
    }
  };

  return (
    <div className="flex min-h-[100dvh] items-center justify-center bg-background px-4">
      <div className="w-full max-w-md rounded-card border border-border bg-surface p-8 md:p-10 text-center space-y-6">
        <div className="space-y-2">
          <h1 className="font-display text-2xl font-semibold tracking-tight text-foreground">
            Join a Class
          </h1>
          <p className="text-sm text-muted-foreground">
            You&apos;ve been invited to join a class on Buffalo Projects.
          </p>
        </div>

        {error && (
          <div className="rounded-lg border border-destructive/30 bg-destructive/10 px-4 py-3">
            <p className="text-xs text-destructive">{error}</p>
          </div>
        )}

        {!authLoading && user ? (
          <button
            type="button"
            onClick={() => void handleJoin()}
            disabled={joining}
            className="w-full min-h-[44px] rounded-button bg-primary px-6 text-base font-medium text-primary-foreground hover:bg-primary-hover transition-colors disabled:opacity-50"
          >
            {joining ? "Joining..." : "Join Class"}
          </button>
        ) : (
          <div className="space-y-3">
            <Link
              href={`/signup?joinCode=${inviteCode}`}
              className="block w-full min-h-[44px] rounded-button bg-primary px-6 text-base font-medium text-primary-foreground hover:bg-primary-hover transition-colors flex items-center justify-center"
            >
              Sign up to join
            </Link>
            <p className="text-xs text-muted-foreground">
              Already have an account?{" "}
              <Link
                href={`/signin?redirect=/join/${inviteCode}`}
                className="text-primary hover:text-primary/80 transition-colors"
              >
                Sign in
              </Link>
            </p>
          </div>
        )}

        <p className="text-[10px] text-foreground/30">
          Invite code: {inviteCode}
        </p>
      </div>
    </div>
  );
}
