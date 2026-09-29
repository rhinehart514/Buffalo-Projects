import "server-only";
import type { NextRequest } from "next/server";
import { NextResponse } from "next/server";
import { z } from "zod";

import { SearchError } from "./relevance";
import {
  COOKIE,
  createCommonsAccess,
  SESSION_SECONDS,
  type CommonsAccess,
} from "./session";
import { createCommonsStore, type CommonsStore } from "./store";

const headers = {
  "Cache-Control": "private, no-store",
  "X-Robots-Tag": "noindex, nofollow",
};
const passwordSchema = z.object({ password: z.string().max(128) });
const searchSchema = z.object({
  query: z.string().trim().min(2).max(200),
  collector: z.enum([
    "",
    "researchers",
    "developers",
    "university",
    "regional_institutions",
    "ecosystem",
  ]),
  page: z.number().int().min(1).max(1000),
});
function sameOrigin(request: NextRequest) {
  return request.headers.get("origin") === new URL(request.url).origin;
}
function refuse(error: string, status: number) {
  return NextResponse.json({ error }, { status, headers });
}
/** A request body that is JSON, or null when it is not. */
function json(raw: string) {
  try {
    return z.json().parse(JSON.parse(raw));
  } catch {
    return null;
  }
}

/** The Commons data-test endpoints; every data read happens after authorization. */
export function createCommonsHttp(
  access: CommonsAccess = createCommonsAccess(),
  store: CommonsStore = createCommonsStore(),
) {
  return {
    async listPeople(request: NextRequest) {
      try {
        if (!(await access.authorized())) {
          return refuse("Enter the password to continue.", 401);
        }
        const p = request.nextUrl.searchParams;
        const query = p.get("q") ?? "";
        const collector = p.get("collector") ?? "";
        const page = Number(p.get("page") ?? "1");
        if (
          query.length > 200 ||
          collector.length > 50 ||
          !Number.isSafeInteger(page) ||
          page < 1
        ) {
          return refuse("Check your search and page number.", 400);
        }
        return NextResponse.json(
          await store.findPeople(query, collector, page),
          { headers },
        );
      } catch {
        return refuse(
          "The hosted dataset could not be loaded. Please try again.",
          503,
        );
      }
    },
    async readPerson(id: string) {
      try {
        if (!(await access.authorized())) {
          return refuse("Enter the password to continue.", 401);
        }
        const person = await store.readPerson(id);
        return person
          ? NextResponse.json(person, { headers })
          : refuse("Record not found.", 404);
      } catch {
        return refuse(
          "This record could not be loaded. Please try again.",
          503,
        );
      }
    },
    async searchRelevant(request: NextRequest) {
      if (!sameOrigin(request)) {
        return refuse("Request origin is not allowed.", 403);
      }
      try {
        if (!(await access.authorized())) {
          return refuse("Enter the password to continue.", 401);
        }
        const raw = await request.text();
        if (raw.length > 2048) {
          return refuse("Search is too long.", 400);
        }
        const parsed = searchSchema.safeParse(json(raw));
        if (!parsed.success) {
          return refuse(
            "Enter a search of 2–200 characters and select a collection source.",
            400,
          );
        }
        const { query, collector, page } = parsed.data;
        const session = await access.session();
        if (!session) {
          return refuse("Enter the password to continue.", 401);
        }
        return NextResponse.json(
          await store.findRelevantPeople(query, collector, page, session),
          { headers },
        );
      } catch (error) {
        return error instanceof SearchError
          ? refuse(error.message, error.status)
          : refuse("Search is temporarily unavailable. Please try again.", 503);
      }
    },
    async signIn(request: NextRequest) {
      if (!sameOrigin(request)) {
        return refuse("Request origin is not allowed.", 403);
      }
      try {
        const ip =
          request.headers
            .get("x-vercel-forwarded-for")
            ?.split(",")[0]
            ?.trim() ??
          request.headers.get("x-forwarded-for")?.split(",")[0]?.trim() ??
          "unknown";
        if (!(await access.allowAttempt(ip))) {
          return NextResponse.json(
            { error: "Too many attempts. Try again in 15 minutes." },
            { status: 429, headers: { ...headers, "Retry-After": "900" } },
          );
        }
        const raw = await request.text();
        if (raw.length > 1024) {
          return refuse("Password is too long.", 400);
        }
        const body = json(raw);
        if (body === null) {
          return refuse("Enter a password.", 400);
        }
        const parsed = passwordSchema.safeParse(body);
        if (
          !parsed.success ||
          !(await access.verifyPassword(parsed.data.password))
        ) {
          return refuse("That password is incorrect.", 401);
        }
        const response = NextResponse.json({ ok: true }, { headers });
        response.cookies.set(COOKIE, await access.issueSession(), {
          httpOnly: true,
          secure: process.env.NODE_ENV === "production",
          sameSite: "strict",
          path: "/datatest",
          maxAge: SESSION_SECONDS,
        });
        return response;
      } catch {
        return refuse(
          "Access is temporarily unavailable. Try again shortly.",
          503,
        );
      }
    },
    signOut(request: NextRequest) {
      if (!sameOrigin(request)) {
        return refuse("Request origin is not allowed.", 403);
      }
      const response = NextResponse.json({ ok: true }, { headers });
      response.cookies.set(COOKIE, "", {
        httpOnly: true,
        secure: process.env.NODE_ENV === "production",
        sameSite: "strict",
        path: "/datatest",
        maxAge: 0,
      });
      return response;
    },
  };
}

/** The production gate and endpoints, sharing one config and snapshot cache. */
export const commonsAccess = createCommonsAccess();
export const commonsHttp = createCommonsHttp(commonsAccess);
