"use client";

import * as DialogPrimitive from "@radix-ui/react-dialog";
import { ref, uploadBytesResumable, getDownloadURL } from "firebase/storage";
import { Camera, Github, Link2, LockKeyhole } from "lucide-react";
import { useRouter, useSearchParams } from "next/navigation";
import {
  useCallback,
  useEffect,
  useRef,
  useState,
  type ReactNode,
  type ChangeEvent,
} from "react";
import { toast } from "sonner";

import {
  DiscoverySettings,
  type DiscoveryContactRequestSummary,
  type DiscoverySearchImpressionSummary,
  normalizeDiscoverySettings,
} from "@/components/settings/DiscoverySettings";
import {
  Button,
  Input,
  PageHeader,
  PageShell,
  Surface,
  Switch as ToggleSwitch,
} from "@/components/ui-next";
import { storage } from "@/services/firebase";
import { useAuthStore } from "@/stores/authStore";
import type {
  Builder,
  BuilderDiscoverySettings,
  NotificationPreference,
} from "@/types/accelerator";
import { logger } from "@/utils/logger";

// ─── Helpers ─────────────────────────────────────────────────────────

async function getIdToken(): Promise<string | null> {
  const { getAuth } = await import("firebase/auth");
  const currentUser = getAuth().currentUser;
  if (!currentUser) {
    return null;
  }
  return currentUser.getIdToken();
}

// ─── Sidenav ─────────────────────────────────────────────────────────

const SECTIONS = [
  { id: "account", label: "Account" },
  { id: "sources", label: "Sources" },
  { id: "profile", label: "Identity" },
  { id: "privacy", label: "Privacy" },
  { id: "discovery", label: "Discovery" },
  { id: "notifications", label: "Notifications" },
  { id: "danger", label: "Danger zone" },
] as const;

type SectionId = (typeof SECTIONS)[number]["id"];

function Sidenav({
  active,
  onSelect,
}: {
  active: SectionId;
  onSelect: (id: SectionId) => void;
}) {
  return (
    <Surface
      as="nav"
      aria-label="Settings sections"
      variant="panel"
      radius="lg"
      padding="md"
      className="sticky top-8 w-[220px] shrink-0 self-start"
    >
      <ul className="space-y-0.5">
        {SECTIONS.map((s) => {
          const isActive = s.id === active;
          const isDanger = s.id === "danger";
          return (
            <li key={s.id}>
              <button
                type="button"
                onClick={() => onSelect(s.id)}
                aria-current={isActive ? "true" : undefined}
                className={`flex w-full items-center rounded-panel px-3 py-3 text-left text-[14px] transition-colors font-[family-name:var(--font-geist)] ${
                  isActive
                    ? `bg-glass-fill-elevated font-semibold ring-1 ring-inset ${
                        isDanger
                          ? "text-destructive ring-destructive/30"
                          : "text-foreground ring-primary/25"
                      }`
                    : `font-medium hover:bg-glass-fill-elevated ${
                        isDanger
                          ? "text-destructive/80 hover:text-destructive"
                          : "text-foreground-secondary hover:text-foreground"
                      }`
                }`}
              >
                {s.label}
              </button>
            </li>
          );
        })}
      </ul>
    </Surface>
  );
}

// ─── Atoms ───────────────────────────────────────────────────────────

function SectionCard({
  id,
  title,
  danger,
  children,
}: {
  id: SectionId;
  title: string;
  danger?: boolean;
  children: ReactNode;
}) {
  return (
    <Surface
      as="section"
      id={id}
      aria-labelledby={`${id}-heading`}
      variant="panel"
      radius="lg"
      padding="xl"
      className={
        danger ? "border-destructive/30 bg-destructive-muted/10" : undefined
      }
    >
      <h2
        id={`${id}-heading`}
        className={`text-[16px] font-semibold font-[family-name:var(--font-geist)] ${
          danger ? "text-destructive" : "text-foreground"
        }`}
      >
        {title}
      </h2>
      <div className="mt-4 space-y-3">{children}</div>
    </Surface>
  );
}

function SettingsRow({
  className,
  children,
}: {
  className?: string;
  children: ReactNode;
}) {
  return (
    <div
      className={`rounded-panel border border-divider bg-background p-4 ${className ?? ""}`}
    >
      {children}
    </div>
  );
}

function Switch({
  checked,
  onChange,
  label,
}: {
  checked: boolean;
  onChange: (next: boolean) => void;
  label: string;
}) {
  return <ToggleSwitch checked={checked} onChange={onChange} label={label} />;
}

function ToggleRow({
  label,
  description,
  checked,
  onChange,
}: {
  label: string;
  description: string;
  checked: boolean;
  onChange: (next: boolean) => void;
}) {
  return (
    <SettingsRow className="flex items-start justify-between gap-6">
      <div className="min-w-0 flex-1">
        <p className="text-[14px] font-medium text-foreground">{label}</p>
        <p className="mt-1 text-[12px] text-foreground-secondary">
          {description}
        </p>
      </div>
      <Switch checked={checked} onChange={onChange} label={label} />
    </SettingsRow>
  );
}

function GlassInput({
  id,
  value,
  onChange,
  placeholder,
  type = "text",
  disabled,
}: {
  id: string;
  value: string;
  onChange: (v: string) => void;
  placeholder?: string;
  type?: string;
  disabled?: boolean;
}) {
  return (
    <input
      id={id}
      type={type}
      value={value}
      placeholder={placeholder}
      disabled={disabled}
      onChange={(e) => onChange(e.target.value)}
      className="h-10 w-full rounded-input border border-glass-border bg-background px-3 text-[14px] text-foreground placeholder:text-foreground-secondary outline-none focus:border-primary/40 disabled:opacity-60"
    />
  );
}

// ─── Avatar Upload ───────────────────────────────────────────────────

const MAX_FILE_SIZE = 2 * 1024 * 1024; // 2MB
const ACCEPTED_IMAGE_TYPES = ["image/jpeg", "image/png", "image/webp"];

