"use client";

import { signInWithCustomToken } from "firebase/auth";
import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import { useEffect, useRef, useState, type FormEvent } from "react";
import { toast } from "sonner";

import {
  AuthDivider,
  AuthInput,
  FocusShell,
} from "@/components/auth/FocusShell";
import { HandleInput, type HandleStatus } from "@/components/auth/HandleInput";
import { LinkedInButton } from "@/components/auth/LinkedInButton";
import { PasswordStrengthIndicator } from "@/components/auth/PasswordStrengthIndicator";
import { AlertCircle, CheckCircle, Globe, Loader2 } from "@/icons";
import type { ParsedArtifact } from "@/services/artifactParserService";
import { auth } from "@/services/firebase";
import { useAuthStore } from "@/stores/authStore";
import { logger } from "@/utils/logger";

// ── Type badge ────────────────────────────────────────────────────────

const TYPE_LABELS: Record<string, string> = {
  github: "GitHub",
  notion: "Notion",
  social: "Link",
  url: "Website",
  text: "Description",
};

const TYPE_COLORS: Record<string, string> = {
  github: "rgba(110,200,110,0.15)",
  notion: "rgba(255,255,255,0.08)",
  social: "rgba(59,130,246,0.12)",
  url: "rgba(59,130,246,0.12)",
  text: "rgba(180,140,255,0.12)",
};

const TYPE_TEXT_COLORS: Record<string, string> = {
  github: "rgba(110,200,110,0.9)",
  notion: "rgba(200,200,200,0.8)",
  social: "rgba(100,165,255,0.9)",
  url: "rgba(100,165,255,0.9)",
  text: "rgba(180,140,255,0.9)",
};

function TypeBadge({ type }: { type: string }) {
  return (
    <span
      className="inline-flex items-center rounded-full px-2.5 py-0.5 text-[11px] font-semibold uppercase tracking-[0.06em]"
      style={{
        background: TYPE_COLORS[type] ?? "rgba(255,255,255,0.08)",
        color: TYPE_TEXT_COLORS[type] ?? "rgba(255,255,255,0.6)",
        border: `1px solid ${TYPE_TEXT_COLORS[type] ?? "rgba(255,255,255,0.1)"}33`,
      }}
    >
      {TYPE_LABELS[type] ?? type}
    </span>
  );
}

// ── Parsed preview card ───────────────────────────────────────────────

function ArtifactPreview({
  artifact,
  onConfirm,
  onBack,
}: {
  artifact: ParsedArtifact;
  onConfirm: () => void;
  onBack: () => void;
}) {
  return (
    <div className="space-y-4">
      <div className="space-y-1">
        <p className="text-[11px] font-bold uppercase tracking-[0.08em] text-muted-foreground">
          Detected project
        </p>
      </div>

      <div className="rounded-[14px] border border-[rgba(255,255,255,0.063)] bg-[rgba(255,255,255,0.024)] p-4 space-y-2.5">
        <div className="flex items-start justify-between gap-3">
          <h3 className="text-[15px] font-semibold text-foreground leading-tight">
            {artifact.title}
          </h3>
          <TypeBadge type={artifact.type} />
        </div>

        {artifact.description && (
          <p className="text-[13px] text-foreground-secondary leading-relaxed line-clamp-3">
            {artifact.description}
          </p>
        )}

        {artifact.sourceUrl && (
          <div className="flex items-center gap-1.5">
            <Globe
              className="h-3 w-3 text-muted-foreground"
              strokeWidth={1.5}
            />
            <span className="text-[12px] text-muted-foreground truncate max-w-[300px]">
              {artifact.sourceUrl}
            </span>
          </div>
        )}

        {artifact.metadata && (
          <div className="flex items-center gap-3 pt-0.5">
            {artifact.metadata.language && (
              <span className="text-[12px] text-foreground-secondary">
                {artifact.metadata.language}
              </span>
            )}
            <span className="text-[12px] text-foreground-secondary">
              ★ {artifact.metadata.stars}
            </span>
            {artifact.metadata.topics.length > 0 && (
              <span className="text-[12px] text-muted-foreground">
                {artifact.metadata.topics.slice(0, 3).join(", ")}
              </span>
            )}
          </div>
        )}
      </div>

      <div className="flex gap-2.5 pt-1">
        <button
          type="button"
          onClick={onConfirm}
          className="flex h-10 flex-1 items-center justify-center rounded-button bg-foreground text-[13px] font-medium text-background transition-all hover:opacity-95 active:scale-[0.98]"
        >
          <CheckCircle className="mr-1.5 h-3.5 w-3.5" strokeWidth={2} />
          Yes, that&apos;s it
        </button>
        <button
          type="button"
          onClick={onBack}
          className="flex h-10 items-center justify-center rounded-button border border-[rgba(255,255,255,0.063)] px-4 text-[13px] text-foreground-secondary transition-all hover:border-[rgba(255,255,255,0.12)] hover:text-foreground active:scale-[0.98]"
        >
          Edit
        </button>
      </div>
    </div>
  );
}

