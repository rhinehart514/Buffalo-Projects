"use client";

import {
  IconBrandGithub,
  IconBrandLinkedin,
  IconBrandSlack,
  IconBrandFigma,
  IconCheck,
  IconChevronRight,
} from "@tabler/icons-react";
import { m } from "framer-motion";
import Link from "next/link";
import { useState, useCallback, type ReactNode } from "react";
import { toast } from "sonner";

import { useIntegrationsData } from "./hooks/useIntegrationsData";

import { useAuthStore } from "@/stores/authStore";

// ── Integration Row ─────────────────────────────────────────────────

interface IntegrationRowProps {
  icon: ReactNode;
  iconBg: string;
  name: string;
  description: string;
  connected: boolean;
  detail?: string;
  onConnect?: () => void;
  connecting?: boolean;
  comingSoon?: boolean;
}

function IntegrationRow({
  icon,
  iconBg,
  name,
  description,
  connected,
  detail,
  onConnect,
  connecting,
  comingSoon,
}: IntegrationRowProps) {
  return (
    <div className="flex items-center gap-4 py-4 px-1 group">
      {/* Icon */}
      <div
        className="shrink-0 w-10 h-10 rounded-xl flex items-center justify-center"
        style={{ background: iconBg }}
      >
        {icon}
      </div>

      {/* Content */}
      <div className="flex-1 min-w-0">
        <div className="flex items-center gap-2">
          <p className="text-sm font-medium text-[#EAEDF3]">{name}</p>
          {comingSoon && (
            <span className="text-[9px] font-mono uppercase tracking-wider px-1.5 py-0.5 rounded bg-[rgba(255,255,255,0.04)] text-[#5C6078]">
              Soon
            </span>
          )}
        </div>
        <p className="text-xs text-[#5C6078] mt-0.5">{description}</p>
      </div>

      {/* Status / Action */}
      {connected ? (
        <div className="shrink-0 flex items-center gap-2">
          <span className="text-xs text-[#5C6078]">{detail}</span>
          <div className="flex items-center gap-1.5 px-2.5 py-1 rounded-full bg-[rgba(34,197,94,0.1)] border border-[rgba(34,197,94,0.2)]">
            <IconCheck size={12} className="text-emerald-400" />
            <span className="text-[11px] font-medium text-emerald-400">
              Connected
            </span>
          </div>
        </div>
      ) : comingSoon ? (
        <div className="shrink-0">
          <span className="text-xs text-[#5C6078]">Notify me</span>
        </div>
      ) : (
        <button
          onClick={onConnect}
          disabled={connecting}
          className="shrink-0 flex items-center gap-1 text-sm text-[#3B82F6] hover:text-[#3B82F6]/80 transition-colors disabled:opacity-50"
        >
          {connecting ? "Connecting..." : "Connect"}
          <IconChevronRight size={14} />
        </button>
      )}
    </div>
  );
}

// ── Section Group ───────────────────────────────────────────────────

function SectionGroup({
  title,
  children,
}: {
  title: string;
  children: ReactNode;
}) {
  return (
    <m.div
      initial={{ opacity: 0, y: 10 }}
      animate={{ opacity: 1, y: 0 }}
      className="space-y-2"
    >
      <h2 className="text-[10px] font-mono uppercase tracking-wider text-[#5C6078] px-1">
        {title}
      </h2>
      <div
        className="rounded-2xl border overflow-hidden"
        style={{
          background: "rgba(255,255,255,0.024)",
          borderColor: "rgba(255,255,255,0.063)",
          backdropFilter: "blur(56px)",
          WebkitBackdropFilter: "blur(56px)",
        }}
      >
        <div className="divide-y divide-[rgba(255,255,255,0.04)] px-4">
          {children}
        </div>
      </div>
    </m.div>
  );
}

// ── Main Screen ─────────────────────────────────────────────────────

