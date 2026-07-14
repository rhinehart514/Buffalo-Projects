/**
 * Icon — the single icon primitive the whole app routes through.
 *
 * Why this exists (DESIGN.md de-slop, 2026-07): default Lucide-everywhere is a
 * named slop tell. We moved to Phosphor (weight-based, ~9k glyphs, a `duotone`
 * weight that lets blue-as-light live inside the glyph). This wrapper keys on
 * SEMANTIC names, not vendor names — so consumers say `<Icon name="external-link" />`
 * and never import from a vendor. That decoupling is the point: the next icon-set
 * swap is a change to THIS file, not to the ~87 call sites.
 *
 * SSR-safe: imports the context-free `@phosphor-icons/react/dist/ssr` entry, so an
 * `<Icon>` renders in server and client components alike (no "use client" tax).
 *
 * Sizing: glyphs default to `1em`; size them with the existing `size-*` class
 * convention (CSS width/height wins over the svg's presentation attribute), so
 * migrating `<Users className="size-4" />` → `<Icon name="users" className="size-4" />`
 * is a mechanical swap. Weight replaces Lucide's `strokeWidth` (regular ≈ 1.8).
 */

import type { Icon as PhosphorIcon } from "@phosphor-icons/react";
import {
  ArrowRight,
  ArrowSquareOut,
  ArrowUpRight,
  CalendarBlank,
  CalendarDots,
  Camera,
  CaretDown,
  CaretRight,
  Check,
  CheckCircle,
  CheckSquare,
  CircleNotch,
  Clock,
  Compass,
  Copy,
  Eye,
  EyeSlash,
  FileDashed,
  FileMagnifyingGlass,
  FileText,
  FileX,
  FolderOpen,
  Gear,
  GitBranch,
  GithubLogo,
  Globe,
  House,
  Image as ImageIcon,
  LinkBreak,
  LockKey,
  MagnifyingGlass,
  MapPin,
  Minus,
  Moon,
  PaperPlaneTilt,
  PencilSimple,
  Play,
  Plug,
  Plugs,
  Plus,
  Robot,
  Rss,
  Scroll,
  ShieldCheck,
  Sparkle,
  Sun,
  Terminal,
  Trash,
  User,
  UserCheck,
  Users,
  WarningCircle,
  WifiSlash,
} from "@phosphor-icons/react/dist/ssr";

import { cn } from "@/lib/utils";

/** Phosphor's six weights. `regular` is the utility default; `duotone` carries the accent. */
export type IconWeight =
  | "thin"
  | "light"
  | "regular"
  | "bold"
  | "fill"
  | "duotone";

/**
 * Semantic name → glyph. Keys describe the CONCEPT, never the vendor glyph or the
 * old Lucide name, so a future set swap only edits the right-hand side. The
 * comment after each is the Lucide name it replaced (migration lookup).
 */
const ICON_MAP = {
  alert: WarningCircle, //            AlertCircle
  "arrow-right": ArrowRight, //         ArrowRight
  "arrow-up-right": ArrowUpRight, //    ArrowUpRight
  bot: Robot, //                      Bot
  calendar: CalendarBlank, //         Calendar
  "calendar-days": CalendarDots, //     CalendarDays
  camera: Camera, //                  Camera
  check: Check, //                    Check
  "check-circle": CheckCircle, //       CheckCircle2
  "check-square": CheckSquare, //       CheckSquare
  "chevron-down": CaretDown, //         ChevronDown
  "chevron-right": CaretRight, //       ChevronRight
  clock: Clock, //                    Clock
  compass: Compass, //                Compass
  copy: Copy, //                      Copy
  "external-link": ArrowSquareOut, //   ExternalLink
  eye: Eye, //                        Eye
  "eye-off": EyeSlash, //               EyeOff
  "file-question": FileMagnifyingGlass, // FileQuestion
  "file-text": FileText, //             FileText
  "file-warning": FileX, //             FileWarning
  "file-unknown": FileDashed, //        (spare file state)
  "folder-open": FolderOpen, //         FolderOpen
  "git-branch": GitBranch, //           GitBranch
  github: GithubLogo, //              Github
  globe: Globe, //                    Globe
  home: House, //                     Home
  image: ImageIcon, //                Image / ImageIcon
  inbox: Scroll, //                   Inbox → tray-of-work reads as Scroll here; refine if needed
  "link-off": LinkBreak, //             Link2Off
  loader: CircleNotch, //             Loader2 (spinner; add `animate-spin` at the call site)
  lock: LockKey, //                   LockKeyhole
  "map-pin": MapPin, //                 MapPin
  minus: Minus, //                    Minus
  moon: Moon, //                      Moon
  pen: PencilSimple, //               PenLine
  play: Play, //                      Play
  plug: Plug, //                      Plug
  plus: Plus, //                      Plus
  rss: Rss, //                        Rss
  scroll: Scroll, //                  ScrollText
  search: MagnifyingGlass, //         Search
  send: PaperPlaneTilt, //            Send
  settings: Gear, //                  Settings
  "shield-check": ShieldCheck, //       ShieldCheck
  sparkles: Sparkle, //               Sparkles
  sun: Sun, //                        Sun
  terminal: Terminal, //              Terminal
  trash: Trash, //                    Trash2
  user: User, //                      UserRound
  "user-check": UserCheck, //           UserCheck
  users: Users, //                    Users
  webhook: Plugs, //                  Webhook (no direct Phosphor glyph)
  "wifi-off": WifiSlash, //             WifiOff
} as const;

export type IconName = keyof typeof ICON_MAP;

export interface IconProps {
  /** Semantic icon name — see ICON_MAP. */
  name: IconName;
  /**
   * Glyph weight. `regular` (default) is the utility line weight (≈ Lucide 1.8).
   * `duotone` renders a second, faded pass in the same currentColor — pair it with
   * a blue text color to put blue-as-light inside the glyph for signature moments.
   */
  weight?: IconWeight;
  /**
   * Explicit pixel size. Omit to inherit `1em` and size via a `size-*` class
   * (the app-wide convention). Only pass this outside class-driven layouts.
   */
  size?: number;
  className?: string;
  /** Accessible label. Omit (and the glyph is decorative) → aria-hidden. */
  "aria-label"?: string;
}

export function Icon({
  name,
  weight = "regular",
  size,
  className,
  "aria-label": ariaLabel,
  ...rest
}: IconProps) {
  const Glyph: PhosphorIcon = ICON_MAP[name];
  return (
    <Glyph
      weight={weight}
      size={size}
      className={cn("shrink-0", className)}
      aria-hidden={ariaLabel ? undefined : true}
      aria-label={ariaLabel}
      role={ariaLabel ? "img" : undefined}
      {...rest}
    />
  );
}