// ── Parsing animation dots ────────────────────────────────────────────

function ParsingDots() {
  const [frame, setFrame] = useState(0);
  const frames = ["Parsing", "Parsing.", "Parsing..", "Parsing..."];

  useEffect(() => {
    const interval = setInterval(() => {
      setFrame((f) => (f + 1) % frames.length);
    }, 300);
    return () => clearInterval(interval);
  }, [frames.length]);

  return (
    <span className="font-mono text-[13px] text-foreground-secondary tabular-nums">
      {frames[frame]}
    </span>
  );
}

// ── Step 1: Project input ─────────────────────────────────────────────

function ProjectInputStep({
  onArtifact,
}: {
  onArtifact: (artifact: ParsedArtifact, raw: string) => void;
}) {
  const [value, setValue] = useState("");
  const [parsing, setParsing] = useState(false);
  const [parseError, setParseError] = useState<string | null>(null);
  const textareaRef = useRef<HTMLTextAreaElement>(null);

  // Auto-resize textarea
  useEffect(() => {
    const el = textareaRef.current;
    if (!el) {
      return;
    }
    el.style.height = "auto";
    el.style.height = `${el.scrollHeight}px`;
  }, [value]);

  const handleSubmit = async (e: FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    const trimmed = value.trim();
    if (!trimmed) {
      return;
    }

    setParseError(null);
    setParsing(true);

    try {
      const res = await fetch("/api/artifacts/parse", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ input: trimmed }),
      });

      if (!res.ok) {
        const data = (await res.json()) as { error: string };
        setParseError(data.error ?? "Could not parse. Try a different format.");
        return;
      }

      const data = (await res.json()) as { artifact: ParsedArtifact };
      onArtifact(data.artifact, trimmed);
    } catch (err) {
      logger.error("Artifact parse failed:", err);
      setParseError("Network error. Check your connection and try again.");
    } finally {
      setParsing(false);
    }
  };

  return (
    <div className="space-y-5">
      <div className="space-y-1.5">
        <p className="text-[11px] font-bold uppercase tracking-[0.08em] text-muted-foreground">
          Buffalo Projects
        </p>
        <h1 className="text-[22px] font-bold tracking-tight text-foreground">
          What are you building?
        </h1>
        <p className="text-[13px] text-foreground-secondary">
          Paste a link or describe your project. We&apos;ll figure out the rest.
        </p>
      </div>

      <form onSubmit={(e) => void handleSubmit(e)} className="space-y-3">
        <div className="relative rounded-[14px] border border-[rgba(255,255,255,0.063)] bg-[rgba(255,255,255,0.024)] backdrop-blur-surface transition-colors focus-within:border-[rgba(59,130,246,0.4)]">
          <textarea
            ref={textareaRef}
            value={value}
            onChange={(e) => setValue(e.target.value)}
            placeholder="Paste a link or describe what you're building..."
            disabled={parsing}
            rows={3}
            className="block w-full resize-none bg-transparent px-4 py-3.5 text-[14px] text-foreground placeholder:text-muted-foreground/60 outline-none disabled:opacity-60"
            style={{ minHeight: "88px" }}
          />
        </div>

        {parseError && (
          <div
            role="alert"
            className="flex items-start gap-2 rounded-button border border-[rgba(232,93,93,0.3)] bg-[rgba(232,93,93,0.08)] px-3.5 py-2.5"
          >
            <AlertCircle
              className="mt-0.5 h-3.5 w-3.5 shrink-0 text-destructive"
              strokeWidth={1.5}
            />
            <p className="text-[12px] text-destructive">{parseError}</p>
          </div>
        )}

        <button
          type="submit"
          aria-label={parsing ? "Parsing project" : "Continue"}
          disabled={!value.trim() || parsing}
          className="flex h-11 w-full items-center justify-center gap-2 rounded-button bg-foreground text-[14px] font-medium text-background shadow-[0_4px_16px_rgba(59,130,246,0.15)] transition-all hover:opacity-95 active:scale-[0.98] disabled:opacity-40 disabled:cursor-not-allowed"
        >
          {parsing ? (
            <>
              <Loader2 className="h-4 w-4 animate-spin" />
              <ParsingDots />
            </>
          ) : (
            "Continue"
          )}
        </button>
      </form>
    </div>
  );
}

