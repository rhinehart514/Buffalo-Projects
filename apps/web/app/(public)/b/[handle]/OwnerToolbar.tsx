"use client";

import {
  Check,
  ChevronDown,
  ChevronUp,
  Eye,
  EyeOff,
  Loader2,
  SlidersHorizontal,
} from "lucide-react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useCallback, useEffect, useState } from "react";

import { Badge, Button, Card } from "@/components/ui-next";
import {
  DEFAULT_PROFILE_THEME,
  PROFILE_THEME_LABELS,
  PROFILE_THEME_SWATCH,
  PROFILE_THEMES,
  type ProfileTheme,
} from "@/constants/profileThemes";
import {
  parseSectionOrder,
  SECTION_DESCRIPTIONS,
  SECTION_LABELS,
  sectionItemsToOrder,
  type SectionItem,
} from "@/constants/proofPageSections";
import { getIdToken } from "@/lib/getIdToken";
import { withViewTransition } from "@/lib/viewTransitions";
import type { Track } from "@/types/domain";

interface Props {
  builderUid: string;
  /** The record's live visibility ("public" | "link"), from the server page. */
  privacy?: string;
  /** Stored section order (with "-" hidden markers); drives the customize panel. */
  sectionOrder?: string[];
  theme?: ProfileTheme;
  track?: Track;
}

const PRIVACY_LABELS: Record<string, string> = {
  public: "Public",
  link: "Link-only",
};

