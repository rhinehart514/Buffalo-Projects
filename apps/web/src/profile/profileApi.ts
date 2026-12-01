// The owner reads behind the profile. It stores nothing: one read
// (GET /api/builder/profile, composed in read.ts) returns what the Grid,
// Exchanges, Wants, Papers, Calls, Notices and the team already hold for this
// person. It can never show more than each of those shows its owner.

import type { Handoff, StoredCheck } from "@buffalo/schema";
import { z } from "zod";

import type { PendingQuestion } from "./contracts";
import {
  profileReadBodySchema,
  type CoOwnedProject,
  type OwnProject,
  type Waiting,
} from "./readContract";

import type { Background, BackgroundInput } from "@/background/contracts";
import type { CallEvent } from "@/calls/eventContract";
import {
  exchangeSchema,
  type Exchange,
  type OpenExchange,
} from "@/exchanges/contracts";
import type { JobMatch, SkillJobMatch } from "@/jobs/projectMatchContract";
import { clientRequest } from "@/lib/http/clientRequest";
import type { Papers, PapersInput } from "@/papers/contracts";
import type { PublicEngagementCredit } from "@/projectEngagements/contracts";
import type { ImportedProject } from "@/projectImport/github";
import {
  atLevel,
  sharingOf,
  type ImportState,
  type SharingLevel,
} from "@/projectImport/model";
import type { Wants, WantsInput } from "@/wants/contracts";

const openedSchema = z.object({ exchange: exchangeSchema });
const linkSchema = z.object({ url: z.string().url() });
const queuedSchema = z.object({ queued: z.array(z.string()) });
const askLinkSchema = z.object({ url: z.string().url().nullable() });
const addedSchema = z.object({
  id: z.string(),
  name: z.string(),
  /** True when the address was already one of the person's projects. */
  existing: z.boolean().optional(),
  /** The page hid behind a wall, so the person names it. */
  walled: z.boolean().optional(),
});

/** A teammate's projects as the team sees them: shared at Team or wider. */
export interface Teammate {
  readonly uid: string;
  readonly name: string;
  readonly login: string | null;
  readonly projects: readonly ImportedProject[];
  readonly checks: readonly StoredCheck[];
  readonly handoffs: readonly Handoff[];
  readonly levels: ReadonlyMap<string, SharingLevel>;
}

export interface TeamRead {
  readonly id: string;
  readonly name: string;
  readonly mates: readonly Teammate[];
}

export interface ProfileRead {
  /** The first team the person is on, with what teammates share. */
  readonly team: TeamRead | null;
  readonly state: ImportState | null;
  readonly checks: readonly StoredCheck[];
  readonly handoffs: readonly Handoff[];
  readonly exchanges: readonly Exchange[];
  readonly wants: Wants;
  /** What the person has done, in their own lines. */
  readonly background: Background;
  readonly papers: Papers;
  /** Projects someone else started that the person co-owns. */
  readonly coOwned: readonly CoOwnedProject[];
  /** The person's own Work Projects, each the record a board row is. */
  readonly own: readonly OwnProject[];
  /** Replies owed, credits to confirm and asks to approve. */
  readonly waiting: readonly Waiting[];
  /** Whether goals and parts are open to this account. */
  readonly modelEnabled: boolean;
  /** Credits both sides kept, read for this person. */
  readonly credits: {
    readonly onProjects: readonly PublicEngagementCredit[];
    readonly asParty: readonly PublicEngagementCredit[];
  };
  readonly roles: readonly JobMatch[];
  readonly skillMatches: readonly SkillJobMatch[];
  /** Events coming up that a project could be brought to. */
  readonly events: readonly CallEvent[];
  /** False when the person turned off email about their projects. */
  readonly emails: boolean;
}