// ── Step 2: Account creation ──────────────────────────────────────────

function AccountCreationStep({
  artifact,
  rawInput,
  onBack,
}: {
  artifact: ParsedArtifact;
  rawInput: string;
  onBack: () => void;
}) {
  const router = useRouter();
  const { signUp, error, clearError, loading } = useAuthStore();
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [handle, setHandle] = useState("");
  const [handleStatus, setHandleStatus] = useState<HandleStatus>("idle");

  const canSubmit =
    /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email) &&
    password.length >= 8 &&
    /[A-Z]/.test(password) &&
    /\d/.test(password) &&
    handleStatus === "available" &&
    !loading;

  const handleSubmit = async (e: FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    clearError();
    if (!canSubmit) {
      return;
    }

    try {
      await signUp(email, password, {});
    } catch {
      return;
    }

    try {
      const { getAuth } = await import("firebase/auth");
      const idToken = await getAuth().currentUser?.getIdToken();
      let firstProjectId: string | null = null;
      if (idToken) {
        const res = await fetch("/api/builder", {
          method: "POST",
          headers: {
            Authorization: `Bearer ${idToken}`,
            "Content-Type": "application/json",
          },
          body: JSON.stringify({
            handle,
            mode: "solo",
            artifact: {
              type: artifact.type,
              title: artifact.title,
              description: artifact.description,
              sourceUrl: artifact.sourceUrl,
              rawInput,
            },
          }),
        });
        if (!res.ok) {
          const data = (await res.json().catch(() => ({}))) as {
            error?: string;
          };
          toast.error(
            data.error ??
              "Account created, but we couldn't create your project page.",
          );
          router.push("/app/settings");
          return;
        }
        const data = (await res.json().catch(() => ({}))) as {
          defaultProject?: { id?: string };
        };
        firstProjectId = data.defaultProject?.id ?? null;
      }

      toast.success("Account created. Your first project page is ready.");
      router.push(
        firstProjectId
          ? `/app/projects/${firstProjectId}/readiness`
          : "/app/proof",
      );
    } catch (err) {
      logger.error("Failed to create builder profile:", err);
      toast.error(
        "Account created, but profile setup had an issue. You can fix this from your dashboard.",
      );
      router.push("/app/settings");
      return;
    }
  };

  return (
    <div className="space-y-5">
      {/* Project summary pill */}
      <div className="flex items-center gap-2 rounded-[10px] border border-[rgba(255,255,255,0.063)] bg-[rgba(255,255,255,0.024)] px-3.5 py-2.5">
        <TypeBadge type={artifact.type} />
        <span className="truncate text-[13px] text-foreground-secondary">
          {artifact.title}
        </span>
        <button
          type="button"
          onClick={onBack}
          className="ml-auto shrink-0 text-[12px] text-muted-foreground hover:text-foreground transition-colors"
        >
          Change
        </button>
      </div>

      <div className="space-y-1">
        <h2 className="text-[18px] font-semibold text-foreground">
          Create your account
        </h2>
        <p className="text-[13px] text-foreground-secondary">
          Your project page builds itself from your work.
        </p>
      </div>

      <LinkedInButton label="Sign up with LinkedIn" />
      <AuthDivider />

      <form onSubmit={(e) => void handleSubmit(e)} className="space-y-4">
        {error && (
          <div
            role="alert"
            className="rounded-button border border-[rgba(232,93,93,0.3)] bg-[rgba(232,93,93,0.08)] px-3.5 py-2.5"
          >
            <p className="text-[12px] text-destructive">{error}</p>
          </div>
        )}

        <AuthInput
          id="join-email"
          type="email"
          label="Email"
          placeholder="you@example.com"
          value={email}
          onChange={(e) => setEmail(e.target.value)}
          required
          autoComplete="email"
          disabled={loading}
        />

        <div className="space-y-2">
          <AuthInput
            id="join-password"
            type="password"
            label="Password"
            placeholder="••••••••"
            value={password}
            onChange={(e) => setPassword(e.target.value)}
            required
            autoComplete="new-password"
            disabled={loading}
          />
          <PasswordStrengthIndicator
            password={password}
            showRequirements={false}
          />
        </div>

        <HandleInput
          id="join-handle"
          label="Your handle"
          value={handle}
          onChange={setHandle}
          onStatusChange={setHandleStatus}
        />

        <button
          type="submit"
          aria-label={
            loading ? "Creating project page" : "Create my project page"
          }
          disabled={!canSubmit}
          className="flex h-11 w-full items-center justify-center rounded-button bg-foreground text-[14px] font-medium text-background shadow-[0_4px_16px_rgba(59,130,246,0.15)] transition-all hover:opacity-95 active:scale-[0.98] disabled:opacity-40 disabled:cursor-not-allowed"
        >
          {loading ? (
            <Loader2 className="h-4 w-4 animate-spin" />
          ) : (
            "Create my project page"
          )}
        </button>

        <p className="text-center text-[12px] text-muted-foreground">
          By creating an account, you agree to our{" "}
          <Link
            href="/legal/terms"
            className="hover:underline"
            style={{ color: "rgba(59,130,246,0.75)" }}
          >
            Terms
          </Link>{" "}
          and{" "}
          <Link
            href="/legal/privacy"
            className="hover:underline"
            style={{ color: "rgba(59,130,246,0.75)" }}
          >
            Privacy Policy
          </Link>
          .
        </p>
      </form>
    </div>
  );
}

