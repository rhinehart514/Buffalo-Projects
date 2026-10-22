import { NextResponse } from "next/server";
import { z } from "zod";

import { FACT_WORK_MODES, SECTORS } from "@/jobs/schema";
import { InvalidCursorError } from "@/jobs/searchHelpers";
import { STUDENT_TRACKS } from "@/jobs/studentTracks";
import { STUDY_AREA_SLUGS } from "@/jobs/studyAreas";
import { listStudentOpportunities } from "@/services/internshipMatchService";

export const dynamic = "force-dynamic";
export const revalidate = 0;

const DEFAULT_LIMIT = 20;
const MAX_LIMIT = 50;
const CACHE_CONTROL = "public, max-age=30, s-maxage=60, must-revalidate";

const CORS = { "Access-Control-Allow-Origin": "*" };

class InvalidQueryError extends Error {}

function single(params: URLSearchParams, name: string): string | null {
  const values = [...new Set(params.getAll(name))];
  if (values.length > 1) {
    throw new InvalidQueryError(`${name} must be supplied at most once`);
  }
  const value = values[0]?.trim();
  return value ? value : null;
}

function oneOf<const T extends readonly [string, ...string[]]>(
  raw: string | null,
  name: string,
  allowed: T,
): T[number] | null {
  if (raw === null) {
    return null;
  }
  const parsed = z.enum(allowed).safeParse(raw);
  if (!parsed.success) {
    throw new InvalidQueryError(
      `${name} must be one of: ${allowed.join(", ")}`,
    );
  }
  return parsed.data;
}

function parseLimit(raw: string | null): number {
  if (raw === null) {
    return DEFAULT_LIMIT;
  }
  const value = Number(raw);
  if (!/^\d+$/.test(raw) || !Number.isSafeInteger(value) || value < 1) {
    throw new InvalidQueryError("limit must be a positive integer");
  }
  return Math.min(value, MAX_LIMIT);
}

function parseSkill(raw: string | null): string | null {
  if (raw !== null && raw.length > 40) {
    throw new InvalidQueryError("skill must be 40 characters or fewer");
  }
  return raw;
}

function errorResponse(message: string, status = 400) {
  return NextResponse.json(
    { error: message },
    { status, headers: { ...CORS, "Cache-Control": "no-store" } },
  );
}

/**
 * Internships and early-career openings in Buffalo and Western New York.
 * Free, no key, and read-only: it serves public postings and nothing else.
 */
export function GET(request: Request) {
  const params = new URL(request.url).searchParams;
  let query: Parameters<typeof listStudentOpportunities>[0];
  try {
    query = {
      track: oneOf(single(params, "track"), "track", STUDENT_TRACKS),
      sector: oneOf(single(params, "sector"), "sector", SECTORS),
      area: oneOf(single(params, "area"), "area", STUDY_AREA_SLUGS),
      workMode: oneOf(single(params, "workMode"), "workMode", FACT_WORK_MODES),
      skill: parseSkill(single(params, "skill")),
      cursor: single(params, "cursor"),
      limit: parseLimit(single(params, "limit")),
    };
  } catch (error) {
    return errorResponse(
      error instanceof InvalidQueryError
        ? error.message
        : "Invalid query parameters",
    );
  }

  try {
    const response = NextResponse.json(listStudentOpportunities(query));
    response.headers.set("Cache-Control", CACHE_CONTROL);
    response.headers.set("Access-Control-Allow-Origin", "*");
    return response;
  } catch (error) {
    if (error instanceof InvalidCursorError) {
      return errorResponse(error.message);
    }
    return errorResponse("Internships are temporarily unavailable", 503);
  }
}
