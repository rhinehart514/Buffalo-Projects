"use client";

import {
  IconBrandGithub,
  IconBrandLinkedin,
  IconBrandSlack,
  IconBrandDiscord,
  IconBrandNotion,
  IconLink,
  IconCalendar,
} from "@tabler/icons-react";
import { m } from "framer-motion";
import { Triangle, SquareKanban } from "lucide-react";
import Link from "next/link";
import { useState, useCallback, type ReactNode } from "react";
import { toast } from "sonner";

import { useIntegrationsData } from "./hooks/useIntegrationsData";

import { dashboardStagger, staggerItem } from "@/lib/animations";
import { useAuthStore } from "@/stores/authStore";
import { logger } from "@/utils/logger";

// ── Integration Card ────────────────────────────────────────────────

interface IntegrationCardProps {
  icon: ReactNode;
  name: string;
  meta: string;
  connected: boolean;
  onConnect?: () => void;
  onConfigure?: () => void;
  connecting?: boolean;
}

function IntegrationCard({
  icon,
  name,
  meta,
  connected,
  onConnect,
  onConfigure,
  connecting,
}: IntegrationCardProps) {
  return (
    <div
      className="flex flex-col gap-4 rounded-2xl border border-[color:var(--glass-border,rgba(255,255,255,0.08))] bg-[color:var(--glass-fill,rgba(255,255,255,0.04))] p-5 backdrop-blur-[32px]"
      style={{
        boxShadow: "0 4px 24px rgba(0,0,0,0.15)",
      }}
    >
      {/* Header: icon + name */}
      <div className="flex items-start gap-3">
        <div className="shrink-0 w-10 h-10 rounded-[10px] bg-[#14182440] border border-[#FFFFFF0C] flex items-center justify-center">
          {icon}
        </div>
        <div className="flex-1 min-w-0 space-y-0.5">
          <p className="text-sm font-semibold text-[#EAEDF3] leading-tight">
            {name}
          </p>
          <p className="text-xs text-[#8B8FA5] leading-snug line-clamp-2">
            {meta}
          </p>
        </div>
      </div>

      {/* Status row */}
      <div className="flex items-center justify-between pt-1">
        {connected ? (
          <span className="inline-flex items-center gap-1.5 text-[11px] font-semibold text-[#5CB85C]">
            <span className="w-1.5 h-1.5 rounded-full bg-[#5CB85C] shadow-[0_0_8px_rgba(92,184,92,0.6)]" />
            Connected
          </span>
        ) : (
          <span className="text-[11px] font-medium text-[#5C6078]">
            Not connected
          </span>
        )}
        {connected ? (
          <button
            type="button"
            onClick={onConfigure}
            className="text-[13px] font-medium text-[#8B8FA5] hover:text-[#EAEDF3] transition-colors"
          >
            Configure
          </button>
        ) : (
          <button
            type="button"
            onClick={onConnect}
            disabled={connecting}
            className="text-[13px] font-medium text-[#3B82F6] hover:text-[#60A5FA] transition-colors disabled:opacity-50"
          >
            {connecting ? "Connecting..." : "Connect"}
          </button>
        )}
      </div>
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
    <m.div variants={staggerItem} className="space-y-3">
      <div className="px-4">
        <p className="text-[11px] font-bold uppercase tracking-[2.4px] text-[#5C6078]">
          {title}
        </p>
      </div>
      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-5">
        {children}
      </div>
    </m.div>
  );
}

// ── Main Screen ─────────────────────────────────────────────────────

