"use client";

import { ref, uploadBytesResumable, getDownloadURL } from "firebase/storage";
import { m } from "framer-motion";
import { Camera } from "lucide-react";
import { useSearchParams } from "next/navigation";
import {
  useCallback,
  useEffect,
  useRef,
  useState,
  type ReactNode,
  type ChangeEvent,
} from "react";
import { toast } from "sonner";

import { storage } from "@/services/firebase";
import { useAuthStore } from "@/stores/authStore";
import type { Builder, NotificationPreference } from "@/types/accelerator";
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
  { id: "profile", label: "Profile" },
  { id: "privacy", label: "Privacy" },
  { id: "notifications", label: "Notifications" },
  { id: "integrations", label: "Integrations" },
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
    <nav
      aria-label="Settings sections"
      className="sticky top-8 w-[220px] shrink-0 self-start rounded-[20px] border border-glass-border bg-glass-fill p-4 backdrop-blur-[56px]"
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
                className={`flex w-full items-center rounded-[14px] px-3 py-3 text-left text-[14px] transition-colors font-[family-name:var(--font-geist)] ${
                  isActive
                    ? `bg-glass-fill-elevated font-semibold border-l-2 ${
                        isDanger
                          ? "text-destructive border-destructive"
                          : "text-foreground border-primary"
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
    </nav>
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
    <section
      id={id}
      aria-labelledby={`${id}-heading`}
      className={`rounded-[20px] border bg-glass-fill p-6 backdrop-blur-[56px] ${
        danger
          ? "border-l-2 border-l-destructive/30 border-y-glass-border border-r-glass-border"
          : "border-glass-border"
      }`}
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
    </section>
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
  return (
    <button
      type="button"
      role="switch"
      aria-checked={checked}
      aria-label={label}
      onClick={() => onChange(!checked)}
      className={`relative inline-flex h-6 w-11 shrink-0 cursor-pointer rounded-full transition-colors ${
        checked
          ? "bg-primary shadow-[0_0_12px_rgba(59,130,246,0.35)]"
          : "bg-glass-fill-elevated border border-glass-border"
      }`}
    >
      <span
        className={`pointer-events-none inline-block h-5 w-5 rounded-full bg-foreground shadow-sm transition-transform ${
          checked
            ? "translate-x-[22px] translate-y-[1px]"
            : "translate-x-[2px] translate-y-[1px]"
        }`}
      />
    </button>
  );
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
    <div className="flex items-start justify-between gap-6 rounded-[14px] border border-glass-border bg-glass-fill px-4 py-3">
      <div className="min-w-0 flex-1">
        <p className="text-[14px] font-medium text-foreground">{label}</p>
        <p className="mt-1 text-[12px] text-foreground-secondary">
          {description}
        </p>
      </div>
      <Switch checked={checked} onChange={onChange} label={label} />
    </div>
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
      className="h-10 w-full rounded-[12px] border border-glass-border bg-glass-fill px-3 text-[14px] text-foreground placeholder:text-foreground-secondary outline-none focus:border-primary/40 disabled:opacity-60"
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
      const storagePath = `avatars/${userId}/${timestamp}.${ext}`;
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
              toast.success("Avatar uploaded. Save profile to apply.");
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
        className="group relative h-20 w-20 shrink-0 overflow-hidden rounded-full border-2 border-glass-border bg-glass-fill transition-all hover:border-primary/40 disabled:cursor-not-allowed"
        aria-label="Click to upload avatar"
      >
        {displayUrl ? (
          <img
            src={displayUrl}
            alt="Avatar preview"
            className="h-full w-full object-cover"
          />
        ) : (
          <div className="flex h-full w-full items-center justify-center bg-glass-fill-elevated">
            <Camera
              className="h-6 w-6 text-foreground-secondary"
              strokeWidth={1.5}
            />
          </div>
        )}

        {/* Hover overlay */}
        {!uploading && (
          <div className="absolute inset-0 flex items-center justify-center bg-black/50 opacity-0 transition-opacity group-hover:opacity-100">
            <Camera className="h-5 w-5 text-white" strokeWidth={1.5} />
          </div>
        )}

        {/* Upload progress overlay */}
        {uploading && (
          <div className="absolute inset-0 flex items-center justify-center bg-black/60">
            <div className="text-center">
              <div className="text-[14px] font-medium text-white">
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

type Visibility = "private" | "link-only" | "public";

export default function SettingsPage() {
  const { user } = useAuthStore();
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

  // Profile
  const [name, setName] = useState("");
  const [oneLiner, setOneLiner] = useState("");
  const [track, setTrack] = useState<"builder" | "impact">("builder");
  const [skills, setSkills] = useState<string[]>([]);
  const [skillDraft, setSkillDraft] = useState("");
  const [avatarUrl, setAvatarUrl] = useState("");

  // Privacy (immediate save)
  const [visibility, setVisibility] = useState<Visibility>("link-only");
  const [showInDirectory, setShowInDirectory] = useState(true);
  const [logVisible, setLogVisible] = useState(true);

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
    setVisibility(privacy === "public" ? "public" : "private");
    // Privacy toggles default to true if not set
    setShowInDirectory(b.showInDirectory ?? true);
    setLogVisible(b.logVisible ?? true);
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

  // ── Smooth-scroll sidenav ──
  const onSelect = (id: SectionId) => {
    setActive(id);
    const el = document.getElementById(id);
    if (el) {
      el.scrollIntoView({ behavior: "smooth", block: "start" });
    }
  };

  // Highlight active section on scroll using IntersectionObserver
  const containerRef = useRef<HTMLDivElement | null>(null);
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
        toast.success("Profile saved.");
      }
    } finally {
      setSavingProfile(false);
    }
  };

  // Privacy / notification toggles save immediately
  const onVisibilityChange = (next: Visibility) => {
    setVisibility(next);
    void persistBuilder({
      privacy: next === "public" ? "public" : "private",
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
      window.location.href = "/";
    } catch (err) {
      logger.error("Account deletion error", err);
      toast.error("Failed to delete account. Please contact support.");
    }
  };

  if (loading) {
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

  if (!originalBuilder) {
    return (
      <div className="flex min-h-dvh items-center justify-center px-6">
        <p className="text-[14px] text-foreground-secondary">
          No builder profile found.
        </p>
      </div>
    );
  }

  return (
    <div className="relative min-h-dvh">
      <div
        ref={containerRef}
        className="relative z-10 px-8 py-10 md:px-12 md:pl-24"
      >
        <div className="mx-auto max-w-[1000px]">
          {/* Title */}
          <m.div
            initial={{ opacity: 0, y: 20 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.35, ease: [0, 0, 0.58, 1] }}
            className="mb-8 space-y-1"
          >
            <h1 className="text-[28px] font-bold tracking-[-0.01em] text-foreground font-[family-name:var(--font-geist)]">
              Settings
            </h1>
            <p className="text-[14px] text-foreground-secondary">
              Account, profile, privacy, notifications, integrations.
            </p>
          </m.div>

          <div className="flex gap-8">
            <Sidenav active={active} onSelect={onSelect} />

            <div className="flex-1 max-w-[680px] space-y-6">
              {/* Account */}
              <SectionCard id="account" title="Account">
                {/* Email */}
                <div className="rounded-[14px] border border-glass-border bg-glass-fill px-4 py-3">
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
                        <button
                          type="button"
                          disabled={savingEmail}
                          onClick={() => void handleChangeEmail()}
                          className="inline-flex h-9 items-center rounded-[12px] border border-glass-border bg-glass-fill-elevated px-4 text-[13px] font-medium text-foreground transition-colors hover:bg-glass-fill-strong disabled:opacity-40"
                        >
                          {savingEmail ? "Updating..." : "Update email"}
                        </button>
                      </div>
                    </div>
                  )}
                </div>

                {/* Password */}
                <div className="rounded-[14px] border border-glass-border bg-glass-fill px-4 py-3">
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
                        <p className="text-[12px] text-destructive">
                          {pwdError}
                        </p>
                      )}
                      <div className="flex justify-end">
                        <button
                          type="button"
                          disabled={savingPwd}
                          onClick={() => void handleChangePassword()}
                          className="inline-flex h-9 items-center rounded-[12px] border border-glass-border bg-glass-fill-elevated px-4 text-[13px] font-medium text-foreground transition-colors hover:bg-glass-fill-strong disabled:opacity-40"
                        >
                          {savingPwd ? "Updating..." : "Update password"}
                        </button>
                      </div>
                    </div>
                  )}
                </div>

                {/* Handle */}
                <div className="rounded-[14px] border border-glass-border bg-glass-fill px-4 py-3">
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
                          handle.length >= 3
                            ? "Handle valid"
                            : "Handle too short"
                        }
                      />
                    </div>
                  )}
                </div>

                {/* LinkedIn */}
                <div className="flex items-center justify-between gap-4 rounded-[14px] border border-glass-border bg-glass-fill px-4 py-3">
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
                </div>

                <div className="flex justify-end pt-1">
                  <button
                    type="button"
                    disabled={!accountDirty || savingAccount}
                    onClick={() => void handleSaveAccount()}
                    className="inline-flex h-10 items-center rounded-[12px] border border-glass-border bg-glass-fill-elevated px-5 text-[13px] font-medium text-foreground transition-colors hover:bg-glass-fill-strong disabled:opacity-40"
                  >
                    {savingAccount ? "Saving..." : "Save account changes"}
                  </button>
                </div>
              </SectionCard>

              {/* Profile */}
              <SectionCard id="profile" title="Profile">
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
                          className={`flex items-center justify-between rounded-[14px] border px-4 py-3 text-left text-[14px] transition-colors ${
                            isOn
                              ? "border-primary/40 bg-glass-fill-elevated text-foreground"
                              : "border-glass-border bg-glass-fill text-foreground-secondary hover:text-foreground"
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
                  <div className="flex flex-wrap items-center gap-2 rounded-[14px] border border-glass-border bg-glass-fill p-3">
                    {skills.map((s) => (
                      <span
                        key={s}
                        className="inline-flex items-center gap-1 rounded-full bg-glass-fill-elevated px-2.5 py-1 text-[12px] font-medium text-foreground"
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
                  </div>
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
                  <button
                    type="button"
                    disabled={savingProfile}
                    onClick={() => void handleSaveProfile()}
                    className="inline-flex h-10 items-center rounded-[12px] border border-glass-border bg-glass-fill-elevated px-5 text-[13px] font-medium text-foreground transition-colors hover:bg-glass-fill-strong disabled:opacity-40"
                  >
                    {savingProfile ? "Saving..." : "Save profile"}
                  </button>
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
                        value: "link-only",
                        label: "Link-only (anyone with the link)",
                        description:
                          "Anyone with your direct URL can view it. Not indexed.",
                      },
                      {
                        value: "public",
                        label: "Public (discoverable)",
                        description:
                          "Your page appears in search and in the Buffalo directory.",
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
                        className={`flex w-full items-start gap-3 rounded-[14px] border px-4 py-3 text-left transition-colors ${
                          isOn
                            ? "border-primary/40 bg-glass-fill-elevated"
                            : "border-glass-border bg-glass-fill hover:bg-glass-fill-elevated"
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
                  label="Show in builders directory"
                  description="Appear in the public builders directory at buffaloprojects.com/builders."
                  checked={showInDirectory}
                  onChange={(v) => onPrivacyToggle("directory", v)}
                />
                <ToggleRow
                  label="Work log visibility"
                  description="Show your work entries on your project page."
                  checked={logVisible}
                  onChange={(v) => onPrivacyToggle("log", v)}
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

              {/* Integrations */}
              <SectionCard id="integrations" title="Integrations">
                <div className="-mt-1 mb-1 flex justify-end">
                  <a
                    href="/dashboard/integrations"
                    className="text-[13px] font-medium text-foreground-secondary transition-colors hover:text-foreground"
                  >
                    Manage in full
                  </a>
                </div>
                {[
                  {
                    name: "GitHub",
                    connected: Boolean(originalBuilder.githubUsername),
                  },
                  {
                    name: "URL Monitor",
                    connected: Boolean(originalBuilder.projectUrl),
                  },
                  { name: "Resend / Email", connected: true },
                  { name: "LinkedIn", connected: linkedinConnected },
                ].map((row) => (
                  <div
                    key={row.name}
                    className="flex items-center justify-between gap-4 rounded-[14px] border border-glass-border bg-glass-fill px-4 py-3"
                  >
                    <div className="flex items-center gap-2">
                      <span
                        className={`inline-block h-2 w-2 rounded-full ${
                          row.connected
                            ? "bg-success"
                            : "bg-foreground-secondary"
                        }`}
                      />
                      <span className="text-[14px] text-foreground">
                        {row.name}
                      </span>
                    </div>
                    <span className="text-[13px] text-foreground-secondary">
                      {row.connected ? "Connected" : "Not connected"}
                    </span>
                  </div>
                ))}
              </SectionCard>

              {/* Danger zone */}
              <SectionCard id="danger" title="Danger zone" danger>
                <div className="flex items-center justify-between gap-4 rounded-[14px] border border-destructive/20 bg-glass-fill px-4 py-3">
                  <div className="min-w-0 flex-1">
                    <p className="text-[14px] font-medium text-destructive">
                      Delete account
                    </p>
                    <p className="mt-0.5 text-[13px] text-foreground-secondary">
                      Permanently delete your account and all data. This cannot
                      be undone.
                    </p>
                  </div>
                  <button
                    type="button"
                    onClick={() => setDeleteOpen(true)}
                    className="inline-flex h-9 items-center rounded-[12px] border border-destructive/30 bg-destructive/10 px-4 text-[13px] font-medium text-destructive transition-colors hover:bg-destructive/20"
                  >
                    Delete account
                  </button>
                </div>
              </SectionCard>
            </div>
          </div>
        </div>
      </div>

      {/* Delete confirm dialog */}
      {deleteOpen && (
        <div
          role="dialog"
          aria-modal="true"
          aria-labelledby="delete-account-title"
          className="fixed inset-0 z-50 flex items-center justify-center px-4"
        >
          <button
            type="button"
            aria-label="Close dialog"
            onClick={() => setDeleteOpen(false)}
            className="absolute inset-0 cursor-default backdrop-blur-[8px]"
            style={{ background: "rgba(10,13,20,0.6)" }}
          />
          <div className="relative w-full max-w-[440px] rounded-[20px] border border-glass-border-strong bg-glass-fill-strong p-6 shadow-[0_24px_60px_rgba(0,0,0,0.4)] backdrop-blur-[56px]">
            <h2
              id="delete-account-title"
              className="text-[18px] font-semibold text-destructive font-[family-name:var(--font-geist)]"
            >
              Delete account
            </h2>
            <p className="mt-2 text-[14px] text-foreground-secondary">
              This is permanent. To confirm, type your handle{" "}
              <span className="text-foreground">{originalBuilder.handle}</span>{" "}
              below.
            </p>
            <input
              type="text"
              value={deleteConfirmText}
              onChange={(e) => setDeleteConfirmText(e.target.value)}
              placeholder={originalBuilder.handle ?? "your-handle"}
              className="mt-4 h-10 w-full rounded-[12px] border border-glass-border bg-glass-fill px-3 text-[14px] text-foreground placeholder:text-foreground-secondary outline-none focus:border-destructive/40"
            />
            <div className="mt-5 flex justify-end gap-2">
              <button
                type="button"
                onClick={() => {
                  setDeleteOpen(false);
                  setDeleteConfirmText("");
                }}
                className="inline-flex h-9 items-center rounded-[12px] px-4 text-[13px] font-medium text-foreground-secondary transition-colors hover:text-foreground"
              >
                Cancel
              </button>
              <button
                type="button"
                disabled={deleteConfirmText !== originalBuilder.handle}
                onClick={() => void handleDelete()}
                className="inline-flex h-9 items-center rounded-[12px] bg-destructive/15 border border-destructive/30 px-4 text-[13px] font-semibold text-destructive transition-colors hover:bg-destructive/25 disabled:opacity-40"
              >
                Delete forever
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
