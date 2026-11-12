// The owner reads behind Home. Home has no route of its own: it reads the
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
import { callEventSchema, type CallEvent } from "@/profile/callEventContract";
import {
  atLevel,
  importStateSchema,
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

export interface HomeRead {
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

type Grid = Pick<HomeRead, "state" | "checks" | "handoffs">;
const NO_GRID: Grid = { state: null, checks: [], handoffs: [] };

export interface HomeApi {
  read: () => Promise<HomeRead>;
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
  open: (input: OpenExchange) => Promise<{ url: string | null }>;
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

export const homeApi: HomeApi = {
  async read() {
    const [grid, exchanges, wants, papers, roles, calls, notices] =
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
      ]);
    const matched = opportunitiesResponseSchema.safeParse(roles);
    return {
      ...grid,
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
      return { url: null };
    }
    const link = linkSchema.parse(
      await clientRequest<unknown>(
        `/api/builder/exchanges/${encodeURIComponent(exchange.id)}/link`,
        { method: "POST" },
      ),
    );
    return { url: link.url };
  },
};
