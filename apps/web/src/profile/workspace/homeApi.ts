// The owner reads behind Home. Home has no route of its own: it reads the
// Grid through the project-import API, and the person's wants and exchanges
// through theirs, and composes them here. It can never see more than each of
// those already shows its owner.

import {
  projectCheckSchema,
  type Handoff,
  type ProjectCheck,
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
  type PaperKind,
  type Papers,
} from "@/papers/contracts";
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
  checks: z.array(projectCheckSchema),
  handoffs: z.array(repositoryTaskSchema),
});
const exchangesSchema = z.object({ exchanges: z.array(exchangeSchema) });
const openedSchema = z.object({ exchange: exchangeSchema });
const linkSchema = z.object({ url: z.string().url() });
const askLinkSchema = z.object({ url: z.string().url().nullable() });

export interface HomeRead {
  readonly state: ImportState | null;
  readonly checks: readonly ProjectCheck[];
  readonly handoffs: readonly Handoff[];
  readonly exchanges: readonly Exchange[];
  readonly wants: Wants;
  readonly papers: Papers;
  readonly roles: readonly JobMatch[];
  readonly skillMatches: readonly SkillJobMatch[];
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
  savePapers: (held: readonly PaperKind[]) => Promise<void>;
  /** Open an exchange and return the link to hand to the other side, if it has one. */
  open: (input: OpenExchange) => Promise<{ url: string | null }>;
  /** Let one project out as far as a level, with the people named as on it. */
  setSharing: (
    repo: string,
    sharing: SharingLevel,
    team: readonly string[],
  ) => Promise<void>;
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
    const [grid, exchanges, wants, papers, roles] = await Promise.all([
      readGrid(),
      clientRequest<unknown>("/api/builder/exchanges", { cache: "no-store" }),
      clientRequest<unknown>("/api/builder/wants", { cache: "no-store" }),
      clientRequest<unknown>("/api/builder/papers", { cache: "no-store" }),
      // Roles are an extra; the table still loads when they can't be read.
      clientRequest<unknown>("/api/builder/opportunities", {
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
  async saveWants(input) {
    await clientRequest("/api/builder/wants", {
      method: "PUT",
      headers: { "content-type": "application/json" },
      body: JSON.stringify(input),
    });
  },
  async savePapers(held) {
    // A paper already held keeps the end date it was saved with.
    const before = papersSchema.catch(NO_PAPERS).parse(
      await clientRequest<unknown>("/api/builder/papers", {
        cache: "no-store",
      }),
    );
    const until = new Map(
      before.papers.map((paper) => [paper.kind, paper.goodUntil]),
    );
    await clientRequest("/api/builder/papers", {
      method: "PUT",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({
        held: held.map((kind) => ({ kind, goodUntil: until.get(kind) })),
      }),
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
