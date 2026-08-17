"use client";

import {
  Bell,
  ChevronRight,
  Command,
  EyeOff,
  Globe,
  Lock,
  Search,
  Shield,
  Sparkles,
  UserRound,
  Webhook,
} from "lucide-react";
import { useEffect, useMemo, useState } from "react";

import { Badge } from "@/components/ui/Badge";
import { Button } from "@/components/ui/Button";
import { Input } from "@/components/ui/Input";
import { Switch } from "@/components/ui/Switch";
import { cn } from "@/lib/utils";

type SettingSection = "Profile" | "Notifications" | "Privacy" | "Connections";

interface SettingBase {
  id: string;
  title: string;
  section: SettingSection;
  description: string;
  keywords: readonly string[];
  aliases: readonly string[];
  impact: string;
  icon: typeof Bell;
}

interface ToggleSetting extends SettingBase {
  kind: "toggle";
  defaultValue: boolean;
}

interface SelectSettingOption {
  value: string;
  label: string;
  searchTerms?: readonly string[];
}

interface SelectSetting extends SettingBase {
  kind: "select";
  defaultValue: string;
  options: readonly SelectSettingOption[];
}

type SettingDefinition = ToggleSetting | SelectSetting;

const SETTINGS: readonly SettingDefinition[] = [
  {
    id: "profile-visibility",
    title: "Public profile visibility",
    section: "Profile",
    description:
      "Control whether your Buffalo Projects profile can be viewed outside signed-in workspace members.",
    keywords: ["public", "profile", "visible", "directory", "discoverable"],
    aliases: ["show my profile", "hide profile", "who can see me"],
    impact: "Changes whether your public builder page can be opened directly.",
    icon: Globe,
    kind: "toggle",
    defaultValue: true,
  },
  {
    id: "handle-discovery",
    title: "Search by handle",
    section: "Profile",
    description:
      "Let people find you from your handle in search and invite flows.",
    keywords: ["username", "handle", "search", "find me", "invite"],
    aliases: ["find my username", "can people search me", "searchable handle"],
    impact:
      "Affects whether your handle appears as a direct match in member search.",
    icon: UserRound,
    kind: "toggle",
    defaultValue: true,
  },
  {
    id: "weekly-digest",
    title: "Weekly project digest",
    section: "Notifications",
    description:
      "Receive one weekly email summarizing work updates, invites, and open follow-ups.",
    keywords: ["email", "digest", "weekly", "summary", "inbox"],
    aliases: ["stop weekly emails", "email summary", "digest notifications"],
    impact:
      "Turns the weekly recap email on or off without affecting urgent notices.",
    icon: Bell,
    kind: "toggle",
    defaultValue: true,
  },
  {
    id: "mention-notices",
    title: "Mentions and replies",
    section: "Notifications",
    description:
      "Get notified when someone mentions you or replies where you have participated.",
    keywords: ["mention", "reply", "comments", "alerts", "ping"],
    aliases: ["comment notifications", "pings", "someone mentioned me"],
    impact: "Controls activity alerts that usually need quick attention.",
    icon: Bell,
    kind: "toggle",
    defaultValue: true,
  },
  {
    id: "sensitive-project-blur",
    title: "Blur sensitive previews",
    section: "Privacy",
    description:
      "Hide project preview details until you intentionally reveal them in shared spaces.",
    keywords: ["blur", "sensitive", "private", "preview", "hide"],
    aliases: ["hide previews", "private mode", "blur project details"],
    impact:
      "Protects on-screen details during demos or in shared work sessions.",
    icon: EyeOff,
    kind: "toggle",
    defaultValue: false,
  },
  {
    id: "session-timeout",
    title: "Session timeout",
    section: "Privacy",
    description:
      "Choose how quickly the app asks you to re-authenticate after inactivity.",
    keywords: ["session", "timeout", "security", "reauth", "logout"],
    aliases: ["log me out faster", "session length", "idle timeout"],
    impact:
      "Balances convenience with how aggressively the app protects idle sessions.",
    icon: Lock,
    kind: "select",
    defaultValue: "30m",
    options: [
      { value: "15m", label: "15 minutes", searchTerms: ["short", "strict"] },
      { value: "30m", label: "30 minutes", searchTerms: ["default"] },
      { value: "2h", label: "2 hours", searchTerms: ["longer"] },
    ],
  },
  {
    id: "agent-permissions",
    title: "Agent action scope",
    section: "Privacy",
    description:
      "Set how much your agent can change without interrupting you for confirmation.",
    keywords: ["agent", "permissions", "autonomy", "approval", "scope"],
    aliases: [
      "agent can act",
      "approval threshold",
      "how much can the agent do",
    ],
    impact:
      "Determines whether automation can move from suggestion to action on low-risk work.",
    icon: Shield,
    kind: "select",
    defaultValue: "review",
    options: [
      {
        value: "review",
        label: "Review before change",
        searchTerms: ["safe", "manual"],
      },
      {
        value: "guided",
        label: "Act on reversible work",
        searchTerms: ["balanced", "recommended"],
      },
      {
        value: "auto",
        label: "Act unless high impact",
        searchTerms: ["automatic", "hands off"],
      },
    ],
  },
  {
    id: "calendar-sync",
    title: "Calendar sync window",
    section: "Connections",
    description:
      "Choose how much availability the app can read when shaping invitations and sessions.",
    keywords: ["calendar", "sync", "availability", "google calendar", "events"],
    aliases: [
      "calendar permissions",
      "availability window",
      "invite scheduling",
    ],
    impact:
      "Limits how much future calendar data is considered during scheduling.",
    icon: Sparkles,
    kind: "select",
    defaultValue: "14d",
    options: [
      { value: "7d", label: "Next 7 days" },
      { value: "14d", label: "Next 14 days" },
      { value: "30d", label: "Next 30 days" },
    ],
  },
  {
    id: "webhook-health",
    title: "Webhook failure alerts",
    section: "Connections",
    description:
      "Alert you when a connected source stops delivering updates or starts failing repeatedly.",
    keywords: ["webhook", "integration", "failure", "errors", "source health"],
    aliases: ["integration broke", "webhook alerts", "source failure notices"],
    impact:
      "Makes broken inbound connections visible before they silently stale out.",
    icon: Webhook,
    kind: "toggle",
    defaultValue: true,
  },
  {
    id: "release-notes",
    title: "Product update channel",
    section: "Notifications",
    description:
      "Choose how frequently you want release notes and product change announcements.",
    keywords: [
      "release notes",
      "product updates",
      "announcements",
      "changelog",
    ],
    aliases: ["product announcements", "changelog emails", "new features"],
    impact:
      "Changes how much product news arrives without affecting your work alerts.",
    icon: Bell,
    kind: "select",
    defaultValue: "important",
    options: [
      { value: "all", label: "Everything" },
      { value: "important", label: "Important changes" },
      { value: "off", label: "Off" },
    ],
  },
] as const;

