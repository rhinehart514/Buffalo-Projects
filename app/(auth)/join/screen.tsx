"use client";

import { signInWithCustomToken } from "firebase/auth";
import { gsap } from "gsap";
import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import {
  useState,
  useEffect,
  useRef,
  useCallback,
  type FormEvent,
} from "react";
import { toast } from "sonner";

import { PasswordStrengthIndicator } from "@/components/auth/PasswordStrengthIndicator";
import { getIdToken } from "@/lib/getIdToken";
import { suggestHandle, validateHandle } from "@/lib/handle";
import { auth } from "@/services/firebase";

// ── Types ──────────────────────────────────────────────────────────────

interface TokenInfo {
  valid: boolean;
  email: string;
  name: string;
}

type SetupStep = "handle" | "details" | "done";

// ── Shared styles ──────────────────────────────────────────────────────

const inputClass =
  "w-full bg-transparent border-b border-border focus:border-ring/40 py-3 text-foreground outline-none transition-colors placeholder:text-muted-foreground focus-visible:ring-1 focus-visible:ring-ring/20";

const labelClass =
  "mb-2 block font-mono text-xs tracking-[0.3em] uppercase text-primary/70";

const labelOptionalClass =
  "mb-2 block font-mono text-xs tracking-[0.3em] uppercase text-muted-foreground";

// ── Nav ────────────────────────────────────────────────────────────────

function AuthNav() {
  return (
    <nav className="border-b border-border bg-background/90 backdrop-blur-sm">
      <div className="flex items-center justify-between px-6 md:px-12 py-5">
        <Link
          href="/"
          className="text-sm font-mono text-muted-foreground tracking-wider hover:text-foreground/70 transition-colors"
        >
          Buffalo, NY
        </Link>
        <div className="flex items-center gap-6">
          <Link
            href="/signin"
            className="text-sm text-muted-foreground hover:text-foreground transition-colors"
          >
            Sign in
          </Link>
        </div>
      </div>
    </nav>
  );
}

// ── Step 1: Claim Handle ───────────────────────────────────────────────

