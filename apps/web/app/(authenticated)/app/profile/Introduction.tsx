"use client";
import Image from "next/image";
import { Link } from "next-view-transitions";
import { useEffect, useState } from "react";

import { AvatarUpload } from "./AvatarUpload";
import styles from "./Introduction.module.css";
import {
  detailsPatch,
  draftFromBuilder,
  hasDetailsChanges,
} from "./profileDetails";
import { ProfileDetailsFields } from "./ProfileDetailsFields";

import { Button } from "@/components/ui/Button";
import { Input } from "@/components/ui/Input";
import {
  resolveBuilderPrivacy,
  type BuilderPrivacy,
} from "@/domain/builderPrivacy";
import { ArrowRight, ArrowUpRight } from "@/icons";
import { getIdToken } from "@/lib/http/getIdToken";
import { profilePrivacyResponseSchema } from "@/lib/profilePrivacyResponse";
import { emitBuilderChanged } from "@/lib/projectEvents";
import { useAuthStore } from "@/stores/authStore";
import type { Builder } from "@/domain/builderContract";

async function request(path: string, method = "GET", body?: unknown) {
  const token = await getIdToken();
  if (!token) {
    throw new Error("Sign in to edit your introduction.");
  }
  const response = await fetch(path, {
    method,
    headers: {
      Authorization: `Bearer ${token}`,
      "Content-Type": "application/json",
    },
    ...(body ? { body: JSON.stringify(body) } : {}),
    signal: AbortSignal.timeout(20000),
  });
  const data = (await response.json()) as { error?: string; builder?: Builder };
  if (!response.ok) {
    throw new Error(data.error ?? "Could not save. Your edits are still here.");
  }
  return data;
}

