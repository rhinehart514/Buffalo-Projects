"use client";

import {
  ArrowUp,
  FileText,
  Github,
  Linkedin,
  Link2,
  Paperclip,
  PenLine,
  type LucideIcon,
} from "lucide-react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import {
  useCallback,
  type CSSProperties,
  useEffect,
  useRef,
  useState,
  type KeyboardEvent,
} from "react";

import { cn } from "@/lib/utils";
import { useAuthStore } from "@/stores/authStore";

export interface BuilderShowcaseData {
  name: string;
  handle: string;
  featuredHref?: string;
  oneLiner?: string;
  avatarUrl?: string;
  languages?: Record<string, number>;
  projects: { name: string; meta: string }[];
  vouches: { text: string; author: string }[];
}

interface HomeScreenProps {
  showcase?: BuilderShowcaseData;
  variant?: "landing" | "compressed";
}

interface IntakeCommand {
  id: string;
  icon: LucideIcon;
  label: string;
  description: string;
  prefix: string;
  placeholder: string;
}

const COMMANDS: IntakeCommand[] = [
  {
    id: "github",
    icon: Github,
    label: "GitHub",
    description: "Paste a repo and attach commits, readme, issues, and demos.",
    prefix: "/github",
    placeholder: "/github https://github.com/you/project",
  },
  {
    id: "resume",
    icon: FileText,
    label: "Resume",
    description: "Upload or paste a resume and turn claims into project gaps.",
    prefix: "/resume",
    placeholder: "/resume Add the project I listed under experience...",
  },
  {
    id: "linkedin",
    icon: Linkedin,
    label: "LinkedIn",
    description: "Bring in a post, profile blurb, or outreach context.",
    prefix: "/linkedin",
    placeholder: "/linkedin I want to send this project to...",
  },
  {
    id: "project",
    icon: Link2,
    label: "Project link",
    description: "Start from a live URL, demo, deck, doc, video, or artifact.",
    prefix: "/project",
    placeholder: "/project https://my-demo.com",
  },
  {
    id: "evidence",
    icon: PenLine,
    label: "Work note",
    description: "Describe what changed and Buffalo will structure the proof.",
    prefix: "/evidence",
    placeholder: "/evidence I shipped...",
  },
];

const focusRing =
  "focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary/45 focus-visible:ring-offset-2 focus-visible:ring-offset-background";

function selectedCommand(value: string): IntakeCommand | undefined {
  return COMMANDS.find((command) => value.startsWith(command.prefix));
}

function suggestedCommands(value: string) {
  if (!value.startsWith("/")) {
    return COMMANDS;
  }
  const firstToken = value.split(/\s/)[0] ?? "";
  return COMMANDS.filter((command) => command.prefix.startsWith(firstToken));
}