type SettingId = SettingDefinition["id"];
type SettingValueMap = Record<SettingId, boolean | string>;

interface SearchResult {
  setting: (typeof SETTINGS)[number];
  score: number;
  reason: string;
}

const SECTION_ORDER: readonly SettingSection[] = [
  "Profile",
  "Notifications",
  "Privacy",
  "Connections",
];

const QUICK_QUERIES = [
  "weekly email",
  "who can see me",
  "agent permissions",
  "calendar availability",
] as const;

function buildInitialValues(): SettingValueMap {
  return Object.fromEntries(
    SETTINGS.map((setting) => [setting.id, setting.defaultValue]),
  ) as SettingValueMap;
}

function normalize(text: string) {
  return text.trim().toLowerCase();
}

function currentValueLabel(
  setting: SettingDefinition,
  values: SettingValueMap,
): string {
  const value = values[setting.id];

  if (setting.kind === "toggle") {
    return value ? "On" : "Off";
  }

  const option = setting.options.find((item) => item.value === value);
  return option?.label ?? String(value);
}

function scoreSetting(
  setting: SettingDefinition,
  query: string,
  values: SettingValueMap,
): SearchResult | null {
  if (!query) {
    return {
      setting,
      score: 0,
      reason: `${setting.section} setting`,
    };
  }

  const haystacks = [
    { text: setting.title, score: 8, reason: "Title" },
    { text: setting.section, score: 4, reason: "Section" },
    { text: setting.description, score: 3, reason: "Description" },
    { text: setting.keywords.join(" "), score: 6, reason: "Keywords" },
    { text: setting.aliases.join(" "), score: 7, reason: "Common phrasing" },
    {
      text: currentValueLabel(setting, values),
      score: 2,
      reason: "Current value",
    },
  ];

  if (setting.kind === "select") {
    haystacks.push({
      text: setting.options
        .flatMap((option) => [
          option.label,
          ...(option.searchTerms ? [...option.searchTerms] : []),
        ])
        .join(" "),
      score: 5,
      reason: "Options",
    });
  }

  const terms = query.split(/\s+/).filter(Boolean);
  let score = 0;
  let bestReason = "";

  for (const term of terms) {
    let matchedTerm = false;
    for (const haystack of haystacks) {
      const normalized = normalize(haystack.text);
      if (normalized.includes(term)) {
        matchedTerm = true;
        score += haystack.score + (normalized.startsWith(term) ? 2 : 0);
        if (!bestReason || haystack.score > 5) {
          bestReason = haystack.reason;
        }
      }
    }
    if (!matchedTerm) {
      return null;
    }
  }

  return {
    setting,
    score,
    reason: bestReason || "Match",
  };
}

