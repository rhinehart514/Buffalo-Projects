/**
 * trackKit — the workspace, personalized by what the builder actually makes.
 *
 * The record is artifact-agnostic (MISSION / DESIGN.md): code is ONE evidence
 * type, not the spine. A coder's record fills from GitHub + the CLI + their AI
 * co-pilot; an operator's (a CPG founder, a civic organizer, a designer) fills
 * from logged wins, their storefront, and press — there is no commit stream to
 * mine, and we must not pretend there is (no fake auto-fill). This maps the
 * builder's `evidenceTrack` to the right source vocabulary + fill story so the
 * workspace is relevant to the person, not to an assumed engineer.
 *
 * Honesty rule: a source only reads "connected" off REAL state. Operators fill
 * mostly by hand (logging wins) + a storefront/site URL they paste — both honest
 * — so their kit leads with the manual win and never claims an integration we
 * don't have.
 */

import {
  GitBranch,
  Megaphone,
  PenLine,
  Plug,
  Store,
  Terminal,
  type LucideIcon,
} from "lucide-react";

/** Mirrors `Builder.evidenceTrack` (inline union in domain.ts). */
export type EvidenceTrack =
  | "code"
  | "product"
  | "content"
  | "service"
  | "impact";

export type SourceState = "connected" | "idle" | "action";

export interface TrackSource {
  label: string;
  detail: string;
  state: SourceState;
  icon: LucideIcon;
  href: string;
}

export interface TrackKit {
  /** The one-line "what fills your record" story, in the builder's terms. */
  fillLine: string;
  sources: TrackSource[];
}

interface KitInputs {
  githubConnected: boolean;
  /** MCP + CLI ride the one agent key. */
  agentConnected: boolean;
  /** A project carries a live store/site URL — the operator's "connected" signal. */
  hasSiteUrl: boolean;
}

/** Coders: the auto-filling source stream is real — GitHub, the agent, the CLI. */
function codeKit({ githubConnected, agentConnected }: KitInputs): TrackKit {
  return {
    fillLine: "Your AI co-pilot is writing into your record.",
    sources: [
      {
        label: "GitHub",
        detail: githubConnected
          ? "Commits + releases become work"
          : "Connect it and commits log themselves",
        state: githubConnected ? "connected" : "idle",
        icon: GitBranch,
        href: "/app/settings#sources",
      },
      {
        label: "MCP",
        detail: agentConnected
          ? "Your agent reads + writes the record"
          : "Let your AI co-pilot fill the record",
        state: agentConnected ? "connected" : "idle",
        icon: Plug,
        href: "/app/settings#sources",
      },
      {
        label: "CLI",
        detail: agentConnected
          ? "Log work from the terminal"
          : "Push updates from your terminal",
        state: agentConnected ? "connected" : "idle",
        icon: Terminal,
        href: "/app/settings#sources",
      },
    ],
  };
}

/**
 * Operators (product / service / impact / content): no commit stream to mine.
 * The record fills from logged wins (the primary, honest source), a storefront
 * or site, and press. Leads with the manual win — that's how this work is
 * actually evidenced.
 */
function operatorKit({ hasSiteUrl }: KitInputs): TrackKit {
  return {
    fillLine: "Every win you log becomes evidence on your record.",
    sources: [
      {
        label: "Log a win",
        detail: "Landed a store, launched a product, earned a cert — log it",
        state: "action",
        icon: PenLine,
        href: "/app/projects/new",
      },
      {
        label: "Your store or site",
        detail: hasSiteUrl
          ? "Your record points at what you sell"
          : "Add your storefront or site link",
        state: hasSiteUrl ? "connected" : "idle",
        icon: Store,
        href: "/app/settings#sources",
      },
      {
        label: "Press & mentions",
        detail: "Paste a feature or mention — provenance for your work",
        state: "action",
        icon: Megaphone,
        href: "/app/projects/new",
      },
    ],
  };
}

export function getTrackKit(
  evidenceTrack: EvidenceTrack | undefined,
  inputs: KitInputs,
): TrackKit {
  return evidenceTrack && evidenceTrack !== "code"
    ? operatorKit(inputs)
    : codeKit(inputs);
}
