/** The gate's and repair's live reads, paced like the accuracy audit. */
import { lookup } from "node:dns/promises";
import { connect } from "node:tls";

import { readSource } from "../accuracy/sourceRead";

import type { GateDeps } from "./gate";

import {
  CollectorError,
  fetchTextWithStatus,
} from "@/lib/http/collectionTransport";
import type { CollectorFetchOptions } from "@/lib/http/collectionTypes";
import { HostThrottle, hostLimit } from "@/lib/http/hostThrottle";
import { fileExtractionCache } from "@/services/groundedExtraction";
import { jevRunner, rateLimited } from "@/services/jev";
import { htmlToText } from "@/services/pageText";

const HOST_GAP_MS = 1_500;
const JEV_REQUESTS_PER_MINUTE = 600;

/** Jev and its decision cache, shared with the refresh so nothing is asked twice. */
export function liveJudge(cacheDirectory: string): GateDeps["judge"] {
  const jev = jevRunner();
  return {
    run: jev ? rateLimited(jev, JEV_REQUESTS_PER_MINUTE) : null,
    cache: fileExtractionCache(cacheDirectory),
  };
}

export function liveReads(): Pick<GateDeps, "readPosting" | "readBoardText"> {
  // One request at a time per host, 1.5 s apart. Hosts that ask for more (a
  // Crawl-delay) keep their own limit.
  const options: CollectorFetchOptions = {
    timeoutMs: 15_000,
    retries: 1,
    throttle: new HostThrottle((group) => ({
      concurrency: 1,
      minIntervalMs: Math.max(HOST_GAP_MS, hostLimit(group).minIntervalMs),
    })),
  };
  return {
    readPosting: (job) => readSource(job, options),
    readBoardText: async (url) => {
      try {
        const host = new URL(url).hostname;
        const page = await fetchTextWithStatus(url, {
          ...options,
          allowedHosts: [host],
          allowedHostRelation: "exact",
          headers: { Accept: "text/html" },
        });
        // The <title> often names the employer on a board drawn by script.
        const title = /<title[^>]*>([\s\S]*?)<\/title>/iu.exec(page.text)?.[1];
        return `${title ?? ""}\n${htmlToText(page.text)}`;
      } catch {
        return null;
      }
    },
  };
}

const CERTIFICATE_ERROR = /CERT|SELF_SIGNED|UNABLE_TO_VERIFY/u;

/** The TLS error a verified connection to `host` hits, or null. */
function certificateError(host: string): Promise<string | null> {
  return new Promise((resolve) => {
    const socket = connect({ host, port: 443, servername: host });
    const done = (value: string | null) => {
      socket.destroy();
      resolve(value);
    };
    socket.setTimeout(10_000, () => done(null));
    socket.once("secureConnect", () => done(null));
    socket.once("error", (error: Error & { code?: string }) =>
      done(
        CERTIFICATE_ERROR.test(error.code ?? "") ? (error.code ?? null) : null,
      ),
    );
  });
}

/** What a look at a source's address found. */
export type Probe =
  | { kind: "no-address" }
  | { kind: "bad-certificate"; detail: string }
  | { kind: "unreachable"; detail: string }
  | { kind: "wall"; detail: string }
  | { kind: "moved"; to: string }
  | { kind: "gone"; status: number }
  | { kind: "answers" };

/** Why a source's address does or does not answer, one polite request a hop. */
export async function probeSource(
  url: string,
  lookupHost: (host: string) => Promise<{ address: string }> = (host) =>
    lookup(host),
  checkCertificate = certificateError,
): Promise<Probe> {
  let target = new URL(url);
  const start = target;
  try {
    await lookupHost(target.hostname);
  } catch {
    return { kind: "no-address" };
  }
  const certificate = await checkCertificate(target.hostname);
  if (certificate) {
    return { kind: "bad-certificate", detail: certificate };
  }
  for (let hop = 0; hop < 5; hop += 1) {
    let response;
    try {
      // Robots.txt is asked before every hop.
      response = await fetchTextWithStatus(target.href, {
        timeoutMs: 20_000,
        retries: 0,
        redirect: "manual",
        allowedHosts: [target.hostname],
        allowedHostRelation: "exact",
        headers: { Accept: "text/html" },
      });
    } catch (error) {
      if (!(error instanceof CollectorError)) {
        return { kind: "unreachable", detail: String(error) };
      }
      if (error.code === "robots_disallowed" || error.code === "challenged") {
        return { kind: "wall", detail: error.message };
      }
      if (error.status === 401 || error.status === 403) {
        return { kind: "wall", detail: error.message };
      }
      if (error.status === 404 || error.status === 410) {
        return { kind: "gone", status: error.status };
      }
      return { kind: "unreachable", detail: error.message };
    }
    const location = response.headers?.get("location");
    if (response.status >= 300 && response.status < 400 && location) {
      target = new URL(location, target);
      continue;
    }
    const place = (value: URL) =>
      `${value.hostname.replace(/^www\./u, "")}${value.pathname.replace(/\/+$/u, "")}`;
    return place(target) === place(start)
      ? { kind: "answers" }
      : { kind: "moved", to: target.href };
  }
  return { kind: "unreachable", detail: "more than 5 redirects" };
}