function ClaimHandle({
  name,
  onContinue,
}: {
  name: string;
  onContinue: (handle: string) => void;
}) {
  const ref = useRef<HTMLDivElement>(null);
  const [handle, setHandle] = useState(() => suggestHandle(name));
  const [error, setError] = useState<string | null>(null);
  const [checking, setChecking] = useState(false);
  const [available, setAvailable] = useState<boolean | null>(null);
  const debounceRef = useRef<ReturnType<typeof setTimeout> | undefined>(
    undefined,
  );

  useEffect(() => {
    if (!ref.current) {
      return;
    }
    gsap.fromTo(
      ref.current.querySelectorAll(".setup-row"),
      { opacity: 0, y: 20 },
      { opacity: 1, y: 0, stagger: 0.08, duration: 0.5, ease: "power3.out" },
    );
  }, []);

  const checkAvailability = useCallback(async (h: string) => {
    const validationError = validateHandle(h);
    if (validationError) {
      setError(validationError);
      setAvailable(null);
      setChecking(false);
      return;
    }

    setChecking(true);
    setError(null);
    try {
      const res = await fetch(
        `/api/builder/handle-check?handle=${encodeURIComponent(h)}`,
      );
      const data = (await res.json()) as {
        available: boolean;
        error?: string;
      };
      if (data.available) {
        setAvailable(true);
        setError(null);
      } else {
        setAvailable(false);
        setError(data.error ?? "This handle is taken");
      }
    } catch (err) {
      console.error("Failed to operation:", err);
      setError("Could not check availability");
      setAvailable(null);
    } finally {
      setChecking(false);
    }
  }, []);

  // Check suggested handle on mount
  useEffect(() => {
    if (handle.length >= 3) {
      void checkAvailability(handle);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const handleChange = (value: string) => {
    const sanitized = value
      .toLowerCase()
      .replace(/[^a-z0-9-]/g, "")
      .replace(/-{2,}/g, "-")
      .slice(0, 30);
    setHandle(sanitized);
    setAvailable(null);
    setError(null);

    if (debounceRef.current) {
      clearTimeout(debounceRef.current);
    }
    if (sanitized.length >= 3) {
      debounceRef.current = setTimeout(() => {
        void checkAvailability(sanitized);
      }, 400);
    }
  };

  const handleSubmit = () => {
    if (available && !error) {
      onContinue(handle);
    }
  };

  return (
    <div className="min-h-screen px-6 md:px-12 lg:px-20 pb-32 pt-32">
      <div ref={ref} className="max-w-2xl">
        <p className="setup-row font-mono text-xs tracking-[0.3em] uppercase text-primary/70">
          Step 1 of 2
        </p>
        <h1 className="setup-row mt-4 text-4xl md:text-5xl font-bold tracking-tight text-foreground">
          Claim your project page URL.
        </h1>
        <p className="setup-row mt-4 text-base text-muted-foreground">
          This is permanent and public — choose something you&rsquo;d put on a
          business card.
        </p>

        <div className="setup-row mt-12 space-y-3">
          <label className={labelClass}>Your handle</label>
          <div className="flex items-baseline gap-0">
            <span className="text-muted-foreground text-base font-mono shrink-0">
              buffaloprojects.com/b/
            </span>
            <input
              type="text"
              value={handle}
              onChange={(e) => handleChange(e.target.value)}
              placeholder="yourhandle"
              className={`${inputClass} font-mono`}
              autoFocus
              maxLength={30}
              aria-invalid={!!error || undefined}
              aria-describedby="handle-feedback"
            />
          </div>
          <div id="handle-feedback" className="h-6 flex items-center">
            {checking && (
              <p className="text-xs text-muted-foreground">Checking...</p>
            )}
            {!checking && error && (
              <p className="text-xs text-destructive/70">{error}</p>
            )}
            {!checking && available && !error && (
              <p className="text-xs text-success/70">
                buffaloprojects.com/b/{handle} is yours
              </p>
            )}
          </div>
        </div>

        <div className="setup-row mt-12">
          <button
            onClick={handleSubmit}
            disabled={!available || !!error || checking}
            className="bg-primary text-foreground px-8 py-3 rounded-full text-sm font-medium hover:bg-primary-hover transition-all disabled:opacity-40 disabled:cursor-not-allowed"
          >
            Continue
          </button>
        </div>
      </div>
    </div>
  );
}

// ── Step 2: Profile Details ────────────────────────────────────────────

function ProfileDetails({
  applicationData,
  onFinish,
}: {
  applicationData: { whatToBuild?: string } | null;
  onFinish: (data: {
    oneLiner: string;
    projectUrl: string;
    avatarUrl: string;
  }) => void;
}) {
  const ref = useRef<HTMLDivElement>(null);
  const [oneLiner, setOneLiner] = useState(applicationData?.whatToBuild ?? "");
  const [projectUrl, setProjectUrl] = useState("");
  const [avatarUrl, setAvatarUrl] = useState("");

  useEffect(() => {
    if (!ref.current) {
      return;
    }
    gsap.fromTo(
      ref.current.querySelectorAll(".setup-row"),
      { opacity: 0, y: 20 },
      { opacity: 1, y: 0, stagger: 0.08, duration: 0.5, ease: "power3.out" },
    );
  }, []);

  const handleSubmit = () => {
    onFinish({
      oneLiner: oneLiner.trim(),
      projectUrl: projectUrl.trim(),
      avatarUrl: avatarUrl.trim(),
    });
  };

  return (
    <div className="min-h-screen px-6 md:px-12 lg:px-20 pb-32 pt-32">
      <div ref={ref} className="max-w-2xl">
        <p className="setup-row font-mono text-xs tracking-[0.3em] uppercase text-primary/70">
          Step 2 of 2
        </p>
        <h1 className="setup-row mt-4 text-4xl md:text-5xl font-bold tracking-tight text-foreground">
          Tell us about you.
        </h1>

        <div className="setup-row mt-12 space-y-8">
          <div>
            <label className={labelClass}>
              One-liner{" "}
              <span className="normal-case tracking-normal text-muted-foreground">
                — what are you building?
              </span>
            </label>
            <input
              type="text"
              value={oneLiner}
              onChange={(e) => setOneLiner(e.target.value.slice(0, 100))}
              placeholder={`"Building a patient scheduling tool" or "Redesigning our team's workflow"`}
              className={inputClass}
              maxLength={100}
              autoFocus
            />
            <p className="mt-1.5 text-xs text-foreground/25">
              {oneLiner.length}/100
            </p>
          </div>

          <div>
            <label className={labelOptionalClass}>
              Project URL{" "}
              <span className="normal-case tracking-normal text-foreground/25">
                — if you have something live
              </span>
            </label>
            <input
              type="url"
              value={projectUrl}
              onChange={(e) => setProjectUrl(e.target.value)}
              placeholder="https://myproject.com"
              className={inputClass}
            />
          </div>

          <div>
            <label className={labelOptionalClass}>
              Photo URL{" "}
              <span className="normal-case tracking-normal text-foreground/25">
                — or skip and add one later
              </span>
            </label>
            <input
              type="url"
              value={avatarUrl}
              onChange={(e) => setAvatarUrl(e.target.value)}
              placeholder="https://example.com/photo.jpg"
              className={inputClass}
            />
          </div>
        </div>

        <div className="setup-row mt-12">
          <button
            onClick={handleSubmit}
            className="bg-primary text-foreground px-8 py-3 rounded-full text-sm font-medium hover:bg-primary-hover transition-all"
          >
            Finish setup
          </button>
        </div>
      </div>
    </div>
  );
}

// ── Step 3: Done (with optional cohort join) ─────────────────────────

interface ActiveCohort {
  id: string;
  name: string;
  status: "upcoming" | "active";
}

function SetupDone({ handle, track }: { handle: string; track?: string }) {
  const ref = useRef<HTMLDivElement>(null);
  const router = useRouter();
  const [cohort, setCohort] = useState<ActiveCohort | null>(null);
  const [joining, setJoining] = useState(false);

  useEffect(() => {
    if (!ref.current) {
      return;
    }
    gsap.fromTo(
      ref.current.querySelectorAll(".setup-row"),
      { opacity: 0, y: 20 },
      { opacity: 1, y: 0, stagger: 0.1, duration: 0.6, ease: "power3.out" },
    );
  }, []);

  // Check for joinable cohort
  useEffect(() => {
    const controller = new AbortController();
    const timeout = setTimeout(() => controller.abort(), 10000);

    fetch("/api/cohorts/active", { signal: controller.signal })
      .then(async (res) => {
        if (res.ok) {
          const data = (await res.json()) as { cohort: ActiveCohort | null };
          setCohort(data.cohort ?? null);
        }
      })
      .catch(() => {
        // Non-critical
      })
      .finally(() => clearTimeout(timeout));

    return () => {
      controller.abort();
      clearTimeout(timeout);
    };
  }, []);

  const handleJoinCohort = async () => {
    if (!cohort) {
      return;
    }
    setJoining(true);

    try {
      const idToken = await getIdToken();
      if (!idToken) {
        toast.error("Authentication error. Please refresh.");
        setJoining(false);
        return;
      }

      const res = await fetch(`/api/cohorts/${cohort.id}/join`, {
        method: "POST",
        headers: {
          Authorization: `Bearer ${idToken}`,
          "Content-Type": "application/json",
        },
        body: JSON.stringify({ track: track || "builder" }),
      });

      if (!res.ok) {
        const err = (await res.json().catch(() => ({}))) as { error?: string };
        toast.error(err.error || "Could not join. Try from your dashboard.");
        setJoining(false);
        return;
      }

      const data = (await res.json()) as { podName: string };
      toast.success(`You're in ${data.podName}!`);
      router.replace("/dashboard/pod");
    } catch {
      toast.error("Something went wrong. You can join from your dashboard.");
      setJoining(false);
    }
  };

  return (
    <div className="flex min-h-screen items-center px-6 md:px-12 lg:px-20">
      <div ref={ref} className="max-w-2xl">
        <p className="setup-row font-mono text-xs tracking-[0.3em] uppercase text-primary">
          You&rsquo;re set
        </p>
        <h1 className="setup-row mt-6 text-4xl md:text-6xl font-bold tracking-tight text-foreground">
          Your project page is live.
        </h1>
        <p className="setup-row mt-8 text-base md:text-lg leading-relaxed text-muted-foreground font-mono">
          buffaloprojects.com/b/{handle}
        </p>

        {/* Cohort join CTA */}
        {cohort && (
          <div className="setup-row mt-10 rounded-xl border border-dashed border-primary/30 bg-primary/[0.03] p-6">
            <p className="text-sm font-semibold text-foreground">
              {cohort.name} is{" "}
              {cohort.status === "active" ? "running now" : "starting soon"}
            </p>
            <p className="text-xs text-muted-foreground mt-1">
              Join a pod, get matched with other builders, and ship in 5 weeks.
            </p>
            <button
              onClick={() => void handleJoinCohort()}
              disabled={joining}
              className="mt-4 rounded-full bg-primary px-6 py-2.5 text-sm font-medium text-foreground hover:bg-primary-hover transition-all disabled:opacity-40"
            >
              {joining ? "Joining..." : `Join ${cohort.name}`}
            </button>
          </div>
        )}

        <div className="setup-row mt-12 flex flex-wrap items-center gap-4">
          <Link
            href={`/b/${handle}`}
            className="inline-flex items-center gap-2 rounded-full bg-primary px-8 py-3 text-sm font-medium text-foreground transition-all hover:bg-primary-hover"
          >
            View your project page
          </Link>
          <button
            onClick={() => router.replace("/dashboard")}
            className="text-sm text-muted-foreground hover:text-foreground/70 transition-colors"
          >
            Go to dashboard
          </button>
        </div>
      </div>
    </div>
  );
}

// ── Main Screen ────────────────────────────────────────────────────────

export function JoinScreen() {
  const searchParams = useSearchParams();
  const token = searchParams.get("token");

  // Account creation state
  const [tokenInfo, setTokenInfo] = useState<TokenInfo | null>(null);
  const [password, setPassword] = useState("");
  const [confirmPassword, setConfirmPassword] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(true);
  const [submitting, setSubmitting] = useState(false);

  // Setup wizard state
  const [setupStep, setSetupStep] = useState<SetupStep | null>(null);
  const [handle, setHandle] = useState("");
  const [applicationData, setApplicationData] = useState<{
    name?: string;
    track?: string;
    whatToBuild?: string;
  } | null>(null);

  useEffect(() => {
    if (!token) {
      setError(
        "No invite token provided. Check your email for the invite link.",
      );
      setLoading(false);
      return;
    }

    const validate = async () => {
      try {
        const res = await fetch(`/api/auth/join?token=${token}`);
        if (!res.ok) {
          const data = (await res.json()) as { error: string };
          setError(data.error || "Invalid or expired invite link.");
          setLoading(false);
          return;
        }
        const data = (await res.json()) as TokenInfo;
        setTokenInfo(data);
      } catch (err) {
        console.error("Failed to auth/join:", err);
        setError("Failed to validate invite. Please try again.");
      } finally {
        setLoading(false);
      }
    };

    void validate();
  }, [token]);

  const handleAccountSubmit = async (e: FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    setError(null);

    if (password !== confirmPassword) {
      setError("Passwords don't match.");
      return;
    }
    if (password.length < 8) {
      setError("Password must be at least 8 characters.");
      return;
    }
    if (
      !/[A-Z]/.test(password) ||
      !/[a-z]/.test(password) ||
      !/\d/.test(password)
    ) {
      setError("Password must include uppercase, lowercase, and a number.");
      return;
    }

    setSubmitting(true);
    const controller = new AbortController();
    const timeout = setTimeout(() => controller.abort(), 10000);
    try {
      const res = await fetch("/api/auth/join", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ token, password }),
        signal: controller.signal,
      });

      if (!res.ok) {
        const data = (await res.json()) as { error: string };
        setError(data.error || "Failed to create account.");
        setSubmitting(false);
        return;
      }

      const { customToken } = (await res.json()) as { customToken: string };

      if (auth) {
        await signInWithCustomToken(auth, customToken);
        // Set session cookie server-side for middleware reliability
        await fetch("/api/auth/session", { method: "POST" });
      } else {
        setError("Authentication not available. Please try again.");
        setSubmitting(false);
        return;
      }

      // Fetch application data to pre-fill the setup wizard
      const idToken = await getIdToken();
      if (idToken) {
        try {
          const appRes = await fetch("/api/builder?check_application=1", {
            headers: { Authorization: `Bearer ${idToken}` },
          });
          if (appRes.ok) {
            const appData = (await appRes.json()) as {
              application?: {
                name?: string;
                track?: string;
                whatToBuild?: string;
              };
            };
            if (appData.application) {
              setApplicationData(appData.application);
            }
          }
        } catch (_err) {
          // Best-effort pre-fill
        }
      }

      toast.success("Account created! Now let's set up your profile.");
      setSetupStep("handle");
    } catch (err) {
      if (err instanceof DOMException && err.name === "AbortError") {
        setError("Request timed out. Please try again.");
      } else {
        setError("Something went wrong. Please try again.");
      }
      setSubmitting(false);
    } finally {
      clearTimeout(timeout);
    }
  };

  const handleHandleClaimed = async (claimedHandle: string) => {
    setHandle(claimedHandle);

    // Create builder profile first (POST), then set handle (PUT)
    const idToken = await getIdToken();
    if (!idToken) {
      toast.error("Authentication error. Please refresh and try again.");
      return;
    }

    try {
      // Create builder profile
      const name = applicationData?.name ?? tokenInfo?.name ?? "Builder";
      const track = applicationData?.track ?? "builder";

      await fetch("/api/builder", {
        method: "POST",
        headers: {
          Authorization: `Bearer ${idToken}`,
          "Content-Type": "application/json",
        },
        body: JSON.stringify({
          name,
          track,
          projectTitle: applicationData?.whatToBuild ?? "",
          mode: "cohort",
        }),
      });

      // Set handle
      const putRes = await fetch("/api/builder", {
        method: "PUT",
        headers: {
          Authorization: `Bearer ${idToken}`,
          "Content-Type": "application/json",
        },
        body: JSON.stringify({ handle: claimedHandle }),
      });

      if (!putRes.ok) {
        const data = (await putRes.json()) as { error?: string };
        toast.error(data.error ?? "Could not set handle. Try again.");
        return;
      }

      setSetupStep("details");
      window.scrollTo(0, 0);
    } catch (err) {
      console.error("Failed to putRes:", err);
      toast.error("Something went wrong. Please try again.");
    }
  };

  const handleDetailsFinished = async (data: {
    oneLiner: string;
    projectUrl: string;
    avatarUrl: string;
  }) => {
    const idToken = await getIdToken();
    if (!idToken) {
      toast.error("Authentication error. Please refresh and try again.");
      return;
    }

    try {
      const updates: Record<string, string> = {};
      if (data.oneLiner) {
        updates["oneLiner"] = data.oneLiner;
      }
      if (data.projectUrl) {
        updates["projectUrl"] = data.projectUrl;
      }
      if (data.avatarUrl) {
        updates["avatarUrl"] = data.avatarUrl;
      }

      if (Object.keys(updates).length > 0) {
        await fetch("/api/builder", {
          method: "PUT",
          headers: {
            Authorization: `Bearer ${idToken}`,
            "Content-Type": "application/json",
          },
          body: JSON.stringify(updates),
        });
      }

      setSetupStep("done");
      window.scrollTo(0, 0);
    } catch (_err) {
      // Even if the PUT fails, move forward — they can edit from settings
      setSetupStep("done");
      window.scrollTo(0, 0);
    }
  };

  // ── Render setup wizard steps ──────────────────────────────────────

  if (setupStep === "handle") {
    return (
      <ClaimHandle
        name={applicationData?.name ?? tokenInfo?.name ?? ""}
        onContinue={(h) => void handleHandleClaimed(h)}
      />
    );
  }

  if (setupStep === "details") {
    return (
      <ProfileDetails
        applicationData={applicationData}
        onFinish={(data) => void handleDetailsFinished(data)}
      />
    );
  }

  if (setupStep === "done") {
    return <SetupDone handle={handle} track={applicationData?.track} />;
  }

  // ── Render account creation ────────────────────────────────────────

  if (loading) {
    return (
      <div className="min-h-screen bg-background">
        <AuthNav />
        <div
          className="flex items-center justify-center"
          style={{ minHeight: "calc(100vh - 73px)" }}
        >
          <p className="text-muted-foreground">Validating invite...</p>
        </div>
      </div>
    );
  }

  if (!tokenInfo) {
    return (
      <div className="min-h-screen bg-background">
        <AuthNav />
        <div className="mx-auto max-w-lg px-6 py-16 sm:py-24">
          <h1 className="text-3xl font-bold tracking-tight text-foreground mb-4">
            Invalid Invite
          </h1>
          <div className="rounded-lg border border-red-500/30 bg-red-500/10 px-4 py-3">
            <p className="text-sm text-red-300">{error}</p>
          </div>
          <div className="mt-6 flex gap-4">
            <a
              href="/signup"
              className="text-sm text-primary/70 hover:text-primary transition-colors"
            >
              Apply for the next cohort
            </a>
            <a
              href="/signin"
              className="text-sm text-muted-foreground hover:text-muted-foreground transition-colors"
            >
              Already have an account? Sign in
            </a>
          </div>
        </div>
      </div>
    );
  }

  return (
    <div className="min-h-screen px-6 md:px-12 lg:px-20 pb-32 pt-32">
      <div className="max-w-lg">
        <div className="mb-12">
          <p className="font-mono text-xs tracking-[0.3em] uppercase text-primary/70">
            Join — Spring 2026
          </p>
          <h1 className="mt-4 text-4xl sm:text-5xl font-bold tracking-tight text-foreground">
            Welcome, {tokenInfo.name}.
          </h1>
          <p className="mt-4 text-base text-muted-foreground">
            Set your password to create your account.
          </p>
        </div>

        <form
          onSubmit={(e) => void handleAccountSubmit(e)}
          className="space-y-8"
        >
          {error && (
            <div className="rounded-lg border border-red-500/30 bg-red-500/10 px-4 py-3">
              <p id="join-error" className="text-sm text-red-300">
                {error}
              </p>
            </div>
          )}

          <div>
            <label className={labelOptionalClass}>Email</label>
            <input
              type="email"
              value={tokenInfo.email}
              disabled
              className={`${inputClass} opacity-60`}
            />
          </div>

          <div className="space-y-6">
            <div>
              <label htmlFor="password" className={labelClass}>
                Password
              </label>
              <input
                id="password"
                type="password"
                placeholder="Choose a strong password"
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                required
                autoComplete="new-password"
                disabled={submitting}
                aria-invalid={!!error}
                aria-describedby={error ? "join-error" : undefined}
                className={inputClass}
              />
            </div>

            <div>
              <label htmlFor="confirmPassword" className={labelClass}>
                Confirm password
              </label>
              <input
                id="confirmPassword"
                type="password"
                placeholder="Type it again"
                value={confirmPassword}
                onChange={(e) => setConfirmPassword(e.target.value)}
                required
                autoComplete="new-password"
                disabled={submitting}
                aria-invalid={!!error}
                aria-describedby={error ? "join-error" : undefined}
                className={inputClass}
              />
            </div>

            <PasswordStrengthIndicator
              password={password}
              showRequirements={true}
            />
          </div>

          <div className="pt-4">
            <button
              type="submit"
              className="bg-primary text-foreground px-10 py-3.5 rounded-full text-sm font-medium hover:bg-primary-hover transition-all disabled:opacity-40 disabled:cursor-not-allowed"
              disabled={submitting}
            >
              {submitting ? "Creating account..." : "Create account"}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