export function SettingsSearchPrototype() {
  const [query, setQuery] = useState("");
  const [values, setValues] = useState<SettingValueMap>(buildInitialValues);
  const [selectedId, setSelectedId] = useState<SettingId>(
    SETTINGS[0]?.id ?? "",
  );

  const results = useMemo(() => {
    const normalizedQuery = normalize(query);

    return SETTINGS.map((setting) =>
      scoreSetting(setting, normalizedQuery, values),
    )
      .filter((result): result is SearchResult => result !== null)
      .sort((left, right) => {
        if (right.score !== left.score) {
          return right.score - left.score;
        }

        return left.setting.title.localeCompare(right.setting.title);
      });
  }, [query, values]);

  useEffect(() => {
    if (results.length === 0) {
      return;
    }

    const hasSelected = results.some(
      (result) => result.setting.id === selectedId,
    );
    if (!hasSelected) {
      const firstResult = results[0];
      if (firstResult) {
        setSelectedId(firstResult.setting.id);
      }
    }
  }, [results, selectedId]);

  const groupedResults = useMemo(() => {
    return SECTION_ORDER.map((section) => ({
      section,
      items: results.filter((result) => result.setting.section === section),
    })).filter((group) => group.items.length > 0);
  }, [results]);

  const selectedSetting =
    SETTINGS.find((setting) => setting.id === selectedId) ?? SETTINGS[0];

  if (!selectedSetting) {
    return null;
  }

  const selectedValue = values[selectedSetting.id];
  const selectedToggleSetting =
    selectedSetting.kind === "toggle" ? selectedSetting : null;
  const selectedSelectSetting =
    selectedSetting.kind === "select" ? selectedSetting : null;
  const relatedSettings = SETTINGS.filter(
    (setting) =>
      setting.section === selectedSetting.section &&
      setting.id !== selectedSetting.id,
  ).slice(0, 3);
  const changedCount = SETTINGS.filter(
    (setting) => values[setting.id] !== setting.defaultValue,
  ).length;

  function updateToggle(settingId: SettingId, nextValue: boolean) {
    setValues((current) => ({ ...current, [settingId]: nextValue }));
  }

  function updateSelect(settingId: SettingId, nextValue: string) {
    setValues((current) => ({ ...current, [settingId]: nextValue }));
  }

  return (
    <main className="mx-auto flex min-h-screen w-full max-w-[1280px] flex-col px-4 pb-16 pt-10 sm:px-6 lg:px-8">
      <div className="grid gap-8 lg:grid-cols-[minmax(0,0.92fr)_minmax(320px,0.78fr)]">
        <section className="min-w-0">
          <div className="border-b border-border pb-6">
            <div className="flex flex-wrap items-center gap-3">
              <Badge variant="info" appearance="light" size="sm">
                Provisional
              </Badge>
              <Badge variant="secondary" appearance="ghost" size="sm">
                /design/settings-search
              </Badge>
            </div>
            <h1 className="mt-4 max-w-[14ch] text-4xl font-semibold tracking-tight text-foreground sm:text-5xl">
              Search settings like a task, not a menu
            </h1>
            <p className="mt-4 max-w-[64ch] text-sm leading-6 text-foreground-secondary">
              Instead of hunting through side-nav categories, type what you are
              trying to change. The result list ranks likely matches, and the
              selected setting can be edited in place.
            </p>
          </div>

          <div className="mt-6 rounded-[1.4rem] border border-border bg-card p-4 sm:p-5">
            <div className="flex items-center gap-3 border-b border-border pb-4">
              <div className="flex size-10 items-center justify-center rounded-full border border-border bg-surface-elevated text-foreground">
                <Search className="size-4" />
              </div>
              <div className="min-w-0 flex-1">
                <Input
                  aria-label="Search settings"
                  value={query}
                  onChange={(event) => setQuery(event.target.value)}
                  placeholder="Search settings by intent, like 'stop weekly emails' or 'who can see me'"
                  className="border-none bg-transparent px-0 shadow-none focus-visible:ring-0"
                  containerClassName="w-full"
                />
              </div>
              <div className="hidden items-center gap-2 text-xs text-foreground-secondary sm:flex">
                <Command className="size-3.5" />
                <span>Intent-first</span>
              </div>
            </div>

            <div className="mt-4 flex flex-wrap gap-2">
              {QUICK_QUERIES.map((item) => (
                <button
                  key={item}
                  type="button"
                  onClick={() => setQuery(item)}
                  className="rounded-full border border-border px-3 py-1.5 text-xs text-foreground-secondary transition-colors hover:border-[hsl(var(--blue-400)/0.35)] hover:text-foreground focus-visible:outline-hidden focus-visible:ring-2 focus-visible:ring-ring/35"
                >
                  {item}
                </button>
              ))}
            </div>

            <div className="mt-5 flex items-center justify-between border-b border-border pb-3 text-xs text-foreground-secondary">
              <span>
                {results.length} result{results.length === 1 ? "" : "s"}
              </span>
              <span>{changedCount} changed from default</span>
            </div>

            <div className="mt-3 space-y-4">
              {groupedResults.length === 0 ? (
                <div className="rounded-panel border border-dashed border-border p-5 text-sm text-foreground-secondary">
                  No settings matched that phrasing. Try a goal like{" "}
                  <span className="text-foreground">
                    &quot;calendar availability&quot;
                  </span>{" "}
                  or{" "}
                  <span className="text-foreground">
                    &quot;hide profile&quot;
                  </span>
                  .
                </div>
              ) : null}

              {groupedResults.map((group) => (
                <div key={group.section}>
                  <h2 className="mb-2 text-[11px] font-medium uppercase tracking-[0.14em] text-foreground-tertiary">
                    {group.section}
                  </h2>
                  <div className="space-y-2">
                    {group.items.map(({ setting, reason }) => {
                      const isSelected = setting.id === selectedSetting.id;
                      const valueLabel = currentValueLabel(setting, values);

                      return (
                        <button
                          key={setting.id}
                          type="button"
                          onClick={() => setSelectedId(setting.id)}
                          className={cn(
                            "w-full rounded-panel border px-4 py-3 text-left transition-colors",
                            isSelected
                              ? "border-[hsl(var(--blue-400)/0.45)] bg-[hsl(var(--blue-400)/0.08)]"
                              : "border-border bg-card hover:border-border-hover",
                          )}
                        >
                          <div className="flex items-start justify-between gap-3">
                            <div className="min-w-0">
                              <div className="flex items-center gap-2">
                                <setting.icon className="size-4 text-foreground-secondary" />
                                <span className="text-sm font-medium text-foreground">
                                  {setting.title}
                                </span>
                              </div>
                              <p className="mt-1 line-clamp-2 text-sm leading-5 text-foreground-secondary">
                                {setting.description}
                              </p>
                            </div>
                            <div className="shrink-0 text-right">
                              <Badge
                                variant={isSelected ? "primary" : "secondary"}
                                appearance={isSelected ? "light" : "ghost"}
                                size="sm"
                              >
                                {valueLabel}
                              </Badge>
                              <p className="mt-2 text-[11px] uppercase tracking-[0.1em] text-foreground-tertiary">
                                {reason}
                              </p>
                            </div>
                          </div>
                        </button>
                      );
                    })}
                  </div>
                </div>
              ))}
            </div>
          </div>
        </section>

        <aside className="min-w-0 rounded-[1.6rem] border border-border bg-card p-5">
          <div className="flex items-center justify-between gap-3 border-b border-border pb-4">
            <div>
              <p className="text-[11px] font-medium uppercase tracking-[0.14em] text-foreground-tertiary">
                Selected setting
              </p>
              <h2 className="mt-2 text-2xl font-semibold text-foreground">
                {selectedSetting.title}
              </h2>
            </div>
            <Badge variant="info" appearance="light" size="sm">
              {selectedSetting.section}
            </Badge>
          </div>

          <p className="mt-4 text-sm leading-6 text-foreground-secondary">
            {selectedSetting.description}
          </p>

          <div className="mt-6 rounded-panel border border-border bg-background/20 p-4">
            <p className="text-[11px] font-medium uppercase tracking-[0.14em] text-foreground-tertiary">
              Change now
            </p>

            {selectedToggleSetting ? (
              <div className="mt-4 flex items-center justify-between gap-4">
                <div>
                  <p className="text-sm font-medium text-foreground">
                    {selectedToggleSetting.title}
                  </p>
                  <p className="mt-1 text-sm text-foreground-secondary">
                    {selectedValue ? "Enabled" : "Disabled"}
                  </p>
                </div>
                <Switch
                  checked={selectedValue as boolean}
                  onChange={(nextValue) =>
                    updateToggle(selectedToggleSetting.id, nextValue)
                  }
                  label={selectedToggleSetting.title}
                />
              </div>
            ) : selectedSelectSetting ? (
              <div className="mt-4 space-y-2">
                {selectedSelectSetting.options.map((option) => {
                  const isActive = selectedValue === option.value;

                  return (
                    <button
                      key={option.value}
                      type="button"
                      onClick={() =>
                        updateSelect(selectedSelectSetting.id, option.value)
                      }
                      className={cn(
                        "flex w-full items-center justify-between rounded-panel border px-3 py-3 text-left text-sm transition-colors",
                        isActive
                          ? "border-[hsl(var(--blue-400)/0.45)] bg-[hsl(var(--blue-400)/0.08)] text-foreground"
                          : "border-border text-foreground-secondary hover:border-border-hover hover:text-foreground",
                      )}
                    >
                      <span>{option.label}</span>
                      {isActive ? (
                        <Badge variant="primary" appearance="light" size="sm">
                          Current
                        </Badge>
                      ) : null}
                    </button>
                  );
                })}
              </div>
            ) : null}
          </div>

          <div className="mt-4 rounded-panel border border-border p-4">
            <p className="text-[11px] font-medium uppercase tracking-[0.14em] text-foreground-tertiary">
              Why this matters
            </p>
            <p className="mt-3 text-sm leading-6 text-foreground-secondary">
              {selectedSetting.impact}
            </p>
          </div>

          <div className="mt-4 rounded-panel border border-border p-4">
            <p className="text-[11px] font-medium uppercase tracking-[0.14em] text-foreground-tertiary">
              Search phrases
            </p>
            <div className="mt-3 flex flex-wrap gap-2">
              {selectedSetting.aliases.map((alias) => (
                <button
                  key={alias}
                  type="button"
                  onClick={() => setQuery(alias)}
                  className="rounded-full border border-border px-3 py-1.5 text-xs text-foreground-secondary transition-colors hover:border-[hsl(var(--blue-400)/0.35)] hover:text-foreground focus-visible:outline-hidden focus-visible:ring-2 focus-visible:ring-ring/35"
                >
                  {alias}
                </button>
              ))}
            </div>
          </div>

          <div className="mt-4 rounded-panel border border-border p-4">
            <div className="flex items-center justify-between gap-3">
              <p className="text-[11px] font-medium uppercase tracking-[0.14em] text-foreground-tertiary">
                Adjacent settings
              </p>
              <Button
                variant="ghost"
                size="sm"
                onClick={() => setQuery(selectedSetting.section.toLowerCase())}
                rightIcon={<ChevronRight />}
              >
                Show section
              </Button>
            </div>
            <div className="mt-3 space-y-2">
              {relatedSettings.map((setting) => (
                <button
                  key={setting.id}
                  type="button"
                  onClick={() => {
                    setSelectedId(setting.id);
                    setQuery(setting.title.toLowerCase());
                  }}
                  className="flex w-full items-center justify-between rounded-panel border border-border px-3 py-3 text-left text-sm text-foreground-secondary transition-colors hover:border-border-hover hover:text-foreground"
                >
                  <span>{setting.title}</span>
                  <ChevronRight className="size-4" />
                </button>
              ))}
            </div>
          </div>
        </aside>
      </div>
    </main>
  );
}