export function OwnerToolbar({
  builderUid,
  privacy,
  sectionOrder,
  theme,
  track,
}: Props) {
  const router = useRouter();
  const [isOwner, setIsOwner] = useState(false);
  const [copied, setCopied] = useState<string | null>(null);
  const [showCustomize, setShowCustomize] = useState(false);
  const [saving, setSaving] = useState(false);

  // Local, optimistic copies of what the customize panel edits.
  const [items, setItems] = useState<SectionItem[]>(() =>
    parseSectionOrder(sectionOrder, track),
  );
  const [activeTheme, setActiveTheme] = useState<ProfileTheme>(
    theme ?? DEFAULT_PROFILE_THEME,
  );

  // Re-sync if the server page sends fresh values (e.g. after router.refresh()).
  useEffect(() => {
    setItems(parseSectionOrder(sectionOrder, track));
  }, [sectionOrder, track]);
  useEffect(() => {
    setActiveTheme(theme ?? DEFAULT_PROFILE_THEME);
  }, [theme]);

  useEffect(() => {
    import("firebase/auth")
      .then(({ getAuth, onAuthStateChanged }) => {
        const auth = getAuth();
        const unsub = onAuthStateChanged(auth, (user) => {
          setIsOwner(user?.uid === builderUid);
        });
        return unsub;
      })
      .catch(() => {
        // Firebase not initialized
      });
  }, [builderUid]);

  const copyText = useCallback(async (text: string, label: string) => {
    try {
      await navigator.clipboard.writeText(text);
      setCopied(label);
      setTimeout(() => setCopied(null), 2000);
    } catch (_err) {
      const input = document.createElement("input");
      input.value = text;
      document.body.appendChild(input);
      input.select();
      try {
        document.execCommand("copy");
        setCopied(label);
        setTimeout(() => setCopied(null), 2000);
      } catch (_err) {
        /* unable */
      }
      document.body.removeChild(input);
    }
  }, []);

  // Persist a change to the live record, then refresh the server page so the
  // change is reflected on the real profile (not just this panel).
  const persist = useCallback(
    async (updates: Record<string, unknown>) => {
      setSaving(true);
      try {
        const token = await getIdToken();
        if (!token) {
          return;
        }
        const res = await fetch("/api/builder", {
          method: "PUT",
          headers: {
            "Content-Type": "application/json",
            Authorization: `Bearer ${token}`,
          },
          body: JSON.stringify(updates),
        });
        if (res.ok) {
          router.refresh();
        }
      } catch (_err) {
        /* leave optimistic state; next action retries */
      } finally {
        setSaving(false);
      }
    },
    [router],
  );

  const commitItems = useCallback(
    (next: SectionItem[]) => {
      setItems(next);
      void persist({ sectionOrder: sectionItemsToOrder(next) });
    },
    [persist],
  );

  const moveItem = useCallback(
    (index: number, dir: -1 | 1) => {
      const target = index + dir;
      if (target < 0 || target >= items.length) {
        return;
      }
      const next = [...items];
      const [moved] = next.splice(index, 1);
      next.splice(target, 0, moved!);
      commitItems(next);
    },
    [items, commitItems],
  );

  const toggleVisible = useCallback(
    (id: string) => {
      commitItems(
        items.map((it) =>
          it.id === id ? { ...it, visible: !it.visible } : it,
        ),
      );
    },
    [items, commitItems],
  );

  const pickTheme = useCallback(
    (next: ProfileTheme) => {
      if (next === activeTheme) {
        return;
      }
      // Apply the theme to the page immediately (the server attribute only
      // updates after persist + router.refresh, which re-sends the same
      // value) and let the browser crossfade the whole record between
      // themes instead of hard-repainting.
      withViewTransition(() => {
        setActiveTheme(next);
        document
          .querySelector("[data-profile-theme]")
          ?.setAttribute("data-profile-theme", next);
      });
      void persist({ theme: next });
    },
    [activeTheme, persist],
  );

  if (!isOwner) {
    return null;
  }

  const pageUrl = window.location.href;
  const applicationSnippet = `Here is my Buffalo Projects project page with projects, evidence, and vouches: ${pageUrl}\n\nIt ties project evidence, milestones, skills, and validation to real work.`;

  return (
    <div
      aria-label="Owner-only page tools"
      className="fixed bottom-4 left-1/2 z-50 flex w-[calc(100%-2rem)] max-w-lg -translate-x-1/2 flex-col gap-2 sm:w-auto"
    >
      {/* ── Customize panel (opens above the toolbar) ───────────────── */}
      {showCustomize && (
        <Card
          variant="raised"
          padding="sm"
          className="flex flex-col gap-3 border-border bg-card/80 shadow-[inset_0_1px_0_0_rgba(255,255,255,0.06),0_8px_32px_-8px_rgba(0,0,0,0.5)] backdrop-blur-xl sm:px-4 sm:py-3"
        >
          {/* Blocks: show/hide + reorder. Constrained to the real block set, so
              the page can't be made empty or ugly — only arranged. */}
          <div className="flex flex-col gap-1.5">
            <p className="text-[10px] uppercase tracking-wider text-foreground-secondary/60">
              Blocks
            </p>
            <ul className="flex flex-col">
              {items.map((item, index) => (
                <li key={item.id} className="flex items-center gap-2 py-1.5">
                  <button
                    type="button"
                    onClick={() => toggleVisible(item.id)}
                    aria-label={item.visible ? "Hide block" : "Show block"}
                    aria-pressed={item.visible}
                    className="flex size-6 shrink-0 items-center justify-center rounded-md text-foreground-secondary transition-colors hover:bg-muted hover:text-foreground"
                  >
                    {item.visible ? (
                      <Eye size={14} strokeWidth={1.7} />
                    ) : (
                      <EyeOff size={14} strokeWidth={1.7} />
                    )}
                  </button>
                  <span className="min-w-0 flex-1">
                    <span
                      className={`block text-[13px] leading-tight ${
                        item.visible
                          ? "text-foreground"
                          : "text-foreground-tertiary line-through"
                      }`}
                    >
                      {SECTION_LABELS[item.id]}
                    </span>
                    <span className="block text-[10.5px] leading-tight text-foreground-tertiary">
                      {SECTION_DESCRIPTIONS[item.id]}
                    </span>
                  </span>
                  <span className="flex shrink-0 items-center">
                    <button
                      type="button"
                      onClick={() => moveItem(index, -1)}
                      disabled={index === 0}
                      aria-label="Move up"
                      className="flex size-6 items-center justify-center rounded-md text-foreground-secondary transition-colors hover:bg-muted hover:text-foreground disabled:pointer-events-none disabled:opacity-30"
                    >
                      <ChevronUp size={14} strokeWidth={1.7} />
                    </button>
                    <button
                      type="button"
                      onClick={() => moveItem(index, 1)}
                      disabled={index === items.length - 1}
                      aria-label="Move down"
                      className="flex size-6 items-center justify-center rounded-md text-foreground-secondary transition-colors hover:bg-muted hover:text-foreground disabled:pointer-events-none disabled:opacity-30"
                    >
                      <ChevronDown size={14} strokeWidth={1.7} />
                    </button>
                  </span>
                </li>
              ))}
            </ul>
          </div>

          {/* Theme: curated presets only — autonomy over tone, never a color
              picker, so it always stays on-brand. */}
          <div className="flex flex-col gap-1.5 border-t border-border pt-2.5">
            <p className="text-[10px] uppercase tracking-wider text-foreground-secondary/60">
              Theme
            </p>
            <div className="flex flex-wrap gap-2">
              {PROFILE_THEMES.map((t) => {
                const selected = t === activeTheme;
                return (
                  <button
                    key={t}
                    type="button"
                    onClick={() => pickTheme(t)}
                    aria-pressed={selected}
                    className={`flex items-center gap-2 rounded-button border px-2.5 py-1.5 text-[12px] transition-colors ${
                      selected
                        ? "border-success/60 text-foreground"
                        : "border-border text-foreground-secondary hover:text-foreground"
                    }`}
                  >
                    <span
                      aria-hidden
                      className="size-3.5 rounded-full border border-border"
                      style={{ background: PROFILE_THEME_SWATCH[t] }}
                    />
                    {PROFILE_THEME_LABELS[t]}
                    {selected && <Check size={12} strokeWidth={2.4} />}
                  </button>
                );
              })}
            </div>
          </div>
        </Card>
      )}

      {/* ── The toolbar ─────────────────────────────────────────────── */}
      <Card
        variant="raised"
        padding="sm"
        className="flex flex-col gap-1 border-border bg-card/65 shadow-[inset_0_1px_0_0_rgba(255,255,255,0.06),0_8px_32px_-8px_rgba(0,0,0,0.5)] backdrop-blur-xl sm:px-4 sm:py-3"
      >
        {/* Nav row */}
        <div className="flex flex-wrap items-center justify-center gap-x-2 gap-y-1">
          <Badge
            variant="secondary"
            appearance="light"
            size="xs"
            className="mr-1 uppercase tracking-[0.12em]"
          >
            Owner tools
          </Badge>
          {privacy && PRIVACY_LABELS[privacy] && (
            <Link
              href="/app/settings"
              aria-label="Record visibility — change in settings"
              title="Change visibility in settings"
            >
              <Badge
                variant={privacy === "public" ? "success" : "secondary"}
                appearance="light"
                size="xs"
                className="mr-1 uppercase tracking-[0.12em]"
              >
                {PRIVACY_LABELS[privacy]}
              </Badge>
            </Link>
          )}
          <Button
            type="button"
            variant={showCustomize ? "primary" : "secondary"}
            size="sm"
            leftIcon={
              saving ? (
                <Loader2 size={13} className="animate-spin" />
              ) : (
                <SlidersHorizontal size={13} />
              )
            }
            onClick={() => setShowCustomize((v) => !v)}
            className="h-7 px-3 text-xs"
          >
            Customize
          </Button>
          <Button asChild size="sm" className="h-7 px-4 text-xs">
            <Link href={`/b/${window.location.pathname.split("/b/")[1]}/edit`}>
              Edit page
            </Link>
          </Button>
          <span className="hidden text-border sm:inline">|</span>
          <Button
            asChild
            variant="ghost"
            size="sm"
            className="h-7 px-2 text-xs"
          >
            <Link href="/app">Workspace</Link>
          </Button>
        </div>
        {/* Send your work row */}
        <div className="flex flex-wrap items-center justify-center gap-x-2 gap-y-1 border-t border-border pt-1.5">
          <span className="mr-1 text-[10px] uppercase tracking-wider text-foreground-secondary/50">
            Send your work
          </span>
          <Button
            type="button"
            variant="ghost"
            size="sm"
            onClick={() => void copyText(pageUrl, "link")}
            className="min-h-11 min-w-11 text-[11px]"
          >
            {copied === "link" ? "Copied!" : "Copy link"}
          </Button>
          <span className="text-border">·</span>
          <Button
            type="button"
            variant="ghost"
            size="sm"
            onClick={() => void copyText(applicationSnippet, "app")}
            className="min-h-11 min-w-11 text-[11px]"
          >
            {copied === "app" ? "Copied!" : "Copy for application"}
          </Button>
        </div>
      </Card>
    </div>
  );
}
