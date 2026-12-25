import type { Metadata } from "next";

import { AuthorizeScreen } from "./screen";

import { FormPage } from "@/components/patterns/FormPage";
import { Plate } from "@/components/ui/Plate";
import { offerClaudeDoor } from "@/lib/claudeDoor";
import { getSiteUrl } from "@/lib/siteOrigin";
import { agentJobPostingOpen } from "@/organizations/agentPosting";
import {
  OAuthError,
  parseAuthorizeRequest,
  redirectLabel,
} from "@/projectRecord/oauth";
import { clientForAuthorize } from "@/projectRecord/oauthStore";
import { adminDb } from "@/services/firebaseAdmin";

export const metadata: Metadata = {
  title: "Connect an agent",
  description: "Let an AI app work on your Buffalo Projects projects.",
};

export const dynamic = "force-dynamic";

type Params = Record<string, string | string[] | undefined>;

const INCOMPLETE =
  "It’s missing a part. Go back to Claude or ChatGPT and choose Connect again.";

/**
 * Where Claude, ChatGPT, Cursor or VS Code send a person to connect the
 * builder MCP. The request is checked here first: a bad one is explained on
 * this page and never sent back to an address we can't vouch for.
 */
export default async function AuthorizePage({
  searchParams,
}: {
  searchParams: Promise<Params>;
}) {
  const raw = await searchParams;
  const query = new URLSearchParams();
  for (const [name, value] of Object.entries(raw)) {
    if (value !== undefined && !Array.isArray(value)) {
      query.set(name, value);
    }
  }
  let client: { name: string; returnsTo: string } | null = null;
  let problem: string | null = null;
  try {
    let request;
    try {
      request = parseAuthorizeRequest(query, getSiteUrl());
    } catch (error) {
      // A malformed link is the app's to fix; the person can only retry.
      if (error instanceof OAuthError) {
        throw new OAuthError(error.code, INCOMPLETE);
      }
      throw error;
    }
    const registered = await clientForAuthorize(adminDb, request);
    client = {
      name: registered.name,
      returnsTo: redirectLabel(request.redirectUri),
    };
  } catch (error) {
    if (!(error instanceof OAuthError)) {
      throw error;
    }
    problem = error.message;
  }

  // Claude adds idp_hint=claude when the person chose Continue with Claude
  // in its connect dialog: that door leads, every other way stays a click off.
  const here = `/oauth/authorize?${query.toString()}`;
  const claudeHref = offerClaudeDoor(query.get("idp_hint") === "claude")
    ? `/api/auth/claude?redirect=${encodeURIComponent(here)}`
    : null;

  // No route group wraps /oauth, so the page draws its own main landmark.
  return (
    <main id="main-content">
      {client ? (
        <AuthorizeScreen
          clientName={client.name}
          returnsTo={client.returnsTo}
          query={query.toString()}
          claudeHref={claudeHref}
          mayPostJobs={agentJobPostingOpen()}
        />
      ) : (
        <FormPage width="narrow" title="This sign-in link doesn’t work">
          <Plate radius="lg" padding="lg">
            <p className="text-body leading-body text-ink-2">{problem}</p>
          </Plate>
        </FormPage>
      )}
    </main>
  );
}
