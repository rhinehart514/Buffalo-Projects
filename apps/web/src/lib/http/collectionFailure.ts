import { z } from "zod";

export const CollectorFailureSchema = z.object({
  kind: z.enum(["listing", "detail", "organization", "response"]),
  code: z.enum([
    "timeout",
    "aborted",
    "http",
    "response_too_large",
    "invalid_json",
    "invalid_response",
    "invalid_url",
    "unapproved_host",
    /** The source's robots.txt disallows the URL for our user agent. */
    "robots_disallowed",
    /** The source's robots.txt answered 5xx/429 or not at all: rules unknown. */
    "robots_unavailable",
    /** The host answered with a bot challenge (Cloudflare `cf-mitigated: challenge`). */
    "challenged",
    "organization_mismatch",
    "truncated",
    "fetch",
  ]),
  message: z.string(),
  httpStatus: z.number().nullable(),
  url: z.string().nullable(),
  externalId: z.string().nullable(),
});

export type CollectorFailure = z.infer<typeof CollectorFailureSchema>;
export type CollectorFailureCode = CollectorFailure["code"];
