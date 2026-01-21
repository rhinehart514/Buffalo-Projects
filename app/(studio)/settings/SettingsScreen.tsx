"use client";
/* eslint-disable @typescript-eslint/require-await */

import { m } from "framer-motion";
import Link from "next/link";
import { useSearchParams } from "next/navigation";
import { useState, useEffect } from "react";
import { toast } from "sonner";

import { ProfileAccountDanger } from "../profile/components/ProfileAccountDanger";
import { ProfilePreferences } from "../profile/components/ProfilePreferences";

import {
  Button,
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
  Input,
  Label,
} from "@/components/unified";
import {
  ArrowLeft,
  User,
  Shield,
  Bell,
  Lock,
  UserCheck,
  Loader2,
  CheckCircle2,
  Mail,
} from "@/icons";
import { cn } from "@/lib/utils";
import { useAuthStore } from "@/stores/authStore";
import type { EducatorVerification } from "@/types";

type SettingsSection =
  | "profile"
  | "account"
  | "notifications"
  | "privacy"
  | "educator";

export function SettingsScreen() {
  const { user } = useAuthStore();
  const searchParams = useSearchParams();
  const [activeSection, setActiveSection] =
    useState<SettingsSection>("profile");
  const [emailNotifications, setEmailNotifications] = useState(true);
  const [mentorMode, setMentorMode] = useState(false);
  const [saving, setSaving] = useState(false);
  const [mentorSaving, setMentorSaving] = useState(false);

  // Educator verification state
  const [eduEmail, setEduEmail] = useState("");
  const [verificationCode, setVerificationCode] = useState("");
  const [verification, setVerification] = useState<EducatorVerification | null>(
    null,
  );
  const [verificationLoading, setVerificationLoading] = useState(false);
  const [codeSent, setCodeSent] = useState(false);
  const [verifying, setVerifying] = useState(false);

  // Handle ?tab=educator URL parameter
  useEffect(() => {
    const tab = searchParams.get("tab");
    if (tab === "educator") {
      setActiveSection("educator");
    }
  }, [searchParams]);

  // Load verification status
  useEffect(() => {
    const loadVerificationStatus = async () => {
      if (!user?.uid) {
        return;
      }
      try {
        const response = await fetch(
          `/api/educator/verify/status?userId=${user.uid}`,
        );
        if (response.ok) {
          const data = (await response.json()) as {
            verification?: EducatorVerification;
          };
          setVerification(data.verification ?? null);
        }
      } catch (error) {
        console.error("Failed to load verification status:", error);
      }
    };
    void loadVerificationStatus();
  }, [user?.uid]);

  const handleToggleEmail = async (value: boolean) => {
    setSaving(true);
    try {
      setEmailNotifications(value);
      toast.success(
        value ? "Email notifications enabled" : "Email notifications disabled",
      );
    } catch {
      toast.error("Failed to update email preferences");
    } finally {
      setSaving(false);
    }
  };

  const handleToggleMentor = async (value: boolean) => {
    setMentorSaving(true);
    try {
      setMentorMode(value);
      toast.success(value ? "Mentor mode enabled" : "Mentor mode disabled");
    } catch {
      toast.error("Failed to update mentor mode");
    } finally {
      setMentorSaving(false);
    }
  };

  const handleSendVerificationCode = async () => {
    if (!user?.uid) {
      return;
    }
    if (!eduEmail.trim()) {
      toast.error("Please enter your .edu email address");
      return;
    }
    if (!eduEmail.toLowerCase().endsWith(".edu")) {
      toast.error("Email must be a .edu address");
      return;
    }

    setVerificationLoading(true);
    try {
      const response = await fetch("/api/educator/verify/start", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          userId: user.uid,
          email: eduEmail.toLowerCase().trim(),
          displayName: user.displayName,
        }),
      });

      const data = (await response.json()) as {
        success?: boolean;
        error?: string;
        emailSent?: boolean;
      };

      if (!response.ok || !data.success) {
        throw new Error(data.error ?? "Failed to send verification code");
      }

      setCodeSent(true);
      if (data.emailSent) {
        toast.success("Verification code sent to your email!");
      } else {
        toast.info(
          "Verification code generated. Check your email or contact support.",
        );
      }
    } catch (error) {
      toast.error(
        error instanceof Error ? error.message : "Failed to send code",
      );
    } finally {
      setVerificationLoading(false);
    }
  };

  const handleVerifyCode = async () => {
    if (!user?.uid) {
      return;
    }
    if (!verificationCode.trim()) {
      toast.error("Please enter the verification code");
      return;
    }

    setVerifying(true);
    try {
      const response = await fetch("/api/educator/verify/confirm", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          userId: user.uid,
          code: verificationCode.toUpperCase().trim(),
        }),
      });

      const data = (await response.json()) as {
        success?: boolean;
        error?: string;
        verification?: EducatorVerification;
      };

      if (!response.ok || !data.success) {
        throw new Error(data.error ?? "Failed to verify code");
      }

      setVerification(data.verification ?? null);
      setCodeSent(false);
      setEduEmail("");
      setVerificationCode("");
      toast.success("Email verified! You can now share workspace codes.");
    } catch (error) {
      toast.error(
        error instanceof Error ? error.message : "Failed to verify code",
      );
    } finally {
      setVerifying(false);
    }
  };

  const sections = [
    {
      id: "profile" as const,
      label: "Profile",
      icon: User,
      description: "Manage your profile preferences",
    },
    {
      id: "account" as const,
      label: "Account",
      icon: Shield,
      description: "Security and danger zone",
    },
    {
      id: "notifications" as const,
      label: "Notifications",
      icon: Bell,
      description: "Coming soon",
    },
    {
      id: "privacy" as const,
      label: "Privacy",
      icon: Lock,
      description: "Coming soon",
    },
    {
      id: "educator" as const,
      label: "Educator",
      icon: UserCheck,
      description: "Verify .edu email for workspaces",
    },
  ];

  return (
    <div className="min-h-screen bg-background">
      <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8 py-6 sm:py-8 lg:py-12">
        {/* Breadcrumb & Header */}
        <m.div
          initial={{ opacity: 0, y: -10 }}
          animate={{ opacity: 1, y: 0 }}
          className="mb-8 space-y-4"
        >
          <Link
            href="/dashboard"
            className="inline-flex items-center gap-2 text-sm text-muted-foreground hover:text-foreground transition-colors"
          >
            <ArrowLeft className="h-4 w-4" />
            Back to Dashboard
          </Link>
          <div>
            <h1 className="text-4xl sm:text-5xl font-bold text-foreground tracking-tight">
              Settings
            </h1>
            <p className="mt-2 text-base text-muted-foreground">
              Manage your account settings and preferences
            </p>
          </div>
        </m.div>

        {/* Settings Layout */}
        <div className="grid gap-6 lg:grid-cols-[280px_1fr]">
          {/* Navigation Sidebar */}
          <m.nav
            initial={{ opacity: 0, x: -20 }}
            animate={{ opacity: 1, x: 0 }}
            transition={{ delay: 0.1 }}
            className="space-y-1"
          >
            {sections.map((section) => {
              const Icon = section.icon;
              const isActive = activeSection === section.id;
              const isDisabled =
                section.id === "notifications" || section.id === "privacy";

              return (
                <button
                  key={section.id}
                  onClick={() => !isDisabled && setActiveSection(section.id)}
                  disabled={isDisabled}
                  className={cn(
                    "w-full flex items-start gap-3 px-4 py-3 rounded-lg transition-all duration-200 text-left",
                    isActive &&
                      "bg-primary/10 text-primary border border-primary/20",
                    !isActive &&
                      !isDisabled &&
                      "hover:bg-muted text-muted-foreground hover:text-foreground",
                    isDisabled && "opacity-50 cursor-not-allowed",
                  )}
                >
                  <Icon className="h-5 w-5 mt-0.5 shrink-0" />
                  <div className="flex-1 min-w-0">
                    <div className="font-medium">{section.label}</div>
                    <div className="text-xs text-muted-foreground mt-0.5">
                      {section.description}
                    </div>
                  </div>
                </button>
              );
            })}
          </m.nav>

          {/* Content Area */}
          <m.div
            initial={{ opacity: 0, y: 20 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ delay: 0.2 }}
            className="space-y-6"
          >
            {activeSection === "profile" && (
              <div className="space-y-6">
                <div>
                  <h2 className="text-2xl font-bold mb-2">
                    Profile Preferences
                  </h2>
                  <p className="text-sm text-muted-foreground">
                    Customize how your profile appears to others
                  </p>
                </div>
                <ProfilePreferences
                  emailNotifications={emailNotifications}
                  mentorMode={mentorMode}
                  onToggleEmail={handleToggleEmail}
                  onToggleMentor={handleToggleMentor}
                  saving={saving}
                  mentorSaving={mentorSaving}
                />
              </div>
            )}

            {activeSection === "account" && (
              <div className="space-y-6">
                <div>
                  <h2 className="text-2xl font-bold mb-2">Account Settings</h2>
                  <p className="text-sm text-muted-foreground">
                    Manage your account security and data
                  </p>
                </div>
                {user && (
                  <ProfileAccountDanger
                    userId={user.uid}
                    userEmail={user.email || ""}
                  />
                )}
              </div>
            )}

            {activeSection === "notifications" && (
              <div className="rounded-2xl border border-white/10 bg-gradient-to-br from-white/[0.06] to-white/[0.02] p-12 text-center">
                <Bell className="h-12 w-12 mx-auto mb-4 text-muted-foreground/50" />
                <h3 className="text-xl font-bold mb-2">
                  Notifications Coming Soon
                </h3>
                <p className="text-sm text-muted-foreground max-w-md mx-auto">
                  Email preferences, in-app notifications, and alerts will be
                  available here.
                </p>
              </div>
            )}

            {activeSection === "privacy" && (
              <div className="rounded-2xl border border-white/10 bg-gradient-to-br from-white/[0.06] to-white/[0.02] p-12 text-center">
                <Lock className="h-12 w-12 mx-auto mb-4 text-muted-foreground/50" />
                <h3 className="text-xl font-bold mb-2">
                  Privacy Settings Coming Soon
                </h3>
                <p className="text-sm text-muted-foreground max-w-md mx-auto">
                  Data sharing, visibility controls, and privacy options will be
                  available here.
                </p>
              </div>
            )}

            {activeSection === "educator" && (
              <div className="space-y-6">
                <div>
                  <h2 className="text-2xl font-bold mb-2">
                    Educator Verification
                  </h2>
                  <p className="text-sm text-muted-foreground">
                    Verify your .edu email to create workspaces and share codes
                    with students
                  </p>
                </div>

                {verification?.isVerified ? (
                  <Card className="border-emerald-500/20 bg-emerald-500/5">
                    <CardContent className="flex items-start gap-4 p-6">
                      <CheckCircle2 className="mt-0.5 h-6 w-6 flex-shrink-0 text-emerald-500" />
                      <div className="flex-1">
                        <h3 className="font-semibold text-emerald-400 text-lg">
                          Verified Educator
                        </h3>
                        <p className="mt-1 text-sm text-neutral-300">
                          {verification.verifiedEmail}
                        </p>
                        {verification.institution && (
                          <p className="text-sm text-neutral-400">
                            {verification.institution}
                          </p>
                        )}
                        <p className="mt-3 text-sm text-neutral-400">
                          You can create workspaces and share codes with
                          students.
                        </p>
                      </div>
                    </CardContent>
                  </Card>
                ) : (
                  <Card>
                    <CardHeader>
                      <CardTitle className="flex items-center gap-2">
                        <Mail className="h-5 w-5" />
                        Verify Your .edu Email
                      </CardTitle>
                      <CardDescription>
                        Enter your .edu email address to verify your educator
                        status
                      </CardDescription>
                    </CardHeader>
                    <CardContent className="space-y-4">
                      {!codeSent ? (
                        <>
                          <div className="space-y-2">
                            <Label htmlFor="eduEmail">.edu Email Address</Label>
                            <Input
                              id="eduEmail"
                              type="email"
                              placeholder="you@university.edu"
                              value={eduEmail}
                              onChange={(e) => setEduEmail(e.target.value)}
                              disabled={verificationLoading}
                            />
                          </div>
                          <Button
                            onClick={() => void handleSendVerificationCode()}
                            disabled={verificationLoading || !eduEmail.trim()}
                          >
                            {verificationLoading ? (
                              <>
                                <Loader2 className="mr-2 h-4 w-4 animate-spin" />
                                Sending...
                              </>
                            ) : (
                              "Send Verification Code"
                            )}
                          </Button>
                        </>
                      ) : (
                        <>
                          <div className="rounded-lg border border-primary/20 bg-primary/5 p-4">
                            <p className="text-sm text-primary">
                              A verification code was sent to{" "}
                              <strong>{eduEmail}</strong>. Check your inbox (and
                              spam folder).
                            </p>
                          </div>
                          <div className="space-y-2">
                            <Label htmlFor="verificationCode">
                              Verification Code
                            </Label>
                            <Input
                              id="verificationCode"
                              placeholder="Enter 6-character code"
                              value={verificationCode}
                              onChange={(e) =>
                                setVerificationCode(
                                  e.target.value.toUpperCase(),
                                )
                              }
                              disabled={verifying}
                              maxLength={6}
                              className="font-mono text-lg tracking-widest"
                            />
                          </div>
                          <div className="flex gap-2">
                            <Button
                              onClick={() => void handleVerifyCode()}
                              disabled={verifying || !verificationCode.trim()}
                            >
                              {verifying ? (
                                <>
                                  <Loader2 className="mr-2 h-4 w-4 animate-spin" />
                                  Verifying...
                                </>
                              ) : (
                                "Verify Code"
                              )}
                            </Button>
                            <Button
                              variant="outline"
                              onClick={() => {
                                setCodeSent(false);
                                setVerificationCode("");
                              }}
                              disabled={verifying}
                            >
                              Try Different Email
                            </Button>
                          </div>
                        </>
                      )}
                    </CardContent>
                  </Card>
                )}

                {/* Privacy info */}
                <Card className="border-white/5 bg-white/[0.02]">
                  <CardContent className="p-4">
                    <div className="flex items-start gap-3">
                      <Lock className="h-4 w-4 text-muted-foreground mt-0.5" />
                      <p className="text-xs text-muted-foreground">
                        Student projects are private and encrypted. Only you and
                        the student can view their work. Data is never shared
                        publicly.
                      </p>
                    </div>
                  </CardContent>
                </Card>
              </div>
            )}
          </m.div>
        </div>
      </div>
    </div>
  );
}