export interface ProfileApi {
  read: () => Promise<ProfileRead>;
  /**
   * Remove one of the person's projects in one request: its asks are
   * withdrawn and waiting credit requests taken back, then it is deleted.
   */
  removeProject: (workProjectId: string) => Promise<void>;
  /** Who can see a project kept only as a Work Project, set on the Project itself. */
  setWorkPrivacy: (
    workProjectId: string,
    privacy: "private" | "link" | "public",
  ) => Promise<void>;
  /** Do what a yes on a question means. */
  act: (
    action: NonNullable<PendingQuestion["onYes"]>,
    reply?: { readonly declined: boolean; readonly note: string },
  ) => Promise<void>;
  /** A fresh link to hand to the other side of one exchange. */
  link: (exchangeId: string) => Promise<string>;
  /** The link people can put questions to this person through. Made on first use. */
  askLink: () => Promise<string>;
  saveWants: (input: WantsInput) => Promise<void>;
  /** Keep the lines of a pasted resume (contact lines are dropped). */
  saveBackground: (input: BackgroundInput) => Promise<void>;
  /** Add something by its name: an idea, or a shop whose page can't be read. */
  addNamed: (input: {
    name: string;
    line?: string | undefined;
    address?: string | undefined;
  }) => Promise<{ id: string; name: string; existing?: boolean | undefined }>;
  /** Replace the papers the person says they hold, each with the day it runs out if it does. */
  savePapers: (held: PapersInput["held"]) => Promise<void>;
  /** Open an exchange and return the link to hand to the other side, if it has one. */
  open: (
    input: OpenExchange,
  ) => Promise<{ url: string | null; exchangeId: string }>;
  /** Let one project out as far as a level, with the people named as on it. */
  setSharing: (
    repo: string,
    sharing: SharingLevel,
    team: readonly string[],
  ) => Promise<void>;
  /** Add something you made by its address. Rejects with why it couldn't be read. */
  addLink: (url: string) => Promise<{
    id: string;
    name: string;
    existing?: boolean | undefined;
    walled?: boolean | undefined;
  }>;
  removeLink: (id: string) => Promise<void>;
  /** The owner's own name and one line for a project. */
  rename: (
    repo: string,
    naming: { title: string; description?: string | undefined },
  ) => Promise<void>;
  /** Show this picture for a project instead of the one its page offers. */
  setPicture: (repo: string, url: string) => Promise<void>;
  setEmails: (on: boolean) => Promise<void>;
  /** Give the team's own agent a fix or a check on one project. */
  handOff: (input: HandOff) => Promise<void>;
  /** The same check on several projects, in one request. */
  handOffMany: (input: HandOffMany) => Promise<{ queued: number }>;
  /** Suggest one public project for the next This Week in Buffalo. */
  suggestThisWeek: (repo: string) => Promise<void>;
}

/** One piece of work for the person's own agent. */
export interface HandOff {
  readonly repo: string;
  readonly kind: "fix" | "check";
  /** Which result it's about; a check always names one. */
  readonly analysis?: string | undefined;
  readonly problem?: string | undefined;
}

/** One check for the person's own agent to run on several projects. */
export interface HandOffMany {
  readonly repos: readonly string[];
  readonly analysis: string;
}

const JSON_POST = {
  method: "POST",
  headers: { "content-type": "application/json" },
} as const;