/** The introduction editor, opened from the profile's Edit button. */
export function Introduction({
  onDirtyChange,
  onBusyChange,
}: {
  onDirtyChange?: (dirty: boolean) => void;
  onBusyChange?: (busy: boolean) => void;
}) {
  const uid = useAuthStore((s) => s.user?.uid);
  const [builder, setBuilder] = useState<Builder | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [attempt, setAttempt] = useState(0);
  useEffect(() => {
    let active = true;
    if (!uid) {
      return;
    }
    setLoading(true);
    setError("");
    void request("/api/builder")
      .then((data) => {
        if (active) {
          setBuilder(data.builder ?? null);
        }
      })
      .catch(() => {
        if (active) {
          setError("Your introduction couldn’t load. Try again.");
        }
      })
      .finally(() => {
        if (active) {
          setLoading(false);
        }
      });
    return () => {
      active = false;
    };
  }, [uid, attempt]);
  return (
    <div className={`${styles["page"]} ${styles["modal"]}`}>
      {loading ? (
        <p role="status">Loading your introduction…</p>
      ) : error ? (
        <div role="alert">
          <p>{error}</p>
          <Button onClick={() => setAttempt((v) => v + 1)}>Try again</Button>
        </div>
      ) : builder ? (
        <IntroductionEditor
          key={builder.uid}
          builder={builder}
          onSaved={setBuilder}
          onDirtyChange={onDirtyChange}
          onBusyChange={onBusyChange}
        />
      ) : (
        <>
          <h1>Start with an introduction.</h1>
          <Link href="/join?start=account&redirect=%2Fapp%2Fprofile">
            Set up your profile <ArrowRight size={16} aria-hidden />
          </Link>
        </>
      )}
    </div>
  );
}
function IntroductionEditor({
  builder,
  onSaved,
  onDirtyChange,
  onBusyChange,
}: {
  builder: Builder;
  onSaved: (builder: Builder) => void;
  onDirtyChange?: (dirty: boolean) => void;
  onBusyChange?: (busy: boolean) => void;
}) {
  const [name, setName] = useState(builder.name);
  const [intro, setIntro] = useState(builder.oneLiner ?? "");
  const [avatar, setAvatar] = useState(builder.avatarUrl ?? "");
  const [failedAvatar, setFailedAvatar] = useState<string>();
  const [sharingDirty, setSharingDirty] = useState(false);
  const [sharingBusy, setSharingBusy] = useState(false);
  const [handle, setHandle] = useState(builder.handle);
  const [tags, setTags] = useState((builder.tags ?? []).join(", "));
  const [details, setDetails] = useState(() => draftFromBuilder(builder));
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [saved, setSaved] = useState(false);
  const skillValues = [
    ...new Set(
      tags
        .split(",")
        .map((t) => t.trim())
        .filter(Boolean),
    ),
  ];
  const dirty =
    name.trim() !== builder.name ||
    intro.trim() !== (builder.oneLiner ?? "") ||
    avatar !== (builder.avatarUrl ?? "") ||
    handle.trim() !== builder.handle ||
    JSON.stringify(skillValues) !== JSON.stringify(builder.tags ?? []) ||
    hasDetailsChanges(details, builder);
  useEffect(() => {
    onDirtyChange?.(dirty || sharingDirty);
  }, [dirty, sharingDirty, onDirtyChange]);
  useEffect(() => {
    onBusyChange?.(busy || sharingBusy);
  }, [busy, sharingBusy, onBusyChange]);
  const reset = () => {
    setName(builder.name);
    setIntro(builder.oneLiner ?? "");
    setAvatar(builder.avatarUrl ?? "");
    setHandle(builder.handle);
    setTags((builder.tags ?? []).join(", "));
    setDetails(draftFromBuilder(builder));
    setError("");
    setSaved(false);
  };
  return (
    <>
      <div className={styles["composition"]}>
        <section
          className={styles["preview"]}
          aria-label="Introduction preview"
        >
          <div className={styles["previewMeta"]}>
            <span>
              {avatar && failedAvatar !== avatar ? (
                <Image
                  unoptimized
                  src={avatar}
                  alt=""
                  width={64}
                  height={64}
                  onError={() => setFailedAvatar(avatar)}
                />
              ) : (
                <span className={styles["initials"]}>
                  {name
                    .trim()
                    .split(/\s+/)
                    .map((n) => n[0])
                    .slice(0, 2)
                    .join("") || "You"}
                </span>
              )}
            </span>
            <span>@{handle || "your-name"}</span>
          </div>
          <h2>{name || "Your name"}</h2>
          <p>
            {intro || "What do you do? What do you care about? Start there."}
          </p>
          {skillValues.length > 0 && (
            <ul>
              {skillValues.map((skill) => (
                <li key={skill}>{skill}</li>
              ))}
            </ul>
          )}
          <div className={styles["previewFoot"]}>
            <span>Buffalo Projects</span>
            <span>{dirty ? "Draft" : "Saved introduction"}</span>
          </div>
        </section>
        <form
          className={styles["editor"]}
          onSubmit={(e) => {
            e.preventDefault();
            // Validate the optional fields before any write so a bad link
            // never leaves a half-saved profile behind.
            const extra = detailsPatch(details, builder);
            if (!extra.ok) {
              setError(extra.error);
              setSaved(false);
              return;
            }
            void (async () => {
              setBusy(true);
              setError("");
              setSaved(false);
              try {
                if (handle.trim() !== builder.handle) {
                  const renamed = await request("/api/builder", "PUT", {
                    handle: handle.trim(),
                  });
                  if (!renamed.builder) {
                    throw new Error("Could not confirm the new address.");
                  }
                  onSaved(renamed.builder);
                }
                const result = await request("/api/builder", "PUT", {
                  name: name.trim(),
                  oneLiner: intro.trim(),
                  avatarUrl: avatar,
                  tags: skillValues,
                  ...extra.patch,
                });
                if (!result.builder) {
                  throw new Error("Could not confirm the save. Try again.");
                }
                onSaved(result.builder);
                setTags((result.builder.tags ?? []).join(", "));
                setDetails(draftFromBuilder(result.builder));
                emitBuilderChanged();
                setSaved(true);
              } catch (err) {
                setError(
                  err instanceof Error
                    ? err.message
                    : "Could not save. Try again.",
                );
              } finally {
                setBusy(false);
              }
            })();
          }}
        >
          <fieldset disabled={busy}>
            <label htmlFor="intro-name">Name</label>
            <Input
              id="intro-name"
              value={name}
              onChange={(e) => {
                setName(e.target.value);
                setSaved(false);
              }}
              required
              maxLength={100}
              autoComplete="name"
            />
            <label htmlFor="intro-text">In your own words</label>
            <textarea
              id="intro-text"
              value={intro}
              onChange={(e) => {
                setIntro(e.target.value);
                setSaved(false);
              }}
              maxLength={280}
              rows={4}
              placeholder="What you make, what you know, or what you’re working toward."
            />
            <div className={styles["photo"]}>
              <span>Photo</span>
              <AvatarUpload
                userId={builder.uid}
                currentAvatarUrl={avatar}
                onUploadComplete={setAvatar}
              />
            </div>
            <details>
              <summary>Skills &amp; profile address</summary>
              <label htmlFor="intro-skills">Skills, separated by commas</label>
              <Input
                id="intro-skills"
                value={tags}
                onChange={(e) => setTags(e.target.value)}
                maxLength={500}
              />
              <label htmlFor="intro-handle">Profile address</label>
              <Input
                id="intro-handle"
                value={handle}
                onChange={(e) => setHandle(e.target.value)}
                required
                minLength={3}
                maxLength={30}
              />
              <p className={styles["caption"]}>
                buffaloprojects.com/b/{handle}
              </p>
            </details>
            <ProfileDetailsFields
              draft={details}
              onChange={(next) => {
                setDetails(next);
                setSaved(false);
              }}
            />
          </fieldset>
          <div className={styles["actions"]}>
            <Button
              type="submit"
              disabled={
                busy || !dirty || !name.trim() || handle.trim().length < 3
              }
            >
              {busy ? "Saving…" : "Save introduction"}
            </Button>
            {dirty && (
              <Button variant="ghost" disabled={busy} onClick={reset}>
                Discard changes
              </Button>
            )}
          </div>
          <p role="status" className={styles["caption"]}>
            {saved ? "Introduction saved." : dirty ? "Unsaved changes" : ""}
          </p>
          {error && <p role="alert">{error}</p>}
        </form>
      </div>
      <details>
        <summary>Profile visibility</summary>
        <Sharing
          builder={builder}
          onDirtyChange={setSharingDirty}
          onBusyChange={setSharingBusy}
        />
      </details>
    </>
  );
}
function Sharing({
  builder,
  onDirtyChange,
  onBusyChange,
}: {
  builder: Builder;
  onDirtyChange?: (dirty: boolean) => void;
  onBusyChange?: (busy: boolean) => void;
}) {
  const [visibility, setVisibility] = useState<BuilderPrivacy>(
    resolveBuilderPrivacy(builder.privacy),
  );
  const [choice, setChoice] = useState<BuilderPrivacy>(visibility);
  const [shareToken, setShareToken] = useState<string>();
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");
  useEffect(() => {
    onDirtyChange?.(choice !== visibility);
  }, [choice, visibility, onDirtyChange]);
  useEffect(() => {
    onBusyChange?.(busy);
  }, [busy, onBusyChange]);
  useEffect(() => {
    let active = true;
    if (visibility !== "link") {
      return;
    }
    void request("/api/builder/me/privacy")
      .then((result) => {
        const parsed = profilePrivacyResponseSchema.parse(result);
        if (active) {
          setShareToken(parsed.shareToken);
        }
      })
      .catch(() => {
        if (active) {
          setError(
            "Could not load the share link. Try saving the sharing choice again.",
          );
        }
      });
    return () => {
      active = false;
    };
  }, [visibility]);
  const update = async (rotate = false) => {
    setBusy(true);
    setError("");
    setNotice("");
    try {
      const result = profilePrivacyResponseSchema.parse(
        await request(
          "/api/builder/me/privacy",
          rotate ? "PATCH" : "POST",
          rotate ? undefined : { privacy: choice },
        ),
      );
      if (result.privacy === "link" && !result.shareToken) {
        throw new Error("Could not confirm the share link.");
      }
      setVisibility(result.privacy);
      setChoice(result.privacy);
      setShareToken(result.shareToken);
      emitBuilderChanged();
      setNotice(
        rotate
          ? "Share link replaced. The previous link no longer works."
          : "Sharing choice saved.",
      );
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not save sharing.");
    } finally {
      setBusy(false);
    }
  };
  const href =
    visibility === "public"
      ? `/b/${builder.handle}`
      : visibility === "link" && shareToken
        ? `/b/${builder.handle}?token=${encodeURIComponent(shareToken)}`
        : null;
  return (
    <section className={styles["sharing"]} aria-labelledby="sharing-heading">
      <div>
        <h2 id="sharing-heading">Who can see it?</h2>
        <p>
          Your profile shares your introduction and the work you publish.
          Private projects and notes stay private.
        </p>
      </div>
      <div>
        <label htmlFor="intro-visibility">Profile visibility</label>
        <select
          id="intro-visibility"
          disabled={busy}
          value={choice}
          onChange={(e) => setChoice(e.target.value as BuilderPrivacy)}
        >
          <option value="private">Only me</option>
          <option value="link">People with the link</option>
          <option value="public">Anyone · public profile</option>
        </select>
        <div className={styles["actions"]}>
          <Button
            variant="secondary"
            disabled={busy || (choice === visibility && !error)}
            onClick={() => {
              void update();
            }}
          >
            {busy ? "Saving…" : "Save sharing choice"}
          </Button>
          {
            <Link
              className={styles["back"]}
              href={href ?? "/app/profile-preview"}
              target="_blank"
              rel="noopener noreferrer"
            >
              {href ? "View saved profile" : "Preview saved profile"}{" "}
              <ArrowUpRight size={16} aria-hidden />
            </Link>
          }
        </div>
        {visibility === "link" && (
          <details>
            <summary>Manage share link</summary>
            {href && (
              <Button
                variant="secondary"
                size="sm"
                onClick={() => {
                  void navigator.clipboard
                    .writeText(`${window.location.origin}${href}`)
                    .then(() => setNotice("Link copied."))
                    .catch(() =>
                      setError(
                        "Could not copy the link. Open your saved profile and copy its address.",
                      ),
                    );
                }}
              >
                Copy link
              </Button>
            )}
            <p className={styles["caption"]}>
              Replacing the link stops the old one from working.
            </p>
            <Button
              variant="ghost"
              size="sm"
              disabled={busy}
              onClick={() => {
                void update(true);
              }}
            >
              Replace share link
            </Button>
          </details>
        )}
        <p role="status" className={styles["caption"]}>
          {notice}
        </p>
        {error && <p role="alert">{error}</p>}
      </div>
    </section>
  );
}
