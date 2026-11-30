import { readJsonBody } from "@/lib/http/body";
import { CACHE_CONTROL } from "@/lib/http/cache";
import {
  type NetworkSubject,
  verifyNetworkSubject,
} from "@/lib/http/networkAuth";
import { enforce } from "@/lib/http/rateLimit";
import { jsonResponse } from "@/lib/http/response";
import { BuildConflict } from "@/lib/operationErrors";
import { logger } from "@/utils/logger";
import {
  codeInputSchema,
  joinInputSchema,
  makingInputSchema,
  type MyWaitlistView,
} from "@/waitlist/contracts";
import {
  checkMaking,
  matchBetaCode,
  myView,
  publicCount,
} from "@/waitlist/rules";
import {
  accountCreatedAt,
  admitWithCode,
  joinWaitlist,
  leaveWaitlist,
  readMyWaitlistEntry,
  updateMaking,
  waitingCount,
  waitlistCodes,
  type WaitlistAccount,
  type WaitlistStoreOptions,
} from "@/waitlist/store";

const BODY_LIMIT = { maxBytes: 8_192 };
const CODE_DID_NOT_WORK =
  "That code didn’t work. Check it with whoever gave it to you.";
const PRIVATE = { "Cache-Control": CACHE_CONTROL.privateNoStore };

function json<T>(body: T, status = 200, headers: HeadersInit = PRIVATE) {
  return jsonResponse(body, { status, headers });
}

export interface WaitlistDependencies {
  readonly verify: (request: Request) => Promise<NetworkSubject | null>;
  /** A Response when the caller must wait. */
  readonly limit: (
    budget: Budget,
    identifier: string,
  ) => Promise<Response | null>;
  readonly createdAt: (uid: string) => Promise<string | null>;
  /** The room codes that let people in now. */
  readonly codes: () => readonly string[];
  readonly store: WaitlistStoreOptions;
}

type Budget = "read" | "write" | "code";

const BUDGETS = {
  read: "api.read",
  write: "api.write",
  code: "api.waitlist-code",
} as const;

function dependencies(
  overrides: Partial<WaitlistDependencies>,
): WaitlistDependencies {
  return {
    verify: verifyNetworkSubject,
    limit: (budget, identifier) => enforce(BUDGETS[budget], identifier),
    createdAt: accountCreatedAt,
    codes: waitlistCodes,
    store: {},
    ...overrides,
  };
}

/**
 * The signed-in person's own waitlist routes. Every one needs a verified
 * email: the line is keyed by address, and admission trusts only a verified
 * one. Reads ride the read budget, changes the write budget, and room codes
 * their own small one so a code can't be guessed.
 */
export function createWaitlistHandlers(
  overrides: Partial<WaitlistDependencies> = {},
) {
  const deps = dependencies(overrides);

  async function asAccount(
    request: Request,
    budget: Budget,
    operation: (account: WaitlistAccount) => Promise<Response>,
  ): Promise<Response> {
    const subject = await deps.verify(request);
    if (!subject) {
      return json({ error: "Sign in to continue." }, 401);
    }
    if (!subject.emailVerified || subject.email === null) {
      return json(
        { error: "Open the sign-in link we emailed you, then try again." },
        403,
      );
    }
    const limited = await deps.limit(budget, subject.uid);
    if (limited) {
      return limited;
    }
    try {
      return await operation({ uid: subject.uid, email: subject.email });
    } catch (error) {
      if (error instanceof BuildConflict) {
        return json({ error: error.message }, 409);
      }
      logger.error("[waitlist] request failed", error);
      return json(
        { error: "Something went wrong on our side. Try again." },
        503,
      );
    }
  }

  async function view(
    account: WaitlistAccount,
  ): Promise<MyWaitlistView | null> {
    const mine = await readMyWaitlistEntry(account, deps.store);
    return mine ? myView(mine.entry, mine.place) : null;
  }

  /** GET /api/waitlist: my entry and place, or `{ entry: null }`. */
  function read(request: Request) {
    return asAccount(request, "read", async (account) =>
      json({ entry: await view(account) }),
    );
  }

  /** POST /api/waitlist: join the line. Joining again changes nothing. */
  function join(request: Request) {
    return asAccount(request, "write", async (account) => {
      const body: unknown = await readJsonBody(request, BODY_LIMIT).catch(
        () => ({}),
      );
      const parsed = joinInputSchema.safeParse(body ?? {});
      if (!parsed.success) {
        return json({ error: "Check the request and try again." }, 400);
      }
      const { joined } = await joinWaitlist(
        {
          ...account,
          source: parsed.data.source,
          createdAt: await deps.createdAt(account.uid),
        },
        deps.store,
      );
      return json({ entry: await view(account), joined }, joined ? 201 : 200);
    });
  }

  /** PATCH /api/waitlist: replace the answer to "What are you making?". */
  function update(request: Request) {
    return asAccount(request, "write", async (account) => {
      const parsed = makingInputSchema.safeParse(
        await readJsonBody(request, BODY_LIMIT).catch(() => null),
      );
      if (!parsed.success) {
        return json({ error: "Check what you wrote and try again." }, 400);
      }
      const checked = checkMaking(parsed.data);
      if (!checked.ok) {
        return json({ error: checked.error }, 400);
      }
      await updateMaking(account, checked.making, deps.store);
      return json({ entry: await view(account) });
    });
  }

  /** DELETE /api/waitlist: take myself out of the line. */
  function remove(request: Request) {
    return asAccount(request, "write", async (account) => {
      const removed = await leaveWaitlist(account, deps.store);
      return json({ removed });
    });
  }

  /** POST /api/waitlist/code: get in now with a room code. */
  function redeem(request: Request) {
    return asAccount(request, "code", async (account) => {
      const parsed = codeInputSchema.safeParse(
        await readJsonBody(request, BODY_LIMIT).catch(() => null),
      );
      const code = parsed.success
        ? matchBetaCode(parsed.data.code, deps.codes())
        : null;
      if (!parsed.success || !code) {
        return json({ error: CODE_DID_NOT_WORK }, 400);
      }
      await admitWithCode(
        {
          ...account,
          source: parsed.data.source,
          createdAt: await deps.createdAt(account.uid),
        },
        code,
        deps.store,
      );
      return json({ entry: await view(account) });
    });
  }

  return { read, join, update, remove, redeem };
}

/** GET /api/waitlist/count: how many people are waiting, once it is at least 25. */
export function createWaitlistCountHandler(
  overrides: {
    readonly limit?: (request: Request) => Promise<Response | null>;
    readonly count?: () => Promise<number>;
  } = {},
) {
  const count = overrides.count ?? (() => waitingCount());
  return async function readCount(request: Request): Promise<Response> {
    if (overrides.limit) {
      const limited = await overrides.limit(request);
      if (limited) {
        return limited;
      }
    }
    try {
      return json({ count: publicCount(await count()) }, 200, {
        "Cache-Control": "public, s-maxage=300, stale-while-revalidate=600",
      });
    } catch (error) {
      logger.error("[waitlist] count failed", error);
      return json({ count: null }, 200, { "Cache-Control": "no-store" });
    }
  };
}