export const profileApi: ProfileApi = {
  async read() {
    // One request for everything the Profile composes: see read.ts.
    const body = profileReadBodySchema.parse(
      await clientRequest<unknown>("/api/builder/profile", {
        cache: "no-store",
      }),
    );
    return {
      ...body,
      team: body.team && {
        ...body.team,
        mates: body.team.mates.map(({ choices, ...mate }) => ({
          ...mate,
          levels: new Map(
            Object.entries(choices).map(([repo, choice]) => [
              repo,
              sharingOf(choice),
            ]),
          ),
        })),
      },
    };
  },
  async link(exchangeId) {
    return linkSchema.parse(
      await clientRequest<unknown>(
        `/api/builder/exchanges/${encodeURIComponent(exchangeId)}/link`,
        { method: "POST" },
      ),
    ).url;
  },
  async askLink() {
    const current = askLinkSchema.parse(
      await clientRequest<unknown>("/api/builder/ask-link", {
        cache: "no-store",
      }),
    );
    if (current.url) {
      return current.url;
    }
    const made = askLinkSchema.parse(
      await clientRequest<unknown>("/api/builder/ask-link", { method: "POST" }),
    );
    if (!made.url) {
      throw new Error("No link was made.");
    }
    return made.url;
  },
  async act(action, reply) {
    if (action.kind === "handoff") {
      await clientRequest("/api/project-import/handoffs", {
        ...JSON_POST,
        body: JSON.stringify({
          repo: action.repo,
          kind: "fix",
          problem: action.problem,
        }),
      });
      return;
    }
    const base = `/api/builder/exchanges/${encodeURIComponent(action.exchangeId)}`;
    if (action.kind === "seen") {
      await clientRequest(`${base}/seen`, { method: "POST" });
      return;
    }
    if (action.kind === "reply") {
      await clientRequest(`${base}/moves`, {
        ...JSON_POST,
        body: JSON.stringify(
          reply?.declined
            ? { did: "declined" }
            : { did: "answered", note: reply?.note },
        ),
      });
      return;
    }
    await clientRequest(`${base}/moves`, {
      ...JSON_POST,
      body: JSON.stringify({ did: action.did }),
    });
  },
  async setSharing(repo, sharing, team) {
    await clientRequest("/api/project-import", {
      method: "PATCH",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({
        repo,
        choice: atLevel({ show: true, team: [...team] }, sharing),
      }),
    });
  },
  async saveBackground(input) {
    await clientRequest("/api/builder/background", {
      method: "PUT",
      headers: { "content-type": "application/json" },
      body: JSON.stringify(input),
    });
  },
  async addNamed(input) {
    return addedSchema.parse(
      await clientRequest<unknown>("/api/project-import/named", {
        ...JSON_POST,
        body: JSON.stringify(input),
      }),
    );
  },
  async addLink(url) {
    return addedSchema.parse(
      await clientRequest<unknown>("/api/project-import/links", {
        ...JSON_POST,
        body: JSON.stringify({ url }),
      }),
    );
  },
  async removeLink(id) {
    await clientRequest("/api/project-import/links", {
      method: "DELETE",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({ id }),
    });
  },
  async setWorkPrivacy(workProjectId, privacy) {
    await clientRequest(
      `/api/builder/projects/${encodeURIComponent(workProjectId)}`,
      {
        method: "PUT",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ privacy }),
      },
    );
  },
  async removeProject(workProjectId) {
    await clientRequest(
      `/api/builder/projects/${encodeURIComponent(workProjectId)}/remove`,
      { method: "POST" },
      "Couldn’t remove it. Nothing changed; try again.",
    );
  },

  async rename(repo, naming) {
    const line = naming.description?.trim();
    await clientRequest("/api/project-import", {
      method: "PATCH",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({
        repo,
        choice: line
          ? { show: true, title: naming.title, description: line }
          : { show: true, title: naming.title },
      }),
    });
  },
  async setPicture(repo, url) {
    await clientRequest("/api/project-import", {
      method: "PATCH",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({ repo, choice: { show: true, picture: url } }),
    });
  },
  async suggestThisWeek(repo) {
    await clientRequest("/api/project-import/this-week", {
      ...JSON_POST,
      body: JSON.stringify({ repo }),
    });
  },
  async handOff(input) {
    await clientRequest("/api/project-import/handoffs", {
      ...JSON_POST,
      body: JSON.stringify({
        repo: input.repo,
        kind: input.kind,
        analysis: input.analysis,
        problem: input.problem?.slice(0, 400),
      }),
    });
  },
  async handOffMany(input) {
    const { queued } = queuedSchema.parse(
      await clientRequest<unknown>("/api/project-import/handoffs/batch", {
        ...JSON_POST,
        // A request that never answers must not leave a button waiting.
        signal: AbortSignal.timeout(20_000),
        body: JSON.stringify({
          repos: input.repos,
          kind: "check",
          analysis: input.analysis,
        }),
      }),
    );
    return { queued: queued.length };
  },
  async setEmails(on) {
    await clientRequest("/api/builder/notices", {
      method: "PUT",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({ muted: !on }),
    });
  },
  async saveWants(input) {
    await clientRequest("/api/builder/wants", {
      method: "PUT",
      headers: { "content-type": "application/json" },
      body: JSON.stringify(input),
    });
  },
  async savePapers(held) {
    await clientRequest("/api/builder/papers", {
      method: "PUT",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({ held }),
    });
  },
  async open(input) {
    const { exchange } = openedSchema.parse(
      await clientRequest<unknown>("/api/builder/exchanges", {
        ...JSON_POST,
        body: JSON.stringify(input),
      }),
    );
    // An application goes to the employer's own form, so it has no link.
    if (exchange.kind === "application" || !input.sent) {
      return { url: null, exchangeId: exchange.id };
    }
    const link = linkSchema.parse(
      await clientRequest<unknown>(
        `/api/builder/exchanges/${encodeURIComponent(exchange.id)}/link`,
        { method: "POST" },
      ),
    );
    return { url: link.url, exchangeId: exchange.id };
  },
};
