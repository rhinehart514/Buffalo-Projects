"use client";

import { signInWithCustomToken } from "firebase/auth";
import { useRouter, useSearchParams } from "next/navigation";
import { useEffect, useRef, useState, type FormEvent } from "react";
import { toast } from "sonner";

import {
  AuthAlert,
  AuthDivider,
  AuthEyebrow,
  AuthInput,
  AuthSubmitButton,
  AuthTextLink,
  FocusShell,
} from "@/components/auth/FocusShell";
import { HandleInput, type HandleStatus } from "@/components/auth/HandleInput";
import { LinkedInButton } from "@/components/auth/LinkedInButton";
import { PasswordStrengthIndicator } from "@/components/auth/PasswordStrengthIndicator";
import { Badge, Button, Surface } from "@/components/ui-next";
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

const TYPE_VARIANTS = {
  github: "success",
  notion: "secondary",
  social: "info",
  url: "info",
  text: "warning",
} as const;

function TypeBadge({ type }: { type: string }) {
  const variant =
    TYPE_VARIANTS[type as keyof typeof TYPE_VARIANTS] ?? "secondary";

  return (
    <Badge
      variant={variant}
      size="sm"
      animated={false}
      className="rounded-full font-semibold uppercase tracking-[0.06em]"
    >
      {TYPE_LABELS[type] ?? type}
    </Badge>
  );
}

// ── Parsed preview card ───────────────────────────────────────────────

function ArtifactPreview({
  artifact,
  visibilityIntent,
  onVisibilityIntent,
  onConfirm,
  onBack,
}: {
  artifact: ParsedArtifact;
  visibilityIntent: VisibilityIntent;
  onVisibilityIntent: (intent: VisibilityIntent) => void;
  onConfirm: (intent: VisibilityIntent) => void;
  onBack: () => void;
}) {
  return (
    <div className="space-y-4">
      <div className="space-y-1">
        <p className="text-[11px] font-bold uppercase tracking-[0.08em] text-foreground-secondary">
          Detected project
        </p>
      </div>

      <Surface variant="panel" radius="md" padding="md" className="space-y-2.5">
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
              className="h-3 w-3 text-foreground-secondary"
              strokeWidth={1.5}
            />
            <span className="text-[12px] text-foreground-secondary truncate max-w-[300px]">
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
              <span className="text-[12px] text-foreground-secondary">
                {artifact.metadata.topics.slice(0, 3).join(", ")}
              </span>
            )}
          </div>
        )}
      </Surface>

      <GeneratedPagePreview
        artifact={artifact}
        visibilityIntent={visibilityIntent}
      />

      <div className="grid grid-cols-1 gap-2 sm:grid-cols-3">
        <button
          type="button"
          aria-pressed={visibilityIntent === "link"}
          onClick={() => onVisibilityIntent("link")}
          className={`rounded-input border px-3 py-2 text-left text-[12px] transition-colors ${
            visibilityIntent === "link"
              ? "border-primary/40 bg-primary/10 text-foreground"
              : "border-glass-border bg-glass-fill text-foreground-secondary hover:text-foreground"
          }`}
        >
          <span className="block font-semibold">Link-only</span>
          <span className="mt-0.5 block leading-snug">
            Shareable only with the exact URL.
          </span>
        </button>
        <button
          type="button"
          aria-pressed={visibilityIntent === "draft"}
          onClick={() => onVisibilityIntent("draft")}
          className={`rounded-input border px-3 py-2 text-left text-[12px] transition-colors ${
            visibilityIntent === "draft"
              ? "border-primary/40 bg-primary/10 text-foreground"
              : "border-glass-border bg-glass-fill text-foreground-secondary hover:text-foreground"
          }`}
        >
          <span className="block font-semibold">Private</span>
          <span className="mt-0.5 block leading-snug">
            Save as a draft before sharing.
          </span>
        </button>
        <button
          type="button"
          aria-pressed={visibilityIntent === "publish"}
          onClick={() => onVisibilityIntent("publish")}
          className={`rounded-input border px-3 py-2 text-left text-[12px] transition-colors ${
            visibilityIntent === "publish"
              ? "border-primary/40 bg-primary/10 text-foreground"
              : "border-glass-border bg-glass-fill text-foreground-secondary hover:text-foreground"
          }`}
        >
          <span className="block font-semibold">Public</span>
          <span className="mt-0.5 block leading-snug">
            Listed from your public profile.
          </span>
        </button>
      </div>

      <div className="flex gap-2.5 pt-1">
        <Button
          type="button"
          onClick={() => onConfirm(visibilityIntent)}
          variant="primary"
          size="lg"
          block
          leftIcon={<CheckCircle strokeWidth={2} />}
        >
          Continue
        </Button>
        <Button type="button" onClick={onBack} variant="secondary" size="lg">
          Edit
        </Button>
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
        <AuthEyebrow>Step 1 of 2 · Drop a project</AuthEyebrow>
        <h1 className="text-[22px] font-semibold tracking-normal text-foreground">
          What did you build?
        </h1>
        <p className="text-[13px] text-foreground-secondary">
          Paste a repo, live URL, doc, workflow, or plain description. Buffalo
          will structure it into a project page you can inspect, publish, and
          send.
        </p>
      </div>

      <form onSubmit={(e) => void handleSubmit(e)} className="space-y-3">
        <Surface
          variant="panel"
          radius="md"
          padding="none"
          className="transition-colors focus-within:border-glass-border-hover"
        >
          <textarea
            ref={textareaRef}
            value={value}
            onChange={(e) => setValue(e.target.value)}
            placeholder="Paste a repo, live URL, doc, or describe the project..."
            disabled={parsing}
            rows={3}
            className="block w-full resize-none bg-transparent px-4 py-3.5 text-[14px] text-foreground placeholder:text-foreground-secondary/60 outline-none disabled:opacity-60"
            style={{ minHeight: "88px" }}
          />
        </Surface>

        {parseError && (
          <AuthAlert className="flex items-start gap-2">
            <AlertCircle
              className="mt-0.5 h-3.5 w-3.5 shrink-0 text-destructive"
              strokeWidth={1.5}
            />
            <p>{parseError}</p>
          </AuthAlert>
        )}

        <AuthSubmitButton
          aria-label={parsing ? "Parsing project" : "Preview project"}
          disabled={!value.trim() || parsing}
          isLoading={parsing}
          loadingLabel={<ParsingDots />}
        >
          Preview project
        </AuthSubmitButton>
      </form>

      <div className="text-center">
        <AuthTextLink href="/signup" className="text-[13px]">
          I need to describe it manually &rarr;
        </AuthTextLink>
      </div>
    </div>
  );
}

