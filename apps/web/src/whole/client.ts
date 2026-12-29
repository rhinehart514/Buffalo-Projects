import { startedAnswerSchema } from "@buffalo/schema";
import { z } from "zod";

import { readAppData } from "./appDataClient";
import type { Rule } from "./contract";
import { prepare } from "./model/data";
import type { State, Thing } from "./model/engine";
import { fix } from "./model/engine";
import { cents } from "./model/lists";
import { wholeMineSchema } from "./savedContract";
import { drawIconsFrom } from "./sky/iconPath";

import type { Opening } from "@/intent/officialPages";
import { buffaloRowsSchema } from "@/intent/rows";
import {
  authorizedRequest,
  ClientRequestError,
} from "@/services/http/clientRequest";

/** Everything open in Buffalo, ready for the app to search. */
export async function openInBuffalo() {
  const [response, rules, openings, icons] = await Promise.all([
    fetch("/api/whole/buffalo"),
    readAppData<Rule[]>("rules"),
    readAppData<Opening[]>("openings"),
    readAppData<Record<string, string>>("icons"),
  ]);
  if (!response.ok) {
    throw new ClientRequestError("Buffalo didn’t load", response.status);
  }
  const rows = fix(buffaloRowsSchema.parse(await response.json()));
  for (const [, , , pay] of rows.jobs) {
    if (pay) {
      pay[0] = cents(pay[0]);
    }
  }
  drawIconsFrom(icons);
  return { d: prepare(rows, rules, openings), today: rows.today };
}

async function asked<T>(
  schema: z.ZodType<T>,
  url: string,
  init?: RequestInit,
): Promise<T> {
  const response = await authorizedRequest(url, init);
  return schema.parse(await response.json());
}

const sent = (method: string, body: string): RequestInit => ({
  method,
  headers: { "Content-Type": "application/json" },
  body,
});

export const readMine = () => asked(wholeMineSchema, "/api/whole/me");

/** The most a browser sends for a page that is already closing. */
const LEAVING_MOST = 60_000;
const revisionSchema = z.object({ revision: z.number() });

/** `leaving` lets it finish after the page is gone, when it is small enough. */
export function saveMine(from: number, state: State, leaving = false) {
  const body = JSON.stringify({ from, state });
  return asked(revisionSchema, "/api/whole/me", {
    ...sent("PUT", body),
    keepalive: leaving && new Blob([body]).size < LEAVING_MOST,
  });
}

/**
 * The project behind something they're building. Asking again, from this
 * window or another, gets the same one: it goes by the day and the words,
 * never its place in the list, which another window can change. `nth` tells
 * apart two they typed the same.
 */
export async function startProject(x: Thing, nth = 0) {
  const said = x.said
    .toLowerCase()
    .replace(/[^\p{L}\p{N}]+/gu, "-")
    .slice(0, 150);
  const { project, started } = await asked(
    startedAnswerSchema,
    "/api/projects",
    sent(
      "POST",
      JSON.stringify({
        clientId: ["whole", x.made, said, ...(nth ? [nth] : [])].join("-"),
        name: (x.name.trim() || x.said.trim()).slice(0, 80),
        line: x.said.slice(0, 200),
      }),
    ),
  );
  return { id: project.id, name: project.name, started };
}

const renamedSchema = z.object({
  project: z.object({ name: z.string(), revision: z.number() }),
});

export async function nameProject(id: string, name: string, revision: number) {
  const { project } = await asked(
    renamedSchema,
    `/api/projects/${id}`,
    sent("PATCH", JSON.stringify({ expectedRevision: revision, name })),
  );
  return project;
}

const notes = (id: string) => `/api/projects/${id}/shared-notes`;
const sharedSchema = z.object({
  note: z.object({ token: z.string(), link: z.string() }),
});

/** A page only its link opens, until the day they picked. */
export async function shareLines(id: string, text: string, endsOn: string) {
  const { note } = await asked(
    sharedSchema,
    notes(id),
    sent("POST", JSON.stringify({ text, endsOn })),
  );
  return { url: note.link, token: note.token };
}

export const stopSharing = (id: string, token: string) =>
  authorizedRequest(`${notes(id)}?token=${encodeURIComponent(token)}`, {
    method: "DELETE",
  });