export function IntegrationsScreen() {
  const { viewState, builder, refetch } = useIntegrationsData();
  const { user, loading: authLoading } = useAuthStore();
  const [connecting, setConnecting] = useState<string | null>(null);

  // LinkedIn URL state
  const [linkedinUrl, setLinkedinUrl] = useState(
    builder?.socialLinks?.linkedin ?? "",
  );
  const [showLinkedinInput, setShowLinkedinInput] = useState(false);

  const handleGitHubConnect = useCallback(() => {
    setConnecting("github");
    void (async () => {
      try {
        const { getAuth } = await import("firebase/auth");
        const currentUser = getAuth().currentUser;
        if (!currentUser) {
          toast.error("Please sign in to connect GitHub.");
          setConnecting(null);
          return;
        }
        const token = await currentUser.getIdToken();
        const res = await fetch("/api/github/connect", {
          headers: { Authorization: `Bearer ${token}` },
        });
        if (!res.ok) {
          const err = (await res.json().catch(() => ({}))) as {
            error?: string;
          };
          toast.error(
            err.error || "GitHub connection is not available right now.",
          );
          setConnecting(null);
          return;
        }
        const data = (await res.json()) as { url?: string };
        if (data.url) {
          window.location.href = data.url;
          return;
        }
        toast.error("Could not start GitHub connection. Please try again.");
        setConnecting(null);
      } catch (err) {
        console.error("GitHub connect failed:", err);
        toast.error("Something went wrong connecting to GitHub.");
        setConnecting(null);
      }
    })();
  }, []);

  const handleLinkedInSave = useCallback(async () => {
    if (!linkedinUrl.trim()) {
      return;
    }

    setConnecting("linkedin");
    try {
      const { getAuth } = await import("firebase/auth");
      const currentUser = getAuth().currentUser;
      if (!currentUser) {
        toast.error("Please sign in first.");
        setConnecting(null);
        return;
      }
      const token = await currentUser.getIdToken();
      const res = await fetch("/api/builder", {
        method: "PUT",
        headers: {
          Authorization: `Bearer ${token}`,
          "Content-Type": "application/json",
        },
        body: JSON.stringify({
          socialLinks: {
            ...builder?.socialLinks,
            linkedin: linkedinUrl.trim(),
          },
        }),
      });
      if (!res.ok) {
        toast.error("Failed to save LinkedIn URL.");
        setConnecting(null);
        return;
      }
      toast.success("LinkedIn linked.");
      setShowLinkedinInput(false);
      void refetch();
    } catch (err) {
      console.error("LinkedIn save failed:", err);
      toast.error("Something went wrong.");
    } finally {
      setConnecting(null);
    }
  }, [linkedinUrl, builder?.socialLinks, refetch]);

  // Auth check screens
  if (!authLoading && !user) {
    return (
      <div className="min-h-screen bg-[#080C16] flex items-center justify-center px-6">
        <div className="text-center">
          <h1 className="text-2xl font-bold text-[#EAEDF3]">
            Sign in required
          </h1>
          <p className="mt-3 text-sm text-[#8B8FA5]">
            You need to be signed in to connect accounts.
          </p>
          <Link
            href="/signin"
            className="mt-6 inline-block rounded-full bg-[#3B82F6] px-6 py-3 text-sm font-medium text-white"
          >
            Sign in
          </Link>
        </div>
      </div>
    );
  }

  if (viewState === "loading") {
    return (
      <div className="min-h-screen relative overflow-hidden">
        <div
          className="absolute inset-0 pointer-events-none"
          style={{
            background:
              "linear-gradient(160deg, #0D1120 0%, #080C16 50%, #0B0F1C 100%)",
          }}
        />
        <div className="relative z-10 max-w-xl mx-auto px-6 py-12 md:px-8 md:py-16">
          <div className="space-y-4">
            {[1, 2, 3].map((i) => (
              <div
                key={i}
                className="h-20 rounded-2xl animate-pulse"
                style={{ background: "rgba(255,255,255,0.03)" }}
              />
            ))}
          </div>
        </div>
      </div>
    );
  }

  if (viewState === "error" || viewState === "not-builder") {
    return (
      <div className="min-h-screen bg-[#080C16] flex items-center justify-center px-6">
        <div className="text-center">
          <h1 className="text-xl font-bold text-[#EAEDF3]">
            {viewState === "not-builder"
              ? "Complete onboarding first"
              : "Something went wrong"}
          </h1>
          <Link
            href="/dashboard"
            className="mt-4 inline-block text-sm text-[#3B82F6]"
          >
            Back to Dashboard
          </Link>
        </div>
      </div>
    );
  }

  const hasGithub = !!builder?.githubUsername && !!builder?.githubStats;
  const hasLinkedIn = !!builder?.socialLinks?.linkedin;
  const linkedInVanity = builder?.linkedinProfile?.vanityHandle;

  return (
    <div className="min-h-screen relative overflow-hidden">
      {/* Background gradient */}
      <div
        className="absolute inset-0 pointer-events-none"
        style={{
          background:
            "linear-gradient(160deg, #0D1120 0%, #080C16 50%, #0B0F1C 100%)",
        }}
      />

      {/* Radial glows */}
      <div
        className="absolute w-[600px] h-[400px] rounded-full opacity-40 pointer-events-none"
        style={{
          left: 100,
          top: 50,
          background:
            "radial-gradient(ellipse at center, rgba(59,130,246,0.08) 0%, transparent 70%)",
        }}
      />
      <div
        className="absolute w-[500px] h-[350px] rounded-full opacity-30 pointer-events-none"
        style={{
          right: 50,
          top: 350,
          background:
            "radial-gradient(ellipse at center, rgba(99,102,241,0.06) 0%, transparent 70%)",
        }}
      />

      {/* Main content */}
      <div className="relative z-10 max-w-xl mx-auto px-6 py-12 md:px-8 md:py-16">
        {/* Header */}
        <m.div
          initial={{ opacity: 0, y: -10 }}
          animate={{ opacity: 1, y: 0 }}
          className="mb-10"
        >
          <h1 className="text-2xl font-bold text-[#EAEDF3] tracking-tight">
            Connected Accounts
          </h1>
          <p className="mt-2 text-sm text-[#5C6078]">
            Link your tools to auto-populate your builder page.
          </p>
        </m.div>

        {/* Sections */}
        <div className="space-y-8">
          {/* Developer Tools */}
          <SectionGroup title="Developer Tools">
            <IntegrationRow
              icon={<IconBrandGithub size={20} className="text-white" />}
              iconBg="rgba(255,255,255,0.1)"
              name="GitHub"
              description="Sync repos, languages, and commit activity"
              connected={hasGithub}
              detail={hasGithub ? `@${builder?.githubUsername}` : undefined}
              onConnect={handleGitHubConnect}
              connecting={connecting === "github"}
            />
            <IntegrationRow
              icon={<IconBrandFigma size={20} className="text-[#F24E1E]" />}
              iconBg="rgba(242,78,30,0.1)"
              name="Figma"
              description="Showcase design work and prototypes"
              connected={false}
              comingSoon
            />
          </SectionGroup>

          {/* Professional */}
          <SectionGroup title="Professional">
            {showLinkedinInput ? (
              <div className="py-4 px-1">
                <div className="flex items-center gap-3 mb-3">
                  <div
                    className="shrink-0 w-10 h-10 rounded-xl flex items-center justify-center"
                    style={{ background: "rgba(10,102,194,0.15)" }}
                  >
                    <IconBrandLinkedin size={20} className="text-[#0a66c2]" />
                  </div>
                  <div>
                    <p className="text-sm font-medium text-[#EAEDF3]">
                      LinkedIn
                    </p>
                    <p className="text-xs text-[#5C6078]">
                      Paste your profile URL
                    </p>
                  </div>
                </div>
                <div className="flex gap-2">
                  <input
                    type="url"
                    value={linkedinUrl}
                    onChange={(e) => setLinkedinUrl(e.target.value)}
                    placeholder="https://linkedin.com/in/your-handle"
                    className="flex-1 h-10 rounded-xl border bg-transparent px-4 text-sm text-[#EAEDF3] placeholder:text-[#5C6078] outline-none transition-colors"
                    style={{
                      borderColor: "rgba(255,255,255,0.08)",
                      background: "rgba(255,255,255,0.02)",
                    }}
                  />
                  <button
                    onClick={() => void handleLinkedInSave()}
                    disabled={!linkedinUrl.trim() || connecting === "linkedin"}
                    className="shrink-0 h-10 px-5 rounded-xl bg-[#3B82F6] text-sm font-medium text-white disabled:opacity-40 transition-opacity"
                  >
                    {connecting === "linkedin" ? "Saving..." : "Save"}
                  </button>
                </div>
              </div>
            ) : (
              <IntegrationRow
                icon={
                  <IconBrandLinkedin size={20} className="text-[#0a66c2]" />
                }
                iconBg="rgba(10,102,194,0.15)"
                name="LinkedIn"
                description="Link your professional profile"
                connected={hasLinkedIn}
                detail={
                  hasLinkedIn
                    ? linkedInVanity
                      ? `@${linkedInVanity}`
                      : "Profile linked"
                    : undefined
                }
                onConnect={() => setShowLinkedinInput(true)}
              />
            )}
          </SectionGroup>

          {/* Communication */}
          <SectionGroup title="Communication">
            <IntegrationRow
              icon={<IconBrandSlack size={20} className="text-[#E01E5A]" />}
              iconBg="rgba(224,30,90,0.1)"
              name="Slack"
              description="Get notifications when sponsors reach out"
              connected={false}
              comingSoon
            />
          </SectionGroup>
        </div>

        {/* View page link */}
        {builder?.handle && (
          <m.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            transition={{ delay: 0.3 }}
            className="mt-12 text-center"
          >
            <Link
              href={`/b/${builder.handle}`}
              className="text-sm text-[#3B82F6] hover:text-[#3B82F6]/80 transition-colors"
            >
              View your builder page &rarr;
            </Link>
          </m.div>
        )}
      </div>
    </div>
  );
}