// ── Step 2: Account creation ──────────────────────────────────────────

function AccountCreationStep({
  artifact,
  rawInput,
  visibilityIntent,
  onBack,
}: {
  artifact: ParsedArtifact;
  rawInput: string;
  visibilityIntent: VisibilityIntent;
  onBack: () => void;
}) {
  const router = useRouter();
  const { signUp, error, clearError } = useAuthStore();
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [handle, setHandle] = useState("");
  const [handleStatus, setHandleStatus] = useState<HandleStatus>("idle");
  const [submitting, setSubmitting] = useState(false);

  const canSubmit =
    /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email) &&
    password.length >= 8 &&
    /[A-Z]/.test(password) &&
    /\d/.test(password) &&
    handleStatus === "available" &&
    !submitting;

  const handleSubmit = async (e: FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    clearError();
    if (!canSubmit) {
      return;
    }
    setSubmitting(true);

    try {
      await signUp(email, password, {});
    } catch {
      setSubmitting(false);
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
              "Account created, but we couldn't create your project-backed profile.",
          );
          router.push("/app/settings");
          return;
        }
        const data = (await res.json().catch(() => ({}))) as {
          defaultProject?: { id?: string };
        };
        firstProjectId = data.defaultProject?.id ?? null;
        if (firstProjectId && visibilityIntent !== "draft") {
          await fetch(`/api/builder/projects/${firstProjectId}`, {
            method: "PATCH",
            headers: {
              Authorization: `Bearer ${idToken}`,
              "Content-Type": "application/json",
            },
            body: JSON.stringify({
              privacy: visibilityIntent === "link" ? "link" : "public",
            }),
          });
        }
        if (firstProjectId) {
          const vouchRes = await fetch("/api/builder/me/vouch-tokens", {
            method: "POST",
            headers: {
              Authorization: `Bearer ${idToken}`,
              "Content-Type": "application/json",
            },
            body: JSON.stringify({
              projectId: firstProjectId,
              note: `Project vouch for ${artifact.title}`,
            }),
          });
          if (vouchRes.ok && typeof navigator !== "undefined") {
            const vouchData = (await vouchRes.json().catch(() => ({}))) as {
              url?: string;
            };
            if (vouchData.url && navigator.clipboard) {
              await navigator.clipboard.writeText(vouchData.url).catch(() => {
                /* Clipboard can be unavailable after async account creation. */
              });
            }
          }
        }
      }

      toast.success(
        visibilityIntent === "publish"
          ? "Project page published. Next: send the strongest link or request one vouch."
          : visibilityIntent === "link"
            ? "Link-only project page created. Next: send the strongest link or request one vouch."
            : "Project draft saved. Next: fix the biggest density gap, then send it.",
      );
      router.push(
        firstProjectId
          ? `/app/projects/${firstProjectId}/readiness`
          : "/app/projects",
      );
    } catch (err) {
      logger.error("Failed to create builder profile:", err);
      toast.error(
        "Account created, but profile setup had an issue. You can fix this from Now.",
      );
      router.push("/app/settings");
      return;
    }
  };

  return (
    <div className="space-y-5">
      {/* Project summary pill */}
      <Surface
        variant="panel"
        radius="sm"
        padding="sm"
        className="flex items-center gap-2"
      >
        <TypeBadge type={artifact.type} />
        <span className="truncate text-[13px] text-foreground-secondary">
          {artifact.title}
        </span>
        <button
          type="button"
          onClick={onBack}
          className="ml-auto shrink-0 text-[12px] text-foreground-secondary hover:text-foreground transition-colors"
        >
          Change
        </button>
      </Surface>

      <div className="space-y-1">
        <AuthEyebrow>Step 2 of 2 · Claim the project workflow</AuthEyebrow>
        <h2 className="text-[18px] font-semibold text-foreground">
          Create the account that owns this profile.
        </h2>
        <p className="text-[13px] text-foreground-secondary">
          Your handle becomes the public route. The artifact above becomes the
          first project page in your workflow.
        </p>
      </div>

      <GeneratedPagePreview
        artifact={artifact}
        visibilityIntent={visibilityIntent}
      />

      <LinkedInButton label="Sign up with LinkedIn" />
      <AuthDivider />

      <form onSubmit={(e) => void handleSubmit(e)} className="space-y-4">
        {error && (
          <AuthAlert>
            <p>{error}</p>
          </AuthAlert>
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
          disabled={submitting}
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
            disabled={submitting}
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

        <AuthSubmitButton
          aria-label={submitting ? "Creating profile" : "Create my profile"}
          disabled={!canSubmit}
          isLoading={submitting}
          loadingLabel="Creating profile"
        >
          Create my profile
        </AuthSubmitButton>

        <p className="text-center text-[12px] text-foreground-secondary">
          By creating an account, you agree to our{" "}
          <AuthTextLink href="/legal/terms">Terms</AuthTextLink> and{" "}
          <AuthTextLink href="/legal/privacy">Privacy Policy</AuthTextLink>.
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
            <AuthTextLink href="/signup" className="text-[13px]">
              Create an account
            </AuthTextLink>
            <AuthTextLink
              href="/signin"
              className="text-[13px] text-foreground-secondary hover:text-foreground"
            >
              Sign in
            </AuthTextLink>
          </div>
        </div>
      </FocusShell>
    );
  }

  return (
    <FocusShell
      cardClassName="border-primary/10"
      fineprint={
        <p className="text-[12px] text-foreground-secondary">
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
          <AuthAlert>
            <p>{error}</p>
          </AuthAlert>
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

        <AuthSubmitButton
          aria-label={
            submitting
              ? "Creating account and joining"
              : "Create account and join"
          }
          disabled={submitting}
          isLoading={submitting}
        >
          Create account and join
        </AuthSubmitButton>
      </form>
    </FocusShell>
  );
}

// ── Main screen ────────────────────────────────────────────────────────

type Step = "input" | "preview" | "account";
type VisibilityIntent = "link" | "publish" | "draft";

function artifactEvidence(artifact: ParsedArtifact) {
  const evidence: string[] = [];
  if (artifact.sourceUrl) {
    evidence.push(artifact.type === "github" ? "Repo linked" : "Source linked");
  }
  if (artifact.metadata?.language) {
    evidence.push(artifact.metadata.language);
  }
  if (artifact.metadata?.stars) {
    evidence.push(`${artifact.metadata.stars} stars`);
  }
  if (artifact.metadata?.topics?.length) {
    evidence.push(...artifact.metadata.topics.slice(0, 2));
  }
  return evidence.slice(0, 4);
}

function nextProofAction(artifact: ParsedArtifact) {
  if (!artifact.description) {
    return "Add one sentence about what changed because of the work.";
  }
  if (!artifact.sourceUrl) {
    return "Attach a repo, live URL, screenshot, or doc people can inspect.";
  }
  return "Ask one user, teammate, mentor, or classmate to vouch for what they saw.";
}

function visibilityPreview(intent: VisibilityIntent) {
  if (intent === "publish") {
    return { label: "Public", variant: "success" as const };
  }
  if (intent === "link") {
    return { label: "Link-only", variant: "info" as const };
  }
  return { label: "Private", variant: "secondary" as const };
}

function GeneratedPagePreview({
  artifact,
  visibilityIntent,
}: {
  artifact: ParsedArtifact;
  visibilityIntent: VisibilityIntent;
}) {
  const evidence = artifactEvidence(artifact);
  const visibility = visibilityPreview(visibilityIntent);

  return (
    <Surface variant="panel" radius="md" padding="md" className="space-y-3">
      <div className="flex items-start justify-between gap-3">
        <div>
          <p className="text-[11px] font-bold uppercase tracking-[0.08em] text-foreground-secondary">
            Generated page preview
          </p>
          <h3 className="mt-2 text-[16px] font-semibold leading-tight text-foreground">
            {artifact.title}
          </h3>
        </div>
        <Badge
          variant={visibility.variant}
          size="sm"
          animated={false}
          className="rounded-full"
        >
          {visibility.label}
        </Badge>
      </div>

      <p className="text-[13px] leading-relaxed text-foreground-secondary">
        {artifact.description ||
          "A focused profile with the first evidence item attached."}
      </p>

      {evidence.length > 0 && (
        <div className="flex flex-wrap gap-1.5">
          {evidence.map((item) => (
            <Badge
              key={item}
              variant="secondary"
              size="sm"
              animated={false}
              className="rounded-full"
            >
              {item}
            </Badge>
          ))}
        </div>
      )}

      <div className="rounded-input border border-glass-border bg-glass-fill px-3 py-2">
        <p className="text-[11px] font-semibold uppercase tracking-[0.08em] text-foreground-secondary">
          Next project action
        </p>
        <p className="mt-1 text-[13px] text-foreground">
          {nextProofAction(artifact)}
        </p>
      </div>

      <div className="rounded-input border border-primary/20 bg-primary/5 px-3 py-2">
        <p className="text-[13px] text-foreground">
          After the page is created, Buffalo will prompt you to request one
          vouch for this project.
        </p>
      </div>
    </Surface>
  );
}

export function JoinScreen() {
  const searchParams = useSearchParams();
  const token = searchParams.get("token");
  const { user } = useAuthStore();

  const [step, setStep] = useState<Step>("input");
  const [artifact, setArtifact] = useState<ParsedArtifact | null>(null);
  const [rawInput, setRawInput] = useState("");
  const [visibilityIntent, setVisibilityIntent] =
    useState<VisibilityIntent>("link");

  // Token invite flow is preserved unchanged
  if (token) {
    return <JoinViaToken token={token} />;
  }

  if (user) {
    return (
      <FocusShell>
        <div className="space-y-3 text-center py-4">
          <p className="text-[15px] font-semibold text-foreground">
            You already have an account.
          </p>
          <AuthTextLink href="/app" className="block text-[13px]">
            Go to Now &rarr;
          </AuthTextLink>
        </div>
      </FocusShell>
    );
  }

  return (
    <FocusShell
      align={step === "input" ? "center" : "top"}
      cardClassName="border-primary/10 shadow-2xl shadow-primary/10"
      fineprint={
        <p className="text-[13px] text-foreground-secondary">
          Already have an account?{" "}
          <AuthTextLink href="/signin">Sign in &rarr;</AuthTextLink>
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
          visibilityIntent={visibilityIntent}
          onVisibilityIntent={setVisibilityIntent}
          onConfirm={(intent) => {
            setVisibilityIntent(intent);
            setStep("account");
          }}
          onBack={() => setStep("input")}
        />
      )}

      {step === "account" && artifact && (
        <AccountCreationStep
          artifact={artifact}
          rawInput={rawInput}
          visibilityIntent={visibilityIntent}
          onBack={() => setStep("input")}
        />
      )}
    </FocusShell>
  );
}
