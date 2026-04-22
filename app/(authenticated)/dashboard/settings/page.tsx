"use client";

import { m } from "framer-motion";
import {
  User,
  IdCard,
  Bell,
  Lock,
  Plug,
  CreditCard,
  Settings2,
  type LucideIcon,
} from "lucide-react";
import Link from "next/link";
import { useSearchParams } from "next/navigation";
import type React from "react";
import { useCallback, useEffect, useState } from "react";
import { toast } from "sonner";

import { dashboardStagger, staggerItem } from "@/lib/animations";
import { useAuthStore } from "@/stores/authStore";
import type { Builder } from "@/types/accelerator";
import { logger } from "@/utils/logger";

// ── Helpers ──────────────────────────────────────────────────────────

async function getIdToken(): Promise<string | null> {
  const { getAuth } = await import("firebase/auth");
  const currentUser = getAuth().currentUser;
  if (!currentUser) {
    return null;
  }
  return currentUser.getIdToken();
}

// ── Settings nav tabs ───────────────────────────────────────────────

type SettingsTab =
  | "account"
  | "profile"
  | "notifications"
  | "privacy"
  | "integrations"
  | "billing"
  | "advanced";

const NAV_ITEMS: { key: SettingsTab; label: string; icon: LucideIcon }[] = [
  { key: "account", label: "Account", icon: User },
  { key: "profile", label: "Profile", icon: IdCard },
  { key: "notifications", label: "Notifications", icon: Bell },
  { key: "privacy", label: "Privacy", icon: Lock },
  { key: "integrations", label: "Integrations", icon: Plug },
  { key: "billing", label: "Billing", icon: CreditCard },
  { key: "advanced", label: "Advanced", icon: Settings2 },
];

// ── Toggle Setting ──────────────────────────────────────────────────

function ToggleSetting({
  label,
  description,
  checked,
  onChange,
}: {
  label: string;
  description: string;
  checked: boolean;
  onChange: (v: boolean) => void;
}) {
  return (
    <div className="flex items-center justify-between py-3.5">
      <div className="space-y-0.5 pr-6 min-w-0 flex-1">
        <p className="text-sm font-medium text-[#EAEDF3]">{label}</p>
        <p className="text-xs text-[#8B8FA5]">{description}</p>
      </div>
      <button
        type="button"
        role="switch"
        aria-checked={checked}
        onClick={() => onChange(!checked)}
        className={`relative inline-flex h-7 w-12 shrink-0 cursor-pointer rounded-full transition-colors ${
          checked
            ? "bg-[#3B82F6] shadow-[0_0_12px_rgba(59,130,246,0.35)]"
            : "bg-[#FFFFFF14]"
        }`}
      >
        <span
          className={`pointer-events-none inline-block h-[22px] w-[22px] rounded-full bg-white shadow-sm transition-transform ${
            checked
              ? "translate-x-[23px] translate-y-[3px]"
              : "translate-x-[3px] translate-y-[3px]"
          }`}
        />
      </button>
    </div>
  );
}

// ── Glass Section Card ──────────────────────────────────────────────

function SectionCard({
  title,
  description,
  danger,
  children,
}: {
  title: string;
  description: string;
  danger?: boolean;
  children: React.ReactNode;
}) {
  return (
    <div
      className={`rounded-2xl p-5 space-y-4 backdrop-blur-[32px] ${
        danger
          ? "border border-[#E85D5D]/40 bg-[#E85D5D]/[0.04]"
          : "border border-[#FFFFFF12] bg-[#FFFFFF08]"
      }`}
      style={{
        boxShadow: "0 4px 24px rgba(0,0,0,0.15)",
      }}
    >
      <div className="space-y-1">
        <h3
          className={`text-base font-semibold ${
            danger ? "text-[#E85D5D]" : "text-[#EAEDF3]"
          }`}
        >
          {title}
        </h3>
        <p className="text-[13px] text-[#8B8FA5]">{description}</p>
      </div>
      {children}
    </div>
  );
}

// ── Labeled Input ───────────────────────────────────────────────────