// ── Token-invite flow (preserved) ─────────────────────────────────────

interface TokenInfo {
  valid: boolean;
  email: string;
  name: string;
}

function JoinViaToken({ token }: { token: string }) {
  const router = useRouter();
  const [tokenInfo, setTokenInfo] = useState<TokenInfo | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [password, setPassword] = useState("");
  const [submitting, setSubmitting] = useState(false);

  useEffect(() => {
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
        logger.error("Failed to validate invite:", err);
        setError("Failed to validate invite. Please try again.");
      } finally {
        setLoading(false);
      }
    };
    void validate();
  }, [token]);

  const submit = async (e: FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    setError(null);
    if (
      password.length < 8 ||
      !/[A-Z]/.test(password) ||
      !/\d/.test(password)
    ) {
      setError(
        "Password must be at least 8 characters with uppercase and a number.",
      );
      return;
    }
    setSubmitting(true);
    try {
      const res = await fetch("/api/auth/join", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ token, password }),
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
        await fetch("/api/auth/session", { method: "POST" });
      }
      toast.success("You're in.");
      router.replace("/app");
    } catch (err) {
      logger.error("Failed to join:", err);
      setError("Something went wrong. Please try again.");
      setSubmitting(false);
    }
  };

  if (loading) {
    return (
      <FocusShell>
        <div className="flex items-center justify-center gap-2 py-8">
          <Loader2 className="h-5 w-5 animate-spin text-foreground-secondary" />
          <p className="text-[13px] text-foreground-secondary">
            Validating invite…
          </p>
        </div>
      </FocusShell>
    );
  }

  if (!tokenInfo) {
    return (
      <FocusShell>
        <div className="space-y-3">
          <div className="flex items-center gap-2">
            <AlertCircle
              className="h-5 w-5 text-destructive"
              strokeWidth={1.5}
            />
            <h1 className="text-[16px] font-semibold text-foreground">
              This invite link has expired.
            </h1>
          </div>
          <p className="text-[13px] text-foreground-secondary">{error}</p>
          <div className="flex gap-3 pt-2">
            <Link
              href="/join"
              className="text-[13px] hover:underline"
              style={{ color: "#93C5FD" }}
            >
              Create an account
            </Link>
            <Link
              href="/signin"
              className="text-[13px] text-muted-foreground hover:text-foreground"
            >
              Sign in
            </Link>
          </div>
        </div>
      </FocusShell>
    );
  }

  return (
    <FocusShell
      cardClassName="border-[rgba(59,130,246,0.094)]"
      fineprint={
        <p className="text-[12px] text-muted-foreground">
          Buffalo Projects · Free. Always.
        </p>
      }
    >
      <div className="mb-6 space-y-1.5">
        <h1 className="text-2xl font-bold tracking-tight text-foreground">
          Welcome, {tokenInfo.name}.
        </h1>
        <p className="text-[13px] text-foreground-secondary">
          Set your password to create your account.
        </p>
      </div>

      <form onSubmit={(e) => void submit(e)} className="space-y-4">
        {error && (
          <div
            role="alert"
            className="rounded-button border border-[rgba(232,93,93,0.3)] bg-[rgba(232,93,93,0.08)] px-3.5 py-2.5"
          >
            <p className="text-[12px] text-destructive">{error}</p>
          </div>
        )}

        <AuthInput
          id="invite-email"
          type="email"
          label="Email"
          value={tokenInfo.email}
          readOnly
          disabled
        />

        <div className="space-y-2">
          <AuthInput
            id="invite-password"
            type="password"
            label="Password"
            placeholder="Choose a strong password"
            value={password}
            onChange={(e) => setPassword(e.target.value)}
            required
            autoComplete="new-password"
            disabled={submitting}
          />
          <PasswordStrengthIndicator password={password} showRequirements />
        </div>

        <button
          type="submit"
          aria-label={
            submitting
              ? "Creating account and joining"
              : "Create account and join"
          }
          disabled={submitting}
          className="flex h-11 w-full items-center justify-center rounded-button bg-foreground text-[14px] font-medium text-background shadow-[0_4px_16px_rgba(59,130,246,0.15)] transition-all hover:opacity-95 active:scale-[0.98] disabled:opacity-60"
        >
          {submitting ? (
            <Loader2 className="h-4 w-4 animate-spin" />
          ) : (
            "Create account and join"
          )}
        </button>
      </form>
    </FocusShell>
  );
}

