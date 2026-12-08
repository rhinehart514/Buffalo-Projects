// A pretend web for tests: each address answers what the test says, and
// everything else answers 404. Records every call with its headers.

import type { ProbePorts } from "../siteProbe";

type Json =
  | string
  | number
  | boolean
  | null
  | readonly Json[]
  | { readonly [key: string]: Json };

type Reply = () => Response;

export const json =
  (body: Json, headers: Readonly<Record<string, string>> = {}): Reply =>
  () =>
    Response.json(body, { headers: { ...headers } });

export const status =
  (code: number): Reply =>
  () =>
    new Response(null, { status: code });

export const text =
  (body: string, contentType = "text/plain"): Reply =>
  () =>
    new Response(body, { headers: { "Content-Type": contentType } });

export interface WebCall {
  readonly url: string;
  readonly headers: Readonly<Record<string, string>>;
}

export function fakeWeb(routes: Readonly<Record<string, Reply>>) {
  const calls: WebCall[] = [];
  const fetcher: typeof fetch = (input, init) => {
    const url = input instanceof Request ? input.url : String(input);
    calls.push({
      url,
      headers: Object.fromEntries(new Headers(init?.headers).entries()),
    });
    const reply = routes[url];
    return Promise.resolve(
      reply ? reply() : new Response("not found", { status: 404 }),
    );
  };
  const resolve = () => Promise.resolve(["93.184.216.34"]);
  const probePorts: ProbePorts = {
    fetch: async (url) => fetcher(url.href),
    resolve,
    clock: () => 0,
  };
  return {
    fetch: fetcher,
    calls,
    probePorts,
    site: { fetcher, resolve, certificateDaysLeft: () => Promise.resolve(60) },
  };
}

/** A GitHub repository answer, with anything overridden. */
export function repoAnswer(
  fullName: string,
  overrides: { readonly [key: string]: Json } = {},
) {
  const [, name = fullName] = fullName.split("/");
  return {
    full_name: fullName,
    name,
    html_url: `https://github.com/${fullName}`,
    description: `${name} does one thing`,
    homepage: `https://${name}.example.com`,
    topics: ["buffalo"],
    language: "TypeScript",
    license: { spdx_id: "MIT", name: "MIT License" },
    stargazers_count: 4,
    open_issues_count: 1,
    pushed_at: "2026-12-07T00:00:00Z",
    fork: false,
    archived: false,
    private: false,
    ...overrides,
  };
}