function AvatarUpload({
  userId,
  currentAvatarUrl,
  onUploadComplete,
}: {
  userId: string;
  currentAvatarUrl: string;
  onUploadComplete: (url: string) => void;
}) {
  const inputRef = useRef<HTMLInputElement>(null);
  const [uploading, setUploading] = useState(false);
  const [progress, setProgress] = useState(0);
  const [previewUrl, setPreviewUrl] = useState<string | null>(null);

  // Cleanup blob URL on unmount
  useEffect(() => {
    return () => {
      if (previewUrl) {
        URL.revokeObjectURL(previewUrl);
      }
    };
  }, [previewUrl]);

  const displayUrl = previewUrl || currentAvatarUrl;

  const handleFileSelect = (e: ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) {
      return;
    }

    // Validate file type
    if (!ACCEPTED_IMAGE_TYPES.includes(file.type)) {
      toast.error("Please select a JPG, PNG, or WebP image.");
      return;
    }

    // Validate file size
    if (file.size > MAX_FILE_SIZE) {
      toast.error("Image must be under 2MB.");
      return;
    }

    // Revoke previous blob URL if exists
    if (previewUrl) {
      URL.revokeObjectURL(previewUrl);
    }

    // Create preview
    const objectUrl = URL.createObjectURL(file);
    setPreviewUrl(objectUrl);

    // Upload to Firebase Storage
    uploadAvatar(file);
  };

  const uploadAvatar = (file: File) => {
    if (!storage || !userId) {
      toast.error("Unable to upload. Please try again.");
      return;
    }

    setUploading(true);
    setProgress(0);

    try {
      const ext = file.name.split(".").pop()?.toLowerCase() || "jpg";
      const timestamp = Date.now();
      const storagePath = `profile_images/${userId}/${timestamp}.${ext}`;
      const storageRef = ref(storage, storagePath);

      const uploadTask = uploadBytesResumable(storageRef, file, {
        contentType: file.type,
      });

      uploadTask.on(
        "state_changed",
        (snapshot) => {
          const pct = Math.round(
            (snapshot.bytesTransferred / snapshot.totalBytes) * 100,
          );
          setProgress(pct);
        },
        (error) => {
          logger.error("Avatar upload error:", error);
          toast.error("Upload failed. Please try again.");
          setUploading(false);
          setPreviewUrl(null);
        },
        () => {
          void (async () => {
            try {
              const downloadUrl = await getDownloadURL(uploadTask.snapshot.ref);
              onUploadComplete(downloadUrl);
              // Clear preview to show canonical URL
              if (previewUrl) {
                URL.revokeObjectURL(previewUrl);
              }
              setPreviewUrl(null);
              toast.success("Avatar uploaded. Save identity to apply.");
            } catch (err) {
              logger.error("Failed to get download URL:", err);
              toast.error("Upload failed. Please try again.");
              if (previewUrl) {
                URL.revokeObjectURL(previewUrl);
              }
              setPreviewUrl(null);
            } finally {
              setUploading(false);
              setProgress(0);
            }
          })();
        },
      );
    } catch (err) {
      logger.error("Avatar upload error:", err);
      toast.error("Upload failed. Please try again.");
      setUploading(false);
      setPreviewUrl(null);
    }
  };

  return (
    <div className="flex items-center gap-4">
      {/* Hidden file input */}
      <input
        ref={inputRef}
        type="file"
        accept="image/jpeg,image/png,image/webp"
        onChange={handleFileSelect}
        className="hidden"
        aria-label="Upload avatar"
      />

      {/* Clickable avatar preview */}
      <button
        type="button"
        onClick={() => inputRef.current?.click()}
        disabled={uploading}
        className="group relative h-20 w-20 shrink-0 overflow-hidden rounded-full border-2 border-divider bg-background transition-[border-color,opacity,transform] hover:border-primary/40 disabled:cursor-not-allowed"
        aria-label="Click to upload avatar"
      >
        {displayUrl ? (
          <img
            src={displayUrl}
            alt="Avatar preview"
            className="h-full w-full object-cover"
          />
        ) : (
          <div className="flex h-full w-full items-center justify-center bg-surface-elevated">
            <Camera
              className="h-6 w-6 text-foreground-secondary"
              strokeWidth={1.5}
            />
          </div>
        )}

        {/* Hover overlay */}
        {!uploading && (
          <div className="absolute inset-0 flex items-center justify-center bg-background/70 opacity-0 transition-opacity group-hover:opacity-100">
            <Camera className="h-5 w-5 text-foreground" strokeWidth={1.5} />
          </div>
        )}

        {/* Upload progress overlay */}
        {uploading && (
          <div className="absolute inset-0 flex items-center justify-center bg-background/75">
            <div className="text-center">
              <div className="text-[14px] font-medium text-foreground">
                {progress}%
              </div>
            </div>
          </div>
        )}
      </button>

      <div className="min-w-0 flex-1">
        <button
          type="button"
          onClick={() => inputRef.current?.click()}
          disabled={uploading}
          className="text-[13px] font-medium text-foreground-secondary transition-colors hover:text-foreground disabled:opacity-50"
        >
          {uploading ? "Uploading..." : "Upload new photo"}
        </button>
        <p className="mt-1 text-[12px] text-foreground-secondary">
          JPG, PNG, or WebP. Max 2MB.
        </p>
      </div>
    </div>
  );
}

// ─── Page ────────────────────────────────────────────────────────────

type Visibility = "private" | "link" | "public";
type VouchPolicy = "anyone" | "approved";