// ── Main screen ────────────────────────────────────────────────────────

type Step = "input" | "preview" | "account";

export function JoinScreen() {
  const searchParams = useSearchParams();
  const token = searchParams.get("token");
  const { user, loading: authLoading } = useAuthStore();

  const [step, setStep] = useState<Step>("input");
  const [artifact, setArtifact] = useState<ParsedArtifact | null>(null);
  const [rawInput, setRawInput] = useState("");

  // Token invite flow is preserved unchanged
  if (token) {
    return <JoinViaToken token={token} />;
  }

  // Already signed in — redirect handled by middleware, but show loader
  if (authLoading) {
    return (
      <FocusShell>
        <div className="flex items-center justify-center py-8">
          <Loader2 className="h-5 w-5 animate-spin text-foreground-secondary" />
        </div>
      </FocusShell>
    );
  }

  if (user) {
    return (
      <FocusShell>
        <div className="space-y-3 text-center py-4">
          <p className="text-[15px] font-semibold text-foreground">
            You already have an account.
          </p>
          <Link
            href="/app"
            className="block text-[13px] hover:underline"
            style={{ color: "#93C5FD" }}
          >
            Go to your dashboard &rarr;
          </Link>
        </div>
      </FocusShell>
    );
  }

  return (
    <FocusShell
      cardClassName="border-[rgba(59,130,246,0.094)] shadow-[0_8px_40px_rgba(59,130,246,0.094),inset_0_1px_0_rgba(59,130,246,0.094)]"
      fineprint={
        <p className="text-[13px] text-foreground-secondary">
          Already have an account?{" "}
          <Link
            href="/signin"
            className="hover:underline"
            style={{ color: "#93C5FD" }}
          >
            Sign in &rarr;
          </Link>
        </p>
      }
    >
      {step === "input" && (
        <ProjectInputStep
          onArtifact={(parsed, raw) => {
            setArtifact(parsed);
            setRawInput(raw);
            setStep("preview");
          }}
        />
      )}

      {step === "preview" && artifact && (
        <ArtifactPreview
          artifact={artifact}
          onConfirm={() => setStep("account")}
          onBack={() => setStep("input")}
        />
      )}

      {step === "account" && artifact && (
        <AccountCreationStep
          artifact={artifact}
          rawInput={rawInput}
          onBack={() => setStep("input")}
        />
      )}
    </FocusShell>
  );
}