export function HomeScreen(_props: HomeScreenProps) {
  const { user, loading, initialized } = useAuthStore();
  const router = useRouter();
  const [mounted, setMounted] = useState(false);
  const [value, setValue] = useState("");
  const [activeIndex, setActiveIndex] = useState(0);
  const [focused, setFocused] = useState(false);
  const textareaRef = useRef<HTMLTextAreaElement>(null);
  const isAuthenticated = mounted && initialized && !loading && !!user;
  const activeCommand = selectedCommand(value);
  const commands = suggestedCommands(value);
  const primaryHref = isAuthenticated ? "/app/projects/new" : "/signup";

  useEffect(() => {
    setMounted(true);
  }, []);

  useEffect(() => {
    if (isAuthenticated) {
      router.prefetch("/app/projects/new");
    }
  }, [isAuthenticated, router]);

  useEffect(() => {
    setActiveIndex(0);
  }, [value]);

  const applyCommand = useCallback((command: IntakeCommand) => {
    setValue(`${command.prefix} `);
    window.requestAnimationFrame(() => textareaRef.current?.focus());
  }, []);

  const submit = useCallback(() => {
    const params = new URLSearchParams();
    const trimmed = value.trim();
    if (!isAuthenticated) {
      params.set("intent", "project-page");
    }
    if (trimmed) {
      params.set("seed", trimmed);
    }
    const query = params.toString();
    router.push(`${primaryHref}${query ? `?${query}` : ""}`);
  }, [isAuthenticated, primaryHref, router, value]);

  const onKeyDown = (event: KeyboardEvent<HTMLTextAreaElement>) => {
    if (event.key === "ArrowDown" && value.startsWith("/")) {
      event.preventDefault();
      setActiveIndex((index) => (index + 1) % Math.max(commands.length, 1));
      return;
    }

    if (event.key === "ArrowUp" && value.startsWith("/")) {
      event.preventDefault();
      setActiveIndex(
        (index) =>
          (index - 1 + Math.max(commands.length, 1)) %
          Math.max(commands.length, 1),
      );
      return;
    }

    if (
      (event.key === "Tab" || event.key === "Enter") &&
      value.startsWith("/") &&
      !value.includes(" ")
    ) {
      const command = commands[activeIndex];
      if (command) {
        event.preventDefault();
        applyCommand(command);
        return;
      }
    }

    if (event.key === "Enter" && !event.shiftKey) {
      event.preventDefault();
      submit();
    }
  };

  return (
    <section
      data-landing-ready={mounted ? "true" : "false"}
      className="relative isolate flex h-[calc(100svh-3.5rem)] min-h-0 overflow-hidden bg-background px-4 pb-3 pt-3 text-foreground sm:min-h-[620px] sm:px-6 sm:pb-4 sm:pt-4 lg:px-8"
    >
      <div aria-hidden="true" className="buffalo-landing-field" />
      <div aria-hidden="true" className="buffalo-source-current" />
      <div className="relative z-10 mx-auto grid w-full max-w-[1180px] grid-rows-[auto_minmax(0,1fr)] gap-3 sm:grid-rows-[auto_minmax(0,1fr)_auto] sm:gap-4">
        <header className="pt-1 sm:pt-4 lg:pt-8">
          <div className="buffalo-reveal">
            <p className="text-[11px] font-semibold uppercase tracking-[0.18em] text-foreground-secondary">
              Evidence workspace for real student projects
            </p>
            <h1 className="mt-3 max-w-[960px] text-[clamp(2rem,9vw,3.5rem)] font-semibold leading-[0.96] tracking-normal text-foreground sm:mt-4 sm:text-[clamp(2.45rem,5vw,5.4rem)]">
              Drop the work. Buffalo turns it into a project people can inspect.
            </h1>
          </div>
        </header>

        <div className="grid min-h-0 place-items-center">
          <div
            className="buffalo-reveal w-full max-w-[980px]"
            style={{ "--delay": "150ms" } as CSSProperties}
          >
            <div
              className={cn(
                "buffalo-composer-shell border bg-surface-elevated transition-[border-color,box-shadow,transform]",
                focused ? "border-primary/35" : "border-glass-border",
              )}
            >
              <div className="buffalo-composer-bar flex items-center justify-between gap-3 px-4 py-3">
                <div className="flex min-w-0 items-center gap-2">
                  <span className="buffalo-composer-mark flex h-8 w-8 shrink-0 items-center justify-center text-primary">
                    {activeCommand ? (
                      <activeCommand.icon size={16} strokeWidth={1.8} />
                    ) : (
                      <PenLine size={16} strokeWidth={1.8} />
                    )}
                  </span>
                  <span className="truncate text-sm font-medium text-foreground">
                    {activeCommand
                      ? `${activeCommand.label} intake`
                      : "Project intake"}
                  </span>
                </div>
                <span className="hidden text-xs text-foreground-secondary sm:inline">
                  Enter to start
                </span>
              </div>

              <div className="relative">
                {focused && value.startsWith("/") && commands.length > 0 && (
                  <div className="absolute bottom-full left-3 right-3 z-20 mb-2 overflow-hidden rounded-overlay border border-glass-border bg-background shadow-2xl">
                    {commands.map((command, index) => {
                      const Icon = command.icon;
                      const active = index === activeIndex;
                      return (
                        <button
                          key={command.id}
                          type="button"
                          onMouseDown={(event) => event.preventDefault()}
                          onClick={() => applyCommand(command)}
                          className={cn(
                            "flex w-full items-start gap-3 px-3 py-3 text-left transition-colors",
                            active
                              ? "bg-primary-subtle text-foreground"
                              : "text-foreground-secondary hover:bg-glass-fill-elevated hover:text-foreground",
                          )}
                        >
                          <Icon
                            className="mt-0.5 shrink-0 text-primary"
                            size={16}
                            strokeWidth={1.8}
                          />
                          <span className="min-w-0">
                            <span className="flex items-center gap-2">
                              <span className="text-sm font-medium">
                                {command.label}
                              </span>
                              <span className="font-mono text-xs text-foreground-secondary">
                                {command.prefix}
                              </span>
                            </span>
                            <span className="mt-0.5 block text-xs leading-5 text-foreground-secondary">
                              {command.description}
                            </span>
                          </span>
                        </button>
                      );
                    })}
                  </div>
                )}

                <textarea
                  aria-label="Project intake composer"
                  ref={textareaRef}
                  value={value}
                  rows={4}
                  placeholder={
                    activeCommand?.placeholder ??
                    "Paste a GitHub repo, resume note, LinkedIn post, project link, or what changed today..."
                  }
                  onChange={(event) => setValue(event.target.value)}
                  onFocus={() => setFocused(true)}
                  onBlur={() => setFocused(false)}
                  onKeyDown={onKeyDown}
                  className="buffalo-composer-input block max-h-[180px] min-h-[92px] w-full resize-none bg-transparent px-4 py-4 text-[15px] leading-6 text-foreground outline-none placeholder:text-foreground-secondary/60 sm:min-h-[128px]"
                />
                {value.trim().length === 0 && (
                  <div aria-hidden="true" className="buffalo-type-cursor" />
                )}
              </div>

              <div className="buffalo-composer-footer flex flex-wrap items-center justify-between gap-3 px-4 py-3">
                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    className={`buffalo-attach-button flex h-9 w-9 items-center justify-center text-foreground-secondary transition-colors hover:text-foreground ${focusRing}`}
                    aria-label="Attach source artifact"
                  >
                    <Paperclip size={16} strokeWidth={1.8} />
                  </button>
                  <span className="text-xs text-foreground-secondary">
                    Add a source or type `/`
                  </span>
                </div>
                <button
                  type="button"
                  onClick={submit}
                  className={cn(
                    "buffalo-primary-action inline-flex h-10 items-center gap-2 rounded-button px-4 text-sm font-medium transition-[background-color,color,transform,box-shadow]",
                    value.trim()
                      ? "bg-foreground text-background shadow-lg shadow-primary/10 hover:bg-foreground/90"
                      : "bg-glass-fill-elevated text-foreground-secondary hover:bg-glass-fill-strong hover:text-foreground",
                    focusRing,
                  )}
                >
                  Start page
                  <ArrowUp size={15} strokeWidth={1.9} />
                </button>
              </div>
            </div>

            <div className="buffalo-source-dock mt-3 grid grid-cols-3 gap-2 sm:grid-cols-5">
              {COMMANDS.map((command, index) => {
                const Icon = command.icon;
                return (
                  <button
                    key={command.id}
                    type="button"
                    aria-label={command.label}
                    onClick={() => applyCommand(command)}
                    style={
                      { "--delay": `${260 + index * 45}ms` } as CSSProperties
                    }
                    className={cn(
                      "buffalo-command-chip min-h-11 items-center gap-2 px-3 text-left text-xs font-medium text-foreground-secondary transition-[background-color,border-color,color,transform,box-shadow] hover:text-foreground sm:min-h-12",
                      index > 2 ? "hidden sm:flex" : "flex",
                      focusRing,
                    )}
                  >
                    <span aria-hidden="true" className="buffalo-command-index">
                      {String(index + 1).padStart(2, "0")}
                    </span>
                    <Icon
                      className="shrink-0 text-primary"
                      size={15}
                      strokeWidth={1.8}
                    />
                    <span className="truncate">{command.label}</span>
                  </button>
                );
              })}
            </div>
          </div>
        </div>

        <footer className="hidden flex-wrap items-center justify-between gap-3 border-t border-glass-border pt-4 text-xs text-foreground-secondary sm:flex">
          <span>Public proof starts after you approve the project.</span>
          <div className="flex items-center gap-4">
            <Link
              className={`hover:text-foreground ${focusRing}`}
              href="/example"
            >
              Example
            </Link>
            <Link
              className={`hover:text-foreground ${focusRing}`}
              href="/how-it-works"
            >
              How it works
            </Link>
          </div>
        </footer>
      </div>
    </section>
  );
}