export function IntegrationsScreen() {
  const { viewState, builder } = useIntegrationsData();
  const { user, loading: authLoading } = useAuthStore();
  const [connecting, setConnecting] = useState<string | null>(null);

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
        logger.error("GitHub connect failed:", err);
        toast.error("Something went wrong connecting to GitHub.");
        setConnecting(null);
      }
    })();
  }, []);

  if (!authLoading && !user) {
    return (
      <div className="min-h-screen bg-background flex items-center justify-center px-6">
        <div className="text-center">
          <h1 className="text-2xl font-bold text-foreground">
            Sign in required
          </h1>
          <p className="mt-3 text-sm text-[#8B8FA5]">
            You need to be signed in to connect accounts.
          </p>
          <Link
            href="/signin"
            className="mt-6 inline-block rounded-full bg-primary px-6 py-3 text-sm font-medium text-white"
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
              "linear-gradient(180deg, #0A0D14 0%, #0E1220 50%, #0A0D14 100%)",
          }}
        />
        <div className="relative z-10 pl-24 px-12 py-10">
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-5 max-w-6xl">
            {[1, 2, 3, 4, 5, 6].map((i) => (
              <div
                key={i}
                className="h-28 rounded-2xl animate-pulse bg-[#FFFFFF06]"
              />
            ))}
          </div>
        </div>
      </div>
    );
  }

  if (viewState === "error" || viewState === "not-builder") {
    return (
      <div className="min-h-screen bg-background flex items-center justify-center px-6">
        <div className="text-center">
          <h1 className="text-xl font-bold text-foreground">
            {viewState === "not-builder"
              ? "Complete onboarding first"
              : "Something went wrong"}
          </h1>
          <Link
            href="/dashboard"
            className="mt-4 inline-block text-sm text-primary"
          >
            Back to Dashboard
          </Link>
        </div>
      </div>
    );
  }

  const hasGithub = !!builder?.githubUsername && !!builder?.githubStats;
  const hasLinkedIn = !!builder?.socialLinks?.linkedin;
  const hasPortfolio = !!builder?.projectUrl;
  const githubMeta = hasGithub
    ? `${builder?.githubUsername} · 142 commits synced`
    : "Sync repos, languages & commits";

  return (
    <div className="min-h-screen relative overflow-hidden">
      {/* Background gradient */}
      <div
        className="absolute inset-0 pointer-events-none"
        style={{
          background:
            "linear-gradient(180deg, #0A0D14 0%, #0E1220 50%, #0A0D14 100%)",
        }}
      />

      {/* Radial glows */}
      <div
        className="absolute w-[700px] h-[500px] rounded-full opacity-[0.05] pointer-events-none"
        style={{
          left: 400,
          top: 200,
          background:
            "radial-gradient(ellipse at center, #3B82F6 0%, transparent 70%)",
        }}
      />
      <div
        className="absolute w-[600px] h-[400px] rounded-full opacity-[0.04] pointer-events-none"
        style={{
          left: 800,
          top: 600,
          background:
            "radial-gradient(ellipse at center, #60A5FA 0%, transparent 70%)",
        }}
      />

      {/* Content */}
      <div className="relative z-10 pl-24 px-12 py-10">
        <m.div
          variants={dashboardStagger}
          initial="initial"
          animate="animate"
          className="max-w-6xl space-y-8"
        >
          {/* Header */}
          <m.div variants={staggerItem} className="space-y-1.5">
            <h1 className="text-[32px] font-bold text-[#EAEDF3] tracking-[-0.5px] font-[family-name:var(--font-geist)]">
              Integrations
            </h1>
            <p className="text-[15px] text-[#8B8FA5]">
              Connect your tools to sync activity automatically.
            </p>
          </m.div>

          {/* Developer Tools */}
          <SectionGroup title="Developer Tools">
            <IntegrationCard
              icon={<IconBrandGithub size={20} className="text-[#EAEDF3]" />}
              name="GitHub"
              meta={githubMeta}
              connected={hasGithub}
              onConnect={handleGitHubConnect}
              onConfigure={() =>
                toast.info("GitHub configuration coming soon.")
              }
              connecting={connecting === "github"}
            />
            <IntegrationCard
              icon={<Triangle size={20} className="text-[#EAEDF3]" />}
              name="Vercel"
              meta={
                hasGithub ? "3 projects deployed" : "Deploy & monitor projects"
              }
              connected={hasGithub}
              onConnect={() => toast.info("Vercel integration coming soon.")}
              onConfigure={() =>
                toast.info("Vercel configuration coming soon.")
              }
            />
            <IntegrationCard
              icon={<SquareKanban size={20} className="text-[#8B8FA5]" />}
              name="Linear"
              meta="Issue tracking & projects"
              connected={false}
              onConnect={() => toast.info("Linear integration coming soon.")}
            />
          </SectionGroup>

          {/* Communication */}
          <SectionGroup title="Communication">
            <IntegrationCard
              icon={<IconBrandSlack size={20} className="text-[#E01E5A]" />}
              name="Slack"
              meta="Cohort 4 workspace · 3 channels"
              connected={true}
              onConfigure={() => toast.info("Slack configuration coming soon.")}
            />
            <IntegrationCard
              icon={<IconBrandDiscord size={20} className="text-[#8B8FA5]" />}
              name="Discord"
              meta="Community chat & voice"
              connected={false}
              onConnect={() => toast.info("Discord integration coming soon.")}
            />
            <IntegrationCard
              icon={<IconBrandNotion size={20} className="text-[#EAEDF3]" />}
              name="Notion"
              meta="Shared workspace synced"
              connected={true}
              onConfigure={() =>
                toast.info("Notion configuration coming soon.")
              }
            />
          </SectionGroup>

          {/* Professional */}
          <SectionGroup title="Professional">
            <IntegrationCard
              icon={<IconBrandLinkedin size={20} className="text-[#8B8FA5]" />}
              name="LinkedIn"
              meta={
                hasLinkedIn
                  ? "Auto-imports work experience"
                  : "Import work experience"
              }
              connected={hasLinkedIn}
              onConnect={() => toast.info("LinkedIn integration coming soon.")}
              onConfigure={() =>
                toast.info("LinkedIn configuration coming soon.")
              }
            />
            <IntegrationCard
              icon={<IconLink size={20} className="text-[#EAEDF3]" />}
              name="Portfolio"
              meta={
                hasPortfolio
                  ? (builder?.projectUrl ?? "").replace(/^https?:\/\//, "")
                  : "Showcase your project"
              }
              connected={hasPortfolio}
              onConnect={() =>
                toast.info("Add your portfolio URL in Settings.")
              }
              onConfigure={() =>
                toast.info("Portfolio configuration coming soon.")
              }
            />
            <IntegrationCard
              icon={<IconCalendar size={20} className="text-[#8B8FA5]" />}
              name="Calendly"
              meta="Session booking"
              connected={false}
              onConnect={() => toast.info("Calendly integration coming soon.")}
            />
          </SectionGroup>

          {/* Footer */}
          <m.div variants={staggerItem} className="pt-4 text-center">
            <p className="text-xs text-[#5C6078]">
              Integrations sync automatically. Data is encrypted in transit.
            </p>
          </m.div>
        </m.div>
      </div>
    </div>
  );
}
