// The owner reads behind the profile. It has no route of its own: it reads the
// Grid through the project-import API, and the person's wants and exchanges
// through theirs, and composes them here. It can never see more than each of
// those already shows its owner.

import {
  storedCheckSchema,
  type Handoff,
  type StoredCheck,
} from "@buffalo/schema";
import { z } from "zod";

import type { PendingQuestion } from "./contracts";

import { repositoryTaskSchema } from "@/agentDelegation/repositoryTaskContracts";
import { callEventSchema, type CallEvent } from "@/calls/eventContract";
import {
  exchangeSchema,
  type Exchange,
  type OpenExchange,
} from "@/exchanges/contracts";
import {
  opportunitiesResponseSchema,
  type JobMatch,
  type SkillJobMatch,
} from "@/jobs/projectMatchContract";
import { ClientRequestError, clientRequest } from "@/lib/http/clientRequest";
import {
  NO_PAPERS,
  papersSchema,
  type Papers,
  type PapersInput,
} from "@/papers/contracts";
import {
  importedProjectSchema,
  type ImportedProject,
} from "@/projectImport/github";
import {
  atLevel,
  importStateSchema,
  projectChoiceSchema,
  sharingOf,
  type ImportState,
  type SharingLevel,
} from "@/projectImport/model";
import {
  NO_WANTS,
  wantsSchema,
  type Wants,
  type WantsInput,
} from "@/wants/contracts";

const gridSchema = z.object({
  state: importStateSchema.nullable(),
  checks: z.array(storedCheckSchema),
  handoffs: z.array(repositoryTaskSchema),
});
const exchangesSchema = z.object({ exchanges: z.array(exchangeSchema) });
const openedSchema = z.object({ exchange: exchangeSchema });
const linkSchema = z.object({ url: z.string().url() });
const askLinkSchema = z.object({ url: z.string().url().nullable() });
const callsSchema = z.object({ events: z.array(callEventSchema) });
const noticesSchema = z.object({ muted: z.boolean() });
const addedSchema = z.object({ id: z.string(), name: z.string() });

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
  readonly papers: Papers;
  readonly roles: readonly JobMatch[];
  readonly skillMatches: readonly SkillJobMatch[];
  /** Events coming up that a project could be brought to. */
  readonly events: readonly CallEvent[];
  /** False when the person turned off email about their projects. */
  readonly emails: boolean;
}

type Grid = Pick<ProfileRead, "state" | "checks" | "handoffs">;

const teamsListSchema = z.object({
  teams: z.array(z.object({ id: z.string(), name: z.string() })),
});
const teamWorkSchema = z.object({
  viewer: z.string(),
  members: z.array(
    z.object({
      person: z.object({
        uid: z.string(),
        name: z.string(),
        login: z.string().nullable(),
      }),
      projects: z.array(importedProjectSchema),
      choices: z.record(z.string(), projectChoiceSchema),
      checks: z.array(storedCheckSchema),
      handoffs: z.array(repositoryTaskSchema),
    }),
  ),
});

/** The team's shared work. A home still loads when there's no team or it can't be read. */
async function readTeam(): Promise<TeamRead | null> {
  try {
    const [team] = teamsListSchema.parse(
      await clientRequest<unknown>("/api/teams", { cache: "no-store" }),
    ).teams;
    if (!team) {
      return null;
    }
    const work = teamWorkSchema.parse(
      await clientRequest<unknown>(
        `/api/teams/${encodeURIComponent(team.id)}/projects`,
        { cache: "no-store" },
      ),
    );
    return {
      id: team.id,
      name: team.name,
      mates: work.members
        .filter((member) => member.person.uid !== work.viewer)
        .map((member) => ({
          uid: member.person.uid,
          name: member.person.name,
          login: member.person.login || null,
          projects: member.projects,
          checks: member.checks,
          handoffs: member.handoffs,
          levels: new Map(
            Object.entries(member.choices).map(([repo, choice]) => [
              repo,
              sharingOf(choice),
            ]),
          ),
        })),
    };
  } catch {
    return null;
  }
}
const NO_GRID: Grid = { state: null, checks: [], handoffs: [] };

export interface ProfileApi {
  read: () => Promise<ProfileRead>;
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
  addLink: (url: string) => Promise<{ id: string; name: string }>;
  removeLink: (id: string) => Promise<void>;
  /** Show this picture for a project instead of the one its page offers. */
  setPicture: (repo: string, url: string) => Promise<void>;
  setEmails: (on: boolean) => Promise<void>;
  /** Give the team's own agent a fix or a check on one project. */
  handOff: (input: HandOff) => Promise<void>;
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

const JSON_POST = {
  method: "POST",
  headers: { "content-type": "application/json" },
} as const;

async function readGrid(): Promise<Grid> {
  try {
    const parsed = gridSchema.parse(
      await clientRequest<unknown>("/api/project-import", {
        cache: "no-store",
      }),
    );
    return {
      state: parsed.state as ImportState | null,
      checks: parsed.checks,
      handoffs: parsed.handoffs,
    };
  } catch (problem) {
    // An account the Grid isn't open to has nothing from it to compose.
    if (problem instanceof ClientRequestError && problem.status === 403) {
      return NO_GRID;
    }
    throw problem;
  }
}

export const profileApi: ProfileApi = {
  async read() {
    const [grid, exchanges, wants, papers, roles, calls, notices, team] =
      await Promise.all([
        readGrid(),
        clientRequest<unknown>("/api/builder/exchanges", { cache: "no-store" }),
        clientRequest<unknown>("/api/builder/wants", { cache: "no-store" }),
        clientRequest<unknown>("/api/builder/papers", { cache: "no-store" }),
        // Roles are an extra; the table still loads when they can't be read.
        clientRequest<unknown>("/api/builder/opportunities", {
          cache: "no-store",
        }).catch(() => null),
        clientRequest<unknown>("/api/builder/calls", {
          cache: "no-store",
        }).catch(() => null),
        clientRequest<unknown>("/api/builder/notices", {
          cache: "no-store",
        }).catch(() => null),
        readTeam(),
      ]);
    const matched = opportunitiesResponseSchema.safeParse(roles);
    return {
      ...grid,
      team,
      exchanges: exchangesSchema.parse(exchanges).exchanges,
      wants: wantsSchema.catch(NO_WANTS).parse(wants),
      papers: papersSchema.catch(NO_PAPERS).parse(papers),
      roles: matched.success ? matched.data.matches : [],
      skillMatches: matched.success ? matched.data.skillMatches : [],
      events: callsSchema.catch({ events: [] }).parse(calls).events,
      emails: !noticesSchema.catch({ muted: false }).parse(notices).muted,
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
    // keepalive: an answer held for its Undo may go as the page is left.
    if (action.kind === "reply") {
      await clientRequest(`${base}/moves`, {
        ...JSON_POST,
        keepalive: true,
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
      keepalive: true,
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