export default function SettingsPage() {
  const { user, loading: authLoading, initialized } = useAuthStore();
  const router = useRouter();
  const searchParams = useSearchParams();
  const [active, setActive] = useState<SectionId>("account");

  const [loading, setLoading] = useState(true);
  const [savingAccount, setSavingAccount] = useState(false);
  const [savingProfile, setSavingProfile] = useState(false);
  const [originalBuilder, setOriginalBuilder] = useState<Builder | null>(null);

  // Account
  const [emailEdit, setEmailEdit] = useState(false);
  const [newEmail, setNewEmail] = useState("");
  const [confirmEmail, setConfirmEmail] = useState("");
  const [emailCurrentPwd, setEmailCurrentPwd] = useState("");
  const [emailError, setEmailError] = useState<string | null>(null);
  const [savingEmail, setSavingEmail] = useState(false);
  const [pwdEdit, setPwdEdit] = useState(false);
  const [currentPwd, setCurrentPwd] = useState("");
  const [newPwd, setNewPwd] = useState("");
  const [confirmPwd, setConfirmPwd] = useState("");
  const [pwdError, setPwdError] = useState<string | null>(null);
  const [savingPwd, setSavingPwd] = useState(false);
  const [handleEdit, setHandleEdit] = useState(false);
  const [handle, setHandle] = useState("");
  const [linkedinConnected, setLinkedinConnected] = useState(false);
  const [connectingGithub, setConnectingGithub] = useState(false);

  // Profile
  const [name, setName] = useState("");
  const [oneLiner, setOneLiner] = useState("");
  const [track, setTrack] = useState<"builder" | "impact">("builder");
  const [skills, setSkills] = useState<string[]>([]);
  const [skillDraft, setSkillDraft] = useState("");
  const [avatarUrl, setAvatarUrl] = useState("");

  // Privacy (immediate save)
  const [visibility, setVisibility] = useState<Visibility>("link");
  const [showInDirectory, setShowInDirectory] = useState(true);
  const [logVisible, setLogVisible] = useState(true);
  const [vouchPolicy, setVouchPolicy] = useState<VouchPolicy>("anyone");
  const [discovery, setDiscovery] = useState<BuilderDiscoverySettings>(
    normalizeDiscoverySettings(),
  );
  const [discoveryContacts, setDiscoveryContacts] = useState<
    DiscoveryContactRequestSummary[]
  >([]);
  const [discoveryImpressions, setDiscoveryImpressions] = useState<
    DiscoverySearchImpressionSummary[]
  >([]);

  // Notifications (immediate save)
  const [vouchReceived, setVouchReceived] = useState(true);
  const [pageViewed, setPageViewed] = useState(true);
  const [sessionReminder, setSessionReminder] = useState(true);
  const [oppMatch, setOppMatch] = useState(true);
  const [podComment, setPodComment] = useState(true);
  const [weeklyDigest, setWeeklyDigest] = useState(true);
  const [marketing, setMarketing] = useState(false);

  // Danger zone — typed-handle confirm
  const [deleteOpen, setDeleteOpen] = useState(false);
  const [deleteConfirmText, setDeleteConfirmText] = useState("");

  // ── Toast on GitHub redirect callback (preserve existing flow) ──
  useEffect(() => {
    const github = searchParams.get("github");
    if (github === "connected") {
      toast.success("GitHub connected. Your tags and activity will auto-sync.");
    } else if (github === "error") {
      const reason = searchParams.get("reason") || "unknown";
      toast.error(`GitHub connection failed: ${reason.replace(/_/g, " ")}`);
    }
  }, [searchParams]);

  const populateForm = useCallback((b: Builder) => {
    setHandle(b.handle ?? "");
    setName(b.name ?? "");
    setAvatarUrl(b.avatarUrl ?? "");
    setOneLiner(
      (b as Builder & { oneLiner?: string; bio?: string }).oneLiner ??
        (b as Builder & { bio?: string }).bio ??
        "",
    );
    setSkills(b.tags ?? []);
    setLinkedinConnected(Boolean(b.socialLinks?.linkedin));
    const privacy =
      b.privacy ??
      ((b as unknown as { profilePublic?: boolean }).profilePublic === false
        ? "private"
        : "public");
    setVisibility(
      privacy === "link" ? "link" : privacy === "public" ? "public" : "private",
    );
    // Privacy toggles default to true if not set
    setShowInDirectory(b.showInDirectory ?? true);
    setLogVisible(b.logVisible ?? true);
    setDiscovery(normalizeDiscoverySettings(b.discovery));
    setVouchPolicy(
      (b.openTo?.includes("feedback") ?? true) ? "anyone" : "approved",
    );
  }, []);

  useEffect(() => {
    if (authLoading || !initialized) {
      return;
    }
    if (!user) {
      setOriginalBuilder(null);
      setLoading(false);
      return;
    }
    const controller = new AbortController();
    setLoading(true);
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
          toast.error("Failed to load your identity.");
          return;
        }
        const data = (await res.json()) as { builder: Builder | null };
        if (data.builder) {
          setOriginalBuilder(data.builder);
          populateForm(data.builder);
        }
        // Load notification preferences
        const notifRes = await fetch("/api/builder/me/notifications", {
          headers: { Authorization: `Bearer ${token}` },
          signal: controller.signal,
        });
        if (notifRes.ok) {
          const notifData = (await notifRes.json()) as {
            preferences: NotificationPreference;
          };
          const prefs = notifData.preferences?.email;
          if (prefs) {
            setVouchReceived(prefs.vouchRequests ?? true);
            setPageViewed(prefs.viewNotifications ?? true);
            setSessionReminder(prefs.sessionReminders ?? true);
            setOppMatch(prefs.opportunityMatches ?? true);
            setPodComment(prefs.podActivity ?? false);
            setWeeklyDigest(prefs.weeklyDigest ?? true);
            setMarketing(prefs.marketing ?? false);
          }
        }
        const contactsRes = await fetch("/api/discover/contacts", {
          headers: { Authorization: `Bearer ${token}` },
          signal: controller.signal,
        });
        if (contactsRes.ok) {
          const contactsData = (await contactsRes.json()) as {
            requests: DiscoveryContactRequestSummary[];
          };
          setDiscoveryContacts(contactsData.requests ?? []);
        }
        const impressionsRes = await fetch("/api/discover/impressions", {
          headers: { Authorization: `Bearer ${token}` },
          signal: controller.signal,
        });
        if (impressionsRes.ok) {
          const impressionsData = (await impressionsRes.json()) as {
            impressions: DiscoverySearchImpressionSummary[];
          };
          setDiscoveryImpressions(impressionsData.impressions ?? []);
        }
      } catch (err) {
        if ((err as Error).name !== "AbortError") {
          toast.error("Failed to load your identity.");
        }
      } finally {
        setLoading(false);
      }
    })();
    return () => controller.abort();
  }, [user, authLoading, initialized, populateForm]);

  // ── Smooth-scroll sidenav ──
  const onSelect = (id: SectionId) => {
    setActive(id);
    const el = document.getElementById(id);
    if (el) {
      el.scrollIntoView({ behavior: "smooth", block: "start" });
    }
  };

  // Highlight active section on scroll using IntersectionObserver
  useEffect(() => {
    if (loading) {
      return;
    }
    const observer = new IntersectionObserver(
      (entries) => {
        const visible = entries
          .filter((e) => e.isIntersecting)
          .sort((a, b) => b.intersectionRatio - a.intersectionRatio)[0];
        if (visible?.target.id) {
          setActive(visible.target.id as SectionId);
        }
      },
      { rootMargin: "-20% 0px -60% 0px", threshold: [0, 0.25, 0.5, 1] },
    );
    SECTIONS.forEach((s) => {
      const el = document.getElementById(s.id);
      if (el) {
        observer.observe(el);
      }
    });
    return () => observer.disconnect();
  }, [loading]);

  // ── Persist helpers ──
  const persistBuilder = useCallback(
    async (patch: Record<string, unknown>): Promise<boolean> => {
      const token = await getIdToken();
      if (!token) {
        toast.error("Not authenticated.");
        return false;
      }
      const res = await fetch("/api/builder", {
        method: "PUT",
        headers: {
          Authorization: `Bearer ${token}`,
          "Content-Type": "application/json",
        },
        body: JSON.stringify(patch),
      });
      if (res.status === 409) {
        toast.error("That handle is already taken. Choose another.");
        return false;
      }
      if (!res.ok) {
        toast.error("Failed to save changes.");
        return false;
      }
      try {
        const data = (await res.json()) as { builder?: Builder };
        if (data.builder) {
          setOriginalBuilder(data.builder);
        }
      } catch (err) {
        logger.error("Settings save parse error", err);
      }
      return true;
    },
    [],
  );

  // Persist notification preferences
  const persistNotifPrefs = useCallback(
    async (
      patch: Partial<NotificationPreference["email"]>,
    ): Promise<boolean> => {
      const token = await getIdToken();
      if (!token) {
        toast.error("Not authenticated.");
        return false;
      }
      const res = await fetch("/api/builder/me/notifications", {
        method: "PATCH",
        headers: {
          Authorization: `Bearer ${token}`,
          "Content-Type": "application/json",
        },
        body: JSON.stringify({ email: patch }),
      });
      if (!res.ok) {
        toast.error("Failed to save notification preference.");
        return false;
      }
      return true;
    },
    [],
  );

  // Account dirty (handle only — email/password have their own submit buttons)
  const accountDirty = handle !== (originalBuilder?.handle ?? "");

  const handleSaveAccount = async () => {
    setSavingAccount(true);
    try {
      const ok = await persistBuilder({ handle: handle.trim() });
      if (ok) {
        toast.success("Account changes saved.");
        setHandleEdit(false);
      }
    } finally {
      setSavingAccount(false);
    }
  };

  const handleGitHubConnect = async () => {
    setConnectingGithub(true);
    try {
      const token = await getIdToken();
      if (!token) {
        toast.error("Sign in required.");
        return;
      }
      const res = await fetch("/api/github/connect", {
        headers: { Authorization: `Bearer ${token}` },
      });
      if (!res.ok) {
        toast.error("GitHub connection is not available right now.");
        return;
      }
      const data = (await res.json()) as { url?: string };
      if (data.url) {
        window.location.href = data.url;
      }
    } finally {
      setConnectingGithub(false);
    }
  };

  // Reauthenticate the current Firebase user with their password and return a
  // fresh ID token. Returns null when reauth fails (treat as bad password).
  const reauthAndGetToken = async (
    currentPassword: string,
  ): Promise<string | null> => {
    try {
      const { getAuth, EmailAuthProvider, reauthenticateWithCredential } =
        await import("firebase/auth");
      const fb = getAuth().currentUser;
      if (!fb || !fb.email) {
        return null;
      }
      const credential = EmailAuthProvider.credential(
        fb.email,
        currentPassword,
      );
      await reauthenticateWithCredential(fb, credential);
      return await fb.getIdToken(true);
    } catch (err) {
      logger.error("Reauth failed", err);
      return null;
    }
  };

  const handleChangeEmail = async () => {
    setEmailError(null);
    if (!newEmail || newEmail !== confirmEmail) {
      setEmailError("Emails do not match.");
      return;
    }
    if (!emailCurrentPwd) {
      setEmailError("Enter your current password.");
      return;
    }
    setSavingEmail(true);
    try {
      const token = await reauthAndGetToken(emailCurrentPwd);
      if (!token) {
        setEmailError("Incorrect current password.");
        return;
      }
      const res = await fetch("/api/auth/change-email", {
        method: "POST",
        headers: {
          Authorization: `Bearer ${token}`,
          "Content-Type": "application/json",
        },
        body: JSON.stringify({ newEmail: newEmail.trim().toLowerCase() }),
      });
      if (res.status === 401) {
        setEmailError("Incorrect current password.");
        return;
      }
      if (!res.ok) {
        setEmailError("Failed to update email.");
        return;
      }
      toast.success("Email updated");
      setEmailEdit(false);
      setNewEmail("");
      setConfirmEmail("");
      setEmailCurrentPwd("");
    } finally {
      setSavingEmail(false);
    }
  };

  const handleChangePassword = async () => {
    setPwdError(null);
    if (newPwd !== confirmPwd) {
      setPwdError("Passwords do not match.");
      return;
    }
    if (newPwd.length < 8) {
      setPwdError("Password must be at least 8 characters.");
      return;
    }
    if (!/[A-Z]/.test(newPwd)) {
      setPwdError("Password must contain an uppercase letter.");
      return;
    }
    if (!/[0-9]/.test(newPwd)) {
      setPwdError("Password must contain a number.");
      return;
    }
    if (!currentPwd) {
      setPwdError("Enter your current password.");
      return;
    }
    setSavingPwd(true);
    try {
      const token = await reauthAndGetToken(currentPwd);
      if (!token) {
        setPwdError("Incorrect current password.");
        return;
      }
      const res = await fetch("/api/auth/change-password", {
        method: "POST",
        headers: {
          Authorization: `Bearer ${token}`,
          "Content-Type": "application/json",
        },
        body: JSON.stringify({ newPassword: newPwd }),
      });
      if (res.status === 401) {
        setPwdError("Incorrect current password.");
        return;
      }
      if (!res.ok) {
        setPwdError("Failed to update password.");
        return;
      }
      toast.success("Password updated");
      setPwdEdit(false);
      setCurrentPwd("");
      setNewPwd("");
      setConfirmPwd("");
    } finally {
      setSavingPwd(false);
    }
  };

  const handleSaveProfile = async () => {
    setSavingProfile(true);
    try {
      const ok = await persistBuilder({
        name: name.trim(),
        oneLiner: oneLiner.trim(),
        avatarUrl: avatarUrl.trim(),
        tags: skills,
        track,
      });
      if (ok) {
        toast.success("Identity saved.");
      }
    } finally {
      setSavingProfile(false);
    }
  };

  // Privacy / notification toggles save immediately
  const onVisibilityChange = (next: Visibility) => {
    setVisibility(next);
    void persistBuilder({
      privacy: next,
    }).then((ok) => {
      if (ok) {
        toast.success("Privacy updated");
      }
    });
  };

  const onPrivacyToggle = (key: "directory" | "log", next: boolean) => {
    // Optimistic update
    if (key === "directory") {
      setShowInDirectory(next);
    } else {
      setLogVisible(next);
    }
    const field = key === "directory" ? "showInDirectory" : "logVisible";
    void persistBuilder({ [field]: next }).then((ok) => {
      if (ok) {
        toast.success("Privacy updated");
      } else {
        // Rollback on failure
        if (key === "directory") {
          setShowInDirectory(!next);
        } else {
          setLogVisible(!next);
        }
      }
    });
  };

  const onVouchPolicyChange = (next: VouchPolicy) => {
    const previous = vouchPolicy;
    setVouchPolicy(next);
    const existingOpenTo = originalBuilder?.openTo ?? [];
    const nextOpenTo =
      next === "anyone"
        ? Array.from(new Set([...existingOpenTo, "feedback" as const]))
        : existingOpenTo.filter((value) => value !== "feedback");

    void persistBuilder({ openTo: nextOpenTo }).then((ok) => {
      if (ok) {
        toast.success("Vouch policy updated.");
      } else {
        setVouchPolicy(previous);
      }
    });
  };

  const onDiscoveryChange = (next: BuilderDiscoverySettings) => {
    const previous = discovery;
    setDiscovery(next);
    void persistBuilder({ discovery: next }).then((ok) => {
      if (ok) {
        toast.success("Discovery preferences updated.");
      } else {
        setDiscovery(previous);
      }
    });
  };

  const onDiscoveryContactResponse = (
    id: string,
    status: "accepted" | "declined",
  ) => {
    const previous = discoveryContacts;
    setDiscoveryContacts((requests) =>
      requests.map((request) =>
        request.id === id ? { ...request, status } : request,
      ),
    );
    void (async () => {
      const token = await getIdToken();
      if (!token) {
        throw new Error("Missing token");
      }
      const res = await fetch(`/api/discover/contacts/${id}`, {
        method: "POST",
        headers: {
          Authorization: `Bearer ${token}`,
          "Content-Type": "application/json",
        },
        body: JSON.stringify({ status }),
      });
      if (!res.ok) {
        setDiscoveryContacts(previous);
        toast.error("Could not update contact request.");
        return;
      }
      toast.success("Contact request updated.");
    })().catch(() => {
      setDiscoveryContacts(previous);
      toast.error("Could not update contact request.");
    });
  };

  type NotifKey =
    | "vouchReceived"
    | "pageViewed"
    | "sessionReminder"
    | "oppMatch"
    | "podComment"
    | "weeklyDigest"
    | "marketing";

  const notifKeyToApiField: Record<
    NotifKey,
    keyof NotificationPreference["email"]
  > = {
    vouchReceived: "vouchRequests",
    pageViewed: "viewNotifications",
    sessionReminder: "sessionReminders",
    oppMatch: "opportunityMatches",
    podComment: "podActivity",
    weeklyDigest: "weeklyDigest",
    marketing: "marketing",
  };

  const notifSetters: Record<NotifKey, (v: boolean) => void> = {
    vouchReceived: setVouchReceived,
    pageViewed: setPageViewed,
    sessionReminder: setSessionReminder,
    oppMatch: setOppMatch,
    podComment: setPodComment,
    weeklyDigest: setWeeklyDigest,
    marketing: setMarketing,
  };

  const onNotifChange = (key: NotifKey, next: boolean) => {
    const setter = notifSetters[key];
    const apiField = notifKeyToApiField[key];
    // Optimistic update
    setter(next);
    void persistNotifPrefs({ [apiField]: next }).then((ok) => {
      if (ok) {
        toast.success("Notification preference updated.");
      } else {
        // Rollback on failure
        setter(!next);
      }
    });
  };

  const handleDelete = async () => {
    if (deleteConfirmText !== originalBuilder?.handle) {
      toast.error("Handle does not match.");
      return;
    }

    const token = await getIdToken();
    if (!token) {
      toast.error("Not authenticated.");
      return;
    }

    try {
      const res = await fetch("/api/builder/me", {
        method: "DELETE",
        headers: {
          Authorization: `Bearer ${token}`,
          "X-Confirm-Delete": originalBuilder.handle,
        },
      });

      if (!res.ok) {
        const data = (await res.json()) as { error?: string };
        toast.error(data.error ?? "Failed to delete account.");
        return;
      }

      // Sign out and redirect to home
      const { getAuth, signOut } = await import("firebase/auth");
      await signOut(getAuth());
      router.replace("/");
    } catch (err) {
      logger.error("Account deletion error", err);
      toast.error("Failed to delete account. Please contact support.");
    }
  };

  if (loading || authLoading || !initialized) {
    return (
      <div className="flex min-h-dvh items-center justify-center">
        <div
          role="status"
          aria-label="Loading settings"
          className="h-6 w-6 animate-spin rounded-full border-2 border-foreground/20 border-t-primary"
        />
      </div>
    );
  }

  if (!user) {
    return (
      <div className="flex min-h-dvh items-center justify-center px-6">
        <div className="text-center">
          <p className="text-[14px] text-foreground-secondary">
            Sign in to manage account, privacy, and project settings.
          </p>
          <Button
            type="button"
            className="mt-5"
            onClick={() => router.replace("/signin?redirect=/app/settings")}
          >
            Sign in
          </Button>
        </div>
      </div>
    );
  }

  if (!originalBuilder) {
    return (
      <div className="flex min-h-dvh items-center justify-center px-6">
        <p className="text-[14px] text-foreground-secondary">
          No project identity found.
        </p>
      </div>
    );
  }

  return (
    <PageShell contentClassName="max-w-[1000px]">
      <div>
        <PageHeader
          eyebrow="Settings"
          title="Account and page settings."
          description="Edit the basics: account, identity, visibility, and notifications."
          className="mb-8"
        />

        <div className="flex gap-6">
          <Sidenav active={active} onSelect={onSelect} />

          <div className="max-w-[680px] flex-1 space-y-6">
            {/* Account */}
            <SectionCard id="account" title="Account">
              {/* Email */}
              <SettingsRow>
                <div className="flex items-center justify-between gap-4">
                  <div className="min-w-0 flex-1">
                    <p className="text-[13px] font-medium text-foreground-secondary">
                      Email
                    </p>
                    <p className="mt-1 truncate text-[14px] text-foreground">
                      {user?.email ?? "—"}
                    </p>
                  </div>
                  <button
                    type="button"
                    onClick={() => setEmailEdit((v) => !v)}
                    className="text-[13px] font-medium text-foreground-secondary transition-colors hover:text-foreground"
                  >
                    {emailEdit ? "Cancel" : "Change"}
                  </button>
                </div>
                {emailEdit && (
                  <div className="mt-3 space-y-2">
                    <div className="grid grid-cols-1 gap-2 md:grid-cols-2">
                      <GlassInput
                        id="settings-new-email"
                        type="email"
                        value={newEmail}
                        onChange={setNewEmail}
                        placeholder="New email"
                      />
                      <GlassInput
                        id="settings-confirm-email"
                        type="email"
                        value={confirmEmail}
                        onChange={setConfirmEmail}
                        placeholder="Confirm new email"
                      />
                    </div>
                    <GlassInput
                      id="settings-email-current-pwd"
                      type="password"
                      value={emailCurrentPwd}
                      onChange={setEmailCurrentPwd}
                      placeholder="Current password"
                    />
                    {emailError && (
                      <p className="text-[12px] text-destructive">
                        {emailError}
                      </p>
                    )}
                    <div className="flex justify-end">
                      <Button
                        type="button"
                        disabled={savingEmail}
                        onClick={() => void handleChangeEmail()}
                        variant="secondary"
                        size="md"
                      >
                        {savingEmail ? "Updating..." : "Update email"}
                      </Button>
                    </div>
                  </div>
                )}
              </SettingsRow>

              {/* Password */}
              <SettingsRow>
                <div className="flex items-center justify-between gap-4">
                  <div className="min-w-0 flex-1">
                    <p className="text-[13px] font-medium text-foreground-secondary">
                      Password
                    </p>
                    <p className="mt-1 text-[14px] text-foreground">
                      ••••••••••
                    </p>
                  </div>
                  <button
                    type="button"
                    onClick={() => setPwdEdit((v) => !v)}
                    className="text-[13px] font-medium text-foreground-secondary transition-colors hover:text-foreground"
                  >
                    {pwdEdit ? "Cancel" : "Update password"}
                  </button>
                </div>
                {pwdEdit && (
                  <div className="mt-3 space-y-2">
                    <div className="grid grid-cols-1 gap-2 md:grid-cols-3">
                      <GlassInput
                        id="settings-current-pwd"
                        type="password"
                        value={currentPwd}
                        onChange={setCurrentPwd}
                        placeholder="Current"
                      />
                      <GlassInput
                        id="settings-new-pwd"
                        type="password"
                        value={newPwd}
                        onChange={setNewPwd}
                        placeholder="New"
                      />
                      <GlassInput
                        id="settings-confirm-pwd"
                        type="password"
                        value={confirmPwd}
                        onChange={setConfirmPwd}
                        placeholder="Confirm"
                      />
                    </div>
                    <p className="text-[12px] text-foreground-secondary">
                      8+ characters, 1 uppercase, 1 number.
                    </p>
                    {pwdError && (
                      <p className="text-[12px] text-destructive">{pwdError}</p>
                    )}
                    <div className="flex justify-end">
                      <Button
                        type="button"
                        disabled={savingPwd}
                        onClick={() => void handleChangePassword()}
                        variant="secondary"
                        size="md"
                      >
                        {savingPwd ? "Updating..." : "Update password"}
                      </Button>
                    </div>
                  </div>
                )}
              </SettingsRow>

              {/* Handle */}
              <SettingsRow>
                <div className="flex items-center justify-between gap-4">
                  <div className="min-w-0 flex-1">
                    <p className="text-[13px] font-medium text-foreground-secondary">
                      Handle
                    </p>
                    <p className="mt-1 truncate text-[14px] text-primary">
                      buffaloprojects.com/b/{handle || "—"}
                    </p>
                  </div>
                  <button
                    type="button"
                    onClick={() => setHandleEdit((v) => !v)}
                    className="text-[13px] font-medium text-foreground-secondary transition-colors hover:text-foreground"
                  >
                    {handleEdit ? "Cancel" : "Change"}
                  </button>
                </div>
                {handleEdit && (
                  <div className="mt-3 flex items-center gap-3">
                    <GlassInput
                      id="settings-handle"
                      value={handle}
                      onChange={setHandle}
                      placeholder="handle"
                    />
                    <span
                      className={`inline-block h-2 w-2 rounded-full ${
                        handle.length >= 3 ? "bg-success" : "bg-warning"
                      }`}
                      aria-label={
                        handle.length >= 3 ? "Handle valid" : "Handle too short"
                      }
                    />
                  </div>
                )}
              </SettingsRow>

              {/* LinkedIn */}
              <SettingsRow className="flex items-center justify-between gap-4">
                <div className="flex min-w-0 flex-1 items-center gap-2">
                  <span
                    className={`inline-block h-2 w-2 rounded-full ${
                      linkedinConnected
                        ? "bg-success"
                        : "bg-foreground-secondary"
                    }`}
                  />
                  <p className="text-[14px] text-foreground">LinkedIn</p>
                </div>
                <button
                  type="button"
                  onClick={() => {
                    void (async () => {
                      if (linkedinConnected) {
                        const ok = await persistBuilder({
                          socialLinks: {
                            ...(originalBuilder?.socialLinks ?? {}),
                            linkedin: "",
                          },
                        });
                        if (ok) {
                          setLinkedinConnected(false);
                          toast.success("LinkedIn disconnected.");
                        }
                      } else {
                        window.location.href = "/api/auth/linkedin";
                      }
                    })();
                  }}
                  className="text-[13px] font-medium text-foreground-secondary transition-colors hover:text-foreground"
                >
                  {linkedinConnected ? "Disconnect" : "Reconnect"}
                </button>
              </SettingsRow>

              <div className="flex justify-end pt-1">
                <Button
                  type="button"
                  disabled={!accountDirty || savingAccount}
                  onClick={() => void handleSaveAccount()}
                  variant="secondary"
                  size="lg"
                >
                  {savingAccount ? "Saving..." : "Save account changes"}
                </Button>
              </div>
            </SectionCard>

            {/* Sources */}
            <SectionCard id="sources" title="Sources">
              <SettingsRow>
                <div className="flex flex-wrap items-center justify-between gap-4">
                  <div className="min-w-0 flex-1">
                    <div className="flex items-center gap-2">
                      <Github
                        size={16}
                        strokeWidth={1.7}
                        className="text-foreground-secondary"
                      />
                      <p className="text-[14px] font-medium text-foreground">
                        GitHub
                      </p>
                    </div>
                    <p className="mt-1 text-[13px] text-foreground-secondary">
                      Repo activity feeds project evidence when it is attached
                      to a project workspace.
                    </p>
                  </div>
                  <Button
                    type="button"
                    variant="secondary"
                    size="md"
                    disabled={connectingGithub}
                    onClick={() => void handleGitHubConnect()}
                  >
                    {connectingGithub ? "Connecting..." : "Connect"}
                  </Button>
                </div>
              </SettingsRow>

              <SettingsRow>
                <div className="flex items-start gap-3">
                  <Link2
                    size={16}
                    strokeWidth={1.7}
                    className="mt-1 text-foreground-secondary"
                  />
                  <div>
                    <p className="text-[14px] font-medium text-foreground">
                      Project links
                    </p>
                    <p className="mt-1 text-[13px] text-foreground-secondary">
                      Live URLs, repos, screenshots, docs, and validation links
                      are managed inside each project page.
                    </p>
                  </div>
                </div>
              </SettingsRow>
            </SectionCard>

            {/* Identity */}
            <SectionCard id="profile" title="Identity">
              <div className="grid grid-cols-1 gap-3 md:grid-cols-2">
                <div className="space-y-1.5">
                  <label
                    htmlFor="settings-name"
                    className="text-[13px] font-medium text-foreground-secondary"
                  >
                    Name
                  </label>
                  <GlassInput
                    id="settings-name"
                    value={name}
                    onChange={setName}
                    placeholder="Your name"
                  />
                </div>
                <div className="space-y-1.5">
                  <label
                    htmlFor="settings-oneliner"
                    className="text-[13px] font-medium text-foreground-secondary"
                  >
                    One-liner
                  </label>
                  <GlassInput
                    id="settings-oneliner"
                    value={oneLiner}
                    onChange={setOneLiner}
                    placeholder="What you build, in one line."
                  />
                </div>
              </div>

              {/* Track */}
              <div className="space-y-2">
                <p className="text-[13px] font-medium text-foreground-secondary">
                  Track
                </p>
                <div
                  role="radiogroup"
                  aria-label="Track"
                  className="grid grid-cols-1 gap-2 md:grid-cols-2"
                >
                  {(
                    [
                      { value: "builder", label: "Builder" },
                      { value: "impact", label: "Impact Builder" },
                    ] as const
                  ).map((opt) => {
                    const isOn = track === opt.value;
                    return (
                      <button
                        key={opt.value}
                        type="button"
                        role="radio"
                        aria-checked={isOn}
                        onClick={() => setTrack(opt.value)}
                        className={`flex items-center justify-between rounded-panel border px-4 py-3 text-left text-[14px] transition-colors ${
                          isOn
                            ? "border-primary/40 bg-primary-subtle text-foreground"
                            : "border-divider bg-background text-foreground-secondary hover:border-glass-border-hover hover:bg-surface-elevated hover:text-foreground"
                        }`}
                      >
                        <span>{opt.label}</span>
                        <span
                          className={`inline-block h-3 w-3 rounded-full border ${
                            isOn
                              ? "border-primary bg-primary"
                              : "border-foreground-secondary"
                          }`}
                        />
                      </button>
                    );
                  })}
                </div>
              </div>

              {/* Skills */}
              <div className="space-y-2">
                <p className="text-[13px] font-medium text-foreground-secondary">
                  Skills
                </p>
                <SettingsRow className="flex flex-wrap items-center gap-2 p-3">
                  {skills.map((s) => (
                    <span
                      key={s}
                      className="inline-flex items-center gap-1 rounded-full border border-divider bg-surface-elevated px-2.5 py-1 text-[12px] font-medium text-foreground"
                    >
                      {s}
                      <button
                        type="button"
                        onClick={() =>
                          setSkills((arr) => arr.filter((t) => t !== s))
                        }
                        className="text-foreground-secondary hover:text-foreground"
                        aria-label={`Remove ${s}`}
                      >
                        ×
                      </button>
                    </span>
                  ))}
                  <input
                    value={skillDraft}
                    onChange={(e) => setSkillDraft(e.target.value)}
                    onKeyDown={(e) => {
                      if (e.key === "Enter" || e.key === ",") {
                        e.preventDefault();
                        const v = skillDraft.trim().replace(/,$/, "");
                        if (v && !skills.includes(v)) {
                          setSkills((arr) => [...arr, v]);
                        }
                        setSkillDraft("");
                      }
                    }}
                    placeholder="Add a skill, press Enter"
                    className="min-w-[160px] flex-1 bg-transparent text-[13px] text-foreground placeholder:text-foreground-secondary outline-none"
                  />
                </SettingsRow>
              </div>

              {/* Avatar Upload */}
              <div className="space-y-2">
                <p className="text-[13px] font-medium text-foreground-secondary">
                  Avatar
                </p>
                <AvatarUpload
                  userId={user?.uid ?? ""}
                  currentAvatarUrl={avatarUrl}
                  onUploadComplete={(url) => setAvatarUrl(url)}
                />
              </div>

              <div className="flex justify-end pt-1">
                <Button
                  type="button"
                  disabled={savingProfile}
                  onClick={() => void handleSaveProfile()}
                  variant="secondary"
                  size="lg"
                >
                  {savingProfile ? "Saving..." : "Save identity"}
                </Button>
              </div>
            </SectionCard>

            {/* Privacy */}
            <SectionCard id="privacy" title="Privacy">
              <div
                role="radiogroup"
                aria-label="Project page visibility"
                className="space-y-2"
              >
                {(
                  [
                    {
                      value: "private",
                      label: "Private (only you)",
                      description: "Your page is hidden from all visitors.",
                    },
                    {
                      value: "link",
                      label: "Link-only (anyone with the link)",
                      description:
                        "Anyone with your direct URL can view it. Not indexed.",
                    },
                    {
                      value: "public",
                      label: "Public (discoverable)",
                      description:
                        "Your published project page can be opened, indexed, and surfaced in Buffalo examples or opportunity flows.",
                    },
                  ] as const
                ).map((opt) => {
                  const isOn = visibility === opt.value;
                  return (
                    <button
                      key={opt.value}
                      type="button"
                      role="radio"
                      aria-checked={isOn}
                      onClick={() => onVisibilityChange(opt.value)}
                      className={`flex w-full items-start gap-3 rounded-panel border px-4 py-3 text-left transition-colors ${
                        isOn
                          ? "border-primary/40 bg-primary-subtle"
                          : "border-divider bg-background hover:border-glass-border-hover hover:bg-surface-elevated"
                      }`}
                    >
                      <span
                        className={`mt-1 inline-block h-3 w-3 shrink-0 rounded-full border ${
                          isOn
                            ? "border-primary bg-primary"
                            : "border-foreground-secondary"
                        }`}
                      />
                      <span className="min-w-0">
                        <span className="block text-[14px] font-semibold text-foreground">
                          {opt.label}
                        </span>
                        <span className="mt-0.5 block text-[13px] text-foreground-secondary">
                          {opt.description}
                        </span>
                      </span>
                    </button>
                  );
                })}
              </div>

              <ToggleRow
                label="Allow public discovery"
                description="Let Buffalo surface your public projects in examples, opportunity flows, and future discovery surfaces. Private and link-only pages stay hidden."
                checked={showInDirectory}
                onChange={(v) => onPrivacyToggle("directory", v)}
              />
              <ToggleRow
                label="Work log visibility"
                description="Show approved project updates on your public page."
                checked={logVisible}
                onChange={(v) => onPrivacyToggle("log", v)}
              />

              <SettingsRow>
                <div className="flex items-start gap-3">
                  <LockKeyhole
                    size={16}
                    strokeWidth={1.5}
                    className="mt-1 text-foreground-secondary"
                  />
                  <div className="min-w-0 flex-1">
                    <p className="text-[14px] font-medium text-foreground">
                      Access boundaries
                    </p>
                    <div className="mt-2 grid grid-cols-1 gap-2 text-[12px] text-foreground-secondary md:grid-cols-3">
                      <span className="rounded-control border border-divider bg-surface-elevated px-3 py-2">
                        Owner: edit everything
                      </span>
                      <span className="rounded-control border border-divider bg-surface-elevated px-3 py-2">
                        Collaborators: project-scoped
                      </span>
                      <span className="rounded-control border border-divider bg-surface-elevated px-3 py-2">
                        Public: view published projects
                      </span>
                    </div>
                  </div>
                </div>
              </SettingsRow>

              <div
                role="radiogroup"
                aria-label="Vouch policy"
                className="space-y-2"
              >
                <p className="text-[13px] font-medium text-foreground-secondary">
                  Vouch policy
                </p>
                {(
                  [
                    {
                      value: "anyone",
                      label: "Open vouches",
                      description:
                        "People with a vouch link can submit witnessed evidence.",
                    },
                    {
                      value: "approved",
                      label: "Approved vouches only",
                      description:
                        "Vouch collection is closed unless you explicitly request one.",
                    },
                  ] as const
                ).map((opt) => {
                  const isOn = vouchPolicy === opt.value;
                  return (
                    <button
                      key={opt.value}
                      type="button"
                      role="radio"
                      aria-checked={isOn}
                      onClick={() => onVouchPolicyChange(opt.value)}
                      className={`flex w-full items-start gap-3 rounded-panel border px-4 py-3 text-left transition-colors ${
                        isOn
                          ? "border-primary/40 bg-primary-subtle"
                          : "border-divider bg-background hover:border-glass-border-hover hover:bg-surface-elevated"
                      }`}
                    >
                      <span
                        className={`mt-1 inline-block h-3 w-3 shrink-0 rounded-full border ${
                          isOn
                            ? "border-primary bg-primary"
                            : "border-foreground-secondary"
                        }`}
                      />
                      <span className="min-w-0">
                        <span className="block text-[14px] font-semibold text-foreground">
                          {opt.label}
                        </span>
                        <span className="mt-0.5 block text-[13px] text-foreground-secondary">
                          {opt.description}
                        </span>
                      </span>
                    </button>
                  );
                })}
              </div>
            </SectionCard>

            {/* Discovery */}
            <SectionCard id="discovery" title="Discovery">
              <DiscoverySettings
                value={discovery}
                contactRequests={discoveryContacts}
                searchImpressions={discoveryImpressions}
                onChange={onDiscoveryChange}
                onRespondToContact={onDiscoveryContactResponse}
              />
            </SectionCard>

            {/* Notifications */}
            <SectionCard id="notifications" title="Notifications">
              <ToggleRow
                label="Vouch received"
                description="When someone vouches for your work."
                checked={vouchReceived}
                onChange={(v) => onNotifChange("vouchReceived", v)}
              />
              <ToggleRow
                label="Project page viewed"
                description="When your page gets a meaningful view."
                checked={pageViewed}
                onChange={(v) => onNotifChange("pageViewed", v)}
              />
              <ToggleRow
                label="Cohort session reminder"
                description="Before each cohort session begins."
                checked={sessionReminder}
                onChange={(v) => onNotifChange("sessionReminder", v)}
              />
              <ToggleRow
                label="New opportunity match"
                description="When a new opportunity matches your skills."
                checked={oppMatch}
                onChange={(v) => onNotifChange("oppMatch", v)}
              />
              <ToggleRow
                label="Pod comment"
                description="When someone posts in your pod thread."
                checked={podComment}
                onChange={(v) => onNotifChange("podComment", v)}
              />
              <ToggleRow
                label="Weekly digest email"
                description="Sent every Sunday with your weekly summary."
                checked={weeklyDigest}
                onChange={(v) => onNotifChange("weeklyDigest", v)}
              />
              <ToggleRow
                label="Marketing emails"
                description="Occasional product updates."
                checked={marketing}
                onChange={(v) => onNotifChange("marketing", v)}
              />
            </SectionCard>

            {/* Danger zone */}
            <SectionCard id="danger" title="Danger zone" danger>
              <SettingsRow className="flex items-center justify-between gap-4 border-destructive/20 bg-destructive-muted/10">
                <div className="min-w-0 flex-1">
                  <p className="text-[14px] font-medium text-destructive">
                    Delete account
                  </p>
                  <p className="mt-0.5 text-[13px] text-foreground-secondary">
                    Permanently delete your account and all data. This cannot be
                    undone.
                  </p>
                </div>
                <Button
                  type="button"
                  onClick={() => setDeleteOpen(true)}
                  variant="danger"
                  size="md"
                  className="border border-destructive/30 bg-destructive/10 text-[13px] text-destructive hover:bg-destructive/20"
                >
                  Delete account
                </Button>
              </SettingsRow>
            </SectionCard>
          </div>
        </div>
      </div>

      <DialogPrimitive.Root
        open={deleteOpen}
        onOpenChange={(open) => {
          setDeleteOpen(open);
          if (!open) {
            setDeleteConfirmText("");
          }
        }}
      >
        <DialogPrimitive.Portal>
          <DialogPrimitive.Overlay className="fixed inset-0 z-50 bg-background/70" />
          <DialogPrimitive.Content className="fixed left-1/2 top-1/2 z-50 w-[calc(100vw-2rem)] max-w-[440px] -translate-x-1/2 -translate-y-1/2 rounded-overlay border border-glass-border-strong bg-glass-fill-strong p-6 shadow-2xl">
            <DialogPrimitive.Title className="text-[18px] font-semibold text-destructive">
              Delete account
            </DialogPrimitive.Title>
            <DialogPrimitive.Description className="mt-2 text-[14px] text-foreground-secondary">
              This is permanent. To confirm, type your handle{" "}
              <span className="text-foreground">{originalBuilder.handle}</span>{" "}
              below.
            </DialogPrimitive.Description>
            <Input
              type="text"
              value={deleteConfirmText}
              onChange={(e) => setDeleteConfirmText(e.target.value)}
              placeholder={originalBuilder.handle ?? "your-handle"}
              className="mt-4 h-10 rounded-input focus:border-destructive/40"
            />
            <div className="mt-5 flex justify-end gap-2">
              <DialogPrimitive.Close asChild>
                <Button
                  type="button"
                  variant="ghost"
                  size="md"
                  className="text-foreground-secondary hover:text-foreground"
                >
                  Cancel
                </Button>
              </DialogPrimitive.Close>
              <Button
                type="button"
                disabled={deleteConfirmText !== originalBuilder.handle}
                onClick={() => void handleDelete()}
                variant="danger"
                size="md"
                className="border border-destructive/30 bg-destructive/15 text-destructive hover:bg-destructive/25"
              >
                Delete forever
              </Button>
            </div>
          </DialogPrimitive.Content>
        </DialogPrimitive.Portal>
      </DialogPrimitive.Root>
    </PageShell>
  );
}