function LabeledInput({
  label,
  id,
  value,
  onChange,
  placeholder,
  type = "text",
  disabled,
}: {
  label: string;
  id: string;
  value: string;
  onChange?: (v: string) => void;
  placeholder?: string;
  type?: string;
  disabled?: boolean;
}) {
  return (
    <div className="flex-1 space-y-1.5 min-w-0">
      <label htmlFor={id} className="text-[12px] font-medium text-[#8B8FA5]">
        {label}
      </label>
      <div className="flex items-center h-11 rounded-xl border border-[#FFFFFF14] bg-[#FFFFFF06] px-4">
        <input
          id={id}
          type={type}
          value={value}
          onChange={(e) => onChange?.(e.target.value)}
          placeholder={placeholder}
          disabled={disabled}
          className="flex-1 bg-transparent text-sm text-[#EAEDF3] placeholder:text-[#5C6078] outline-none disabled:opacity-60"
        />
      </div>
    </div>
  );
}

// ── Main Page ────────────────────────────────────────────────────────

export default function SettingsPage() {
  const { user } = useAuthStore();
  const searchParams = useSearchParams();
  const [activeTab, setActiveTab] = useState<SettingsTab>("account");

  useEffect(() => {
    const github = searchParams.get("github");
    if (github === "connected") {
      toast.success("GitHub connected! Your tags and activity will auto-sync.");
    } else if (github === "error") {
      const reason = searchParams.get("reason") || "unknown";
      toast.error(`GitHub connection failed: ${reason.replace(/_/g, " ")}`);
    }
  }, [searchParams]);

  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [originalBuilder, setOriginalBuilder] = useState<Builder | null>(null);

  // Profile fields
  const [handle, setHandle] = useState("");
  const [displayName, setDisplayName] = useState("");
  const [avatarUrl, setAvatarUrl] = useState("");

  // Preferences
  const [darkMode, setDarkMode] = useState(true);
  const [reducedMotion, setReducedMotion] = useState(false);
  const [soundEffects, setSoundEffects] = useState(true);
  const [compactDensity, setCompactDensity] = useState(false);

  // Security
  const [twoFactor, setTwoFactor] = useState(true);

  // Privacy / notifications (persisted)
  const [profilePublic, setProfilePublic] = useState(true);
  const [opportunityAlerts, setOpportunityAlerts] = useState(true);
  const [sessionReminders, setSessionReminders] = useState(true);

  const populateForm = useCallback((b: Builder) => {
    setHandle(b.handle ?? "");
    setDisplayName(b.name ?? "");
    setAvatarUrl(b.avatarUrl ?? "");
    setProfilePublic(b.profilePublic ?? true);
  }, []);

  useEffect(() => {
    if (!user) {
      return;
    }
    const controller = new AbortController();

    void (async () => {
      try {
        const token = await getIdToken();
        if (!token) {
          return;
        }

        const res = await fetch("/api/builder", {
          headers: { Authorization: `Bearer ${token}` },
          signal: controller.signal,
        });

        if (!res.ok) {
          toast.error("Failed to load your profile.");
          setLoading(false);
          return;
        }

        const data = (await res.json()) as { builder: Builder | null };
        if (data.builder) {
          setOriginalBuilder(data.builder);
          populateForm(data.builder);
        }
      } catch (err) {
        if ((err as Error).name !== "AbortError") {
          toast.error("Failed to load your profile.");
        }
      } finally {
        setLoading(false);
      }
    })();

    return () => controller.abort();
  }, [user, populateForm]);

  const handleSave = async () => {
    setSaving(true);

    try {
      const token = await getIdToken();
      if (!token) {
        toast.error("Not authenticated.");
        setSaving(false);
        return;
      }

      const payload: Record<string, unknown> = {
        handle: handle.trim(),
        name: displayName.trim(),
        avatarUrl: avatarUrl.trim(),
        profilePublic,
      };

      const res = await fetch("/api/builder", {
        method: "PUT",
        headers: {
          Authorization: `Bearer ${token}`,
          "Content-Type": "application/json",
        },
        body: JSON.stringify(payload),
      });

      if (res.status === 409) {
        toast.error("That handle is already taken. Choose another.");
        setSaving(false);
        return;
      }

      if (!res.ok) {
        const data = (await res.json().catch(() => ({}))) as {
          error?: string;
        };
        toast.error(data.error ?? "Failed to save changes.");
        setSaving(false);
        return;
      }

      const data = (await res.json()) as { builder: Builder };
      if (data.builder) {
        setOriginalBuilder(data.builder);
        populateForm(data.builder);
      }
      toast.success("Settings saved.");
    } catch (err) {
      logger.error("Failed to save:", err);
      toast.error("Something went wrong. Try again.");
    } finally {
      setSaving(false);
    }
  };

  // ── Loading state ─────────────────────────────────────────────────

  if (loading) {
    return (
      <div className="flex items-center justify-center py-32">
        <div
          role="status"
          aria-label="Loading settings"
          className="h-6 w-6 animate-spin rounded-full border-2 border-foreground/20 border-t-primary"
        />
      </div>
    );
  }

  if (!originalBuilder) {
    return (
      <div className="flex items-center justify-center py-32">
        <div className="text-center">
          <p className="text-sm text-[#8B8FA5]">
            No builder profile found.{" "}
            <Link
              href="/dashboard"
              className="text-[#3B82F6] hover:text-[#60A5FA] transition-colors"
            >
              Go to dashboard
            </Link>{" "}
            to create one.
          </p>
        </div>
      </div>
    );
  }

  // ── Render ────────────────────────────────────────────────────────

  return (
    <div className="min-h-screen relative overflow-hidden">
      {/* Background */}
      <div
        className="absolute inset-0 pointer-events-none"
        style={{
          background:
            "linear-gradient(160deg, #0D1120 0%, #080C16 50%, #0B0F1C 100%)",
        }}
      />

      {/* Radial glows */}
      <div
        className="absolute w-[600px] h-[500px] rounded-full opacity-50 pointer-events-none"
        style={{
          left: 20,
          top: 60,
          background:
            "radial-gradient(ellipse at center, rgba(59,130,246,0.09) 0%, transparent 70%)",
        }}
      />
      <div
        className="absolute w-[700px] h-[500px] rounded-full opacity-40 pointer-events-none"
        style={{
          left: 500,
          top: 20,
          background:
            "radial-gradient(ellipse at center, rgba(99,102,241,0.06) 0%, transparent 70%)",
        }}
      />
      <div
        className="absolute w-[600px] h-[500px] rounded-full opacity-[0.35] pointer-events-none"
        style={{
          left: 600,
          top: 450,
          background:
            "radial-gradient(ellipse at center, rgba(59,130,246,0.07) 0%, transparent 70%)",
        }}
      />

      {/* Content */}
      <div className="relative z-10 pl-24 px-12 py-10">
        <m.div
          variants={dashboardStagger}
          initial="initial"
          animate="animate"
          className="space-y-8"
        >
          {/* Header */}
          <m.div variants={staggerItem} className="space-y-1.5">
            <h1 className="text-[40px] font-bold text-[#EAEDF3] tracking-tight leading-tight font-[family-name:var(--font-geist)]">
              Settings
            </h1>
            <p className="text-[15px] text-[#8B8FA5]">
              Manage your profile, notifications, and integrations
            </p>
          </m.div>

          {/* Divider */}
          <div
            className="h-px w-full"
            style={{
              background:
                "linear-gradient(90deg, transparent 0%, rgba(255,255,255,0.04) 30%, rgba(255,255,255,0.04) 70%, transparent 100%)",
            }}
          />

          {/* Body: 2-column */}
          <m.div variants={staggerItem} className="flex gap-8">
            {/* Left Nav (240 wide) */}
            <nav className="w-[240px] shrink-0 rounded-2xl border border-[#FFFFFF12] bg-[#FFFFFF08] p-3 space-y-1 backdrop-blur-[32px] self-start">
              {NAV_ITEMS.map((item) => {
                const Icon = item.icon;
                const isActive = activeTab === item.key;
                return (
                  <button
                    key={item.key}
                    onClick={() => setActiveTab(item.key)}
                    className={`flex items-center gap-2.5 w-full h-9 rounded-lg px-3 text-[13px] font-medium transition-colors ${
                      isActive
                        ? "bg-[#3B82F612] text-[#3B82F6]"
                        : "text-[#8B8FA5] hover:text-[#EAEDF3] hover:bg-[#FFFFFF06]"
                    }`}
                  >
                    <Icon
                      size={16}
                      className={isActive ? "text-[#3B82F6]" : "text-[#8B8FA5]"}
                    />
                    {item.label}
                  </button>
                );
              })}
            </nav>

            {/* Right Panel */}
            <div className="flex-1 space-y-4 min-w-0">
              {activeTab === "account" && (
                <>
                  {/* Profile Info */}
                  <SectionCard
                    title="Profile Info"
                    description="Your public-facing identity across the platform."
                  >
                    {/* Avatar row */}
                    <div className="flex items-center gap-4">
                      <div className="w-16 h-16 rounded-full bg-[#141824] border border-[#FFFFFF1A] overflow-hidden shrink-0 flex items-center justify-center">
                        {avatarUrl ? (
                          <img
                            src={avatarUrl}
                            alt=""
                            className="w-full h-full object-cover"
                          />
                        ) : (
                          <User size={24} className="text-[#5C6078]" />
                        )}
                      </div>
                      <div className="flex-1 min-w-0">
                        <p className="text-sm font-medium text-[#EAEDF3]">
                          Profile photo
                        </p>
                        <p className="text-xs text-[#8B8FA5]">
                          PNG or JPG, up to 4MB.
                        </p>
                      </div>
                      <div className="flex items-center gap-2">
                        <button
                          type="button"
                          className="h-9 rounded-lg border border-[#FFFFFF14] bg-[#FFFFFF06] px-4 text-xs font-medium text-[#EAEDF3] hover:bg-[#FFFFFF0A] transition-colors"
                        >
                          Upload
                        </button>
                        <button
                          type="button"
                          onClick={() => setAvatarUrl("")}
                          className="h-9 rounded-lg px-4 text-xs font-medium text-[#8B8FA5] hover:text-[#EAEDF3] transition-colors"
                        >
                          Remove
                        </button>
                      </div>
                    </div>

                    {/* Name + Handle */}
                    <div className="flex gap-4">
                      <LabeledInput
                        label="Display name"
                        id="settings-name"
                        value={displayName}
                        onChange={setDisplayName}
                        placeholder="Laney Fraass"
                      />
                      <LabeledInput
                        label="Handle"
                        id="settings-handle"
                        value={handle}
                        onChange={setHandle}
                        placeholder="@laney"
                      />
                    </div>

                    {/* Email */}
                    <LabeledInput
                      label="Email address"
                      id="settings-email"
                      value={user?.email ?? ""}
                      disabled
                    />
                  </SectionCard>

                  {/* Preferences */}
                  <SectionCard
                    title="Preferences"
                    description="Tune the look, feel, and motion of your workspace."
                  >
                    <div className="divide-y divide-[#FFFFFF0A] -my-3.5">
                      <ToggleSetting
                        label="Dark mode"
                        description="Use the dark glass theme across the app."
                        checked={darkMode}
                        onChange={setDarkMode}
                      />
                      <ToggleSetting
                        label="Reduced motion"
                        description="Minimize transitions and animations."
                        checked={reducedMotion}
                        onChange={setReducedMotion}
                      />
                      <ToggleSetting
                        label="Sound effects"
                        description="Play subtle audio cues for key actions."
                        checked={soundEffects}
                        onChange={setSoundEffects}
                      />
                      <ToggleSetting
                        label="Compact density"
                        description="Tighten spacing for power-user views."
                        checked={compactDensity}
                        onChange={setCompactDensity}
                      />
                    </div>
                  </SectionCard>

                  {/* Security */}
                  <SectionCard
                    title="Security"
                    description="Protect your account with strong credentials and 2FA."
                  >
                    <div className="flex items-center justify-between py-3.5 border-b border-[#FFFFFF0A]">
                      <div className="space-y-0.5 min-w-0 flex-1 pr-6">
                        <p className="text-sm font-medium text-[#EAEDF3]">
                          Change password
                        </p>
                        <p className="text-xs text-[#8B8FA5]">
                          Rotate your password regularly for best security.
                        </p>
                      </div>
                      <button
                        type="button"
                        className="h-9 rounded-lg border border-[#FFFFFF14] bg-[#FFFFFF06] px-4 text-xs font-medium text-[#EAEDF3] hover:bg-[#FFFFFF0A] transition-colors"
                      >
                        Update
                      </button>
                    </div>
                    <div className="-mt-4">
                      <ToggleSetting
                        label="Two-factor authentication"
                        description="Require a code from your authenticator app on sign-in."
                        checked={twoFactor}
                        onChange={setTwoFactor}
                      />
                    </div>
                  </SectionCard>

                  {/* Save bar */}
                  <div className="flex items-center justify-end gap-3 pt-2">
                    <button
                      type="button"
                      onClick={() => {
                        if (originalBuilder) {
                          populateForm(originalBuilder);
                        }
                      }}
                      className="h-10 rounded-xl border border-[#FFFFFF0A] px-6 text-sm font-medium text-[#8B8FA5] hover:text-[#EAEDF3] transition-colors"
                    >
                      Cancel
                    </button>
                    <button
                      type="button"
                      onClick={() => void handleSave()}
                      disabled={saving}
                      className="h-10 rounded-xl bg-[#EAEDF3] px-6 text-sm font-medium text-[#0A0D14] hover:bg-white transition-colors disabled:opacity-50 shadow-[0_2px_12px_rgba(59,130,246,0.08)]"
                    >
                      {saving ? "Saving..." : "Save changes"}
                    </button>
                  </div>

                  {/* Danger Zone */}
                  <SectionCard
                    title="Danger zone"
                    description="These actions are permanent and cannot be undone."
                    danger
                  >
                    <div className="flex items-center justify-between pt-2">
                      <div className="space-y-0.5 min-w-0 flex-1 pr-6">
                        <p className="text-sm font-medium text-[#EAEDF3]">
                          Delete account
                        </p>
                        <p className="text-xs text-[#8B8FA5]">
                          Permanently remove your account, projects, and
                          history.
                        </p>
                      </div>
                      <button
                        type="button"
                        className="h-9 rounded-lg border border-[#E85D5D]/30 bg-[#E85D5D]/[0.08] px-4 text-xs font-medium text-[#E85D5D] hover:bg-[#E85D5D]/15 transition-colors"
                      >
                        Delete account
                      </button>
                    </div>
                  </SectionCard>
                </>
              )}

              {activeTab === "profile" && (
                <SectionCard
                  title="Profile"
                  description="Edit your public builder profile."
                >
                  <p className="text-sm text-[#8B8FA5]">
                    Manage your bio, skills, and project details on your profile
                    page.
                  </p>
                  <Link
                    href={
                      originalBuilder.handle
                        ? `/b/${originalBuilder.handle}/edit`
                        : "/dashboard"
                    }
                    className="inline-flex items-center gap-2 h-9 rounded-lg border border-[#FFFFFF14] bg-[#FFFFFF06] px-4 text-xs font-medium text-[#EAEDF3] hover:bg-[#FFFFFF0A] transition-colors"
                  >
                    Edit profile →
                  </Link>
                </SectionCard>
              )}

              {activeTab === "notifications" && (
                <SectionCard
                  title="Notifications"
                  description="Choose what to hear about and how."
                >
                  <div className="divide-y divide-[#FFFFFF0A] -my-3.5">
                    <ToggleSetting
                      label="Opportunity alerts"
                      description="Get notified when new roles match your skills."
                      checked={opportunityAlerts}
                      onChange={setOpportunityAlerts}
                    />
                    <ToggleSetting
                      label="Session reminders"
                      description="Receive reminders for upcoming cohort sessions."
                      checked={sessionReminders}
                      onChange={setSessionReminders}
                    />
                  </div>
                </SectionCard>
              )}

              {activeTab === "privacy" && (
                <SectionCard
                  title="Privacy"
                  description="Control what others can see."
                >
                  <div className="-my-3.5">
                    <ToggleSetting
                      label="Public profile"
                      description="When off, your project page is hidden from the public directory."
                      checked={profilePublic}
                      onChange={setProfilePublic}
                    />
                  </div>
                </SectionCard>
              )}

              {activeTab === "integrations" && (
                <SectionCard
                  title="Integrations"
                  description="Connect your tools to sync activity automatically."
                >
                  <p className="text-sm text-[#8B8FA5]">
                    Manage your connected accounts on the Integrations page.
                  </p>
                  <Link
                    href="/dashboard/integrations"
                    className="inline-flex items-center gap-2 h-9 rounded-lg border border-[#FFFFFF14] bg-[#FFFFFF06] px-4 text-xs font-medium text-[#EAEDF3] hover:bg-[#FFFFFF0A] transition-colors"
                  >
                    Go to Integrations →
                  </Link>
                </SectionCard>
              )}

              {activeTab === "billing" && (
                <SectionCard
                  title="Billing"
                  description="Manage your subscription and payment method."
                >
                  <p className="text-sm text-[#8B8FA5]">
                    Billing is handled automatically for Cohort 4 members.
                  </p>
                </SectionCard>
              )}

              {activeTab === "advanced" && (
                <SectionCard
                  title="Advanced"
                  description="Developer settings and API access."
                >
                  <p className="text-sm text-[#8B8FA5]">
                    Generate and manage API keys for external tools.
                  </p>
                </SectionCard>
              )}
            </div>
          </m.div>
        </m.div>
      </div>
    </div>
  );
}
