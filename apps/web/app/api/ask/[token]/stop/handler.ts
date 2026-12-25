import { alertPage, respondWithPage } from "@/alerts/pages";
import { createEmployerEmailStore } from "@/organizations/employerEmailStore";
import { createEmployerReadStore } from "@/organizations/employerReadStore";
import { enforce, ipIdentifier } from "@/services/http/rateLimit";

export interface StopDependencies {
  readonly about: (
    token: string,
  ) => Promise<{ organizationId: string; organizationName: string } | null>;
  readonly setStopped: (
    organizationId: string,
    stopped: boolean,
  ) => Promise<void>;
  readonly rateLimit: (identifier: string) => Promise<Response | null>;
}

const defaults = (): StopDependencies => ({
  about: (token) => createEmployerReadStore().about(token),
  setStopped: (id, stopped) =>
    createEmployerEmailStore().setStopped(id, stopped),
  rateLimit: (identifier) => enforce("api.exchange-link-move", identifier),
});

const form = (token: string, label: string, query = "") =>
  `<form method="post" action="/api/ask/${encodeURIComponent(token)}/stop${query}"><button type="submit">${label}</button></form>`;

/**
 * /api/ask/:token/stop: end the emails about an Organization's jobs, or start
 * them again. An old email's link still works, whenever it was written.
 * Scanners open links, so GET only asks; POST is also what a mail app's own
 * unsubscribe button uses, so it carries no origin.
 */
export function createStopHandler(dependencies?: StopDependencies) {
  return async function stop(
    request: Request,
    token: string,
  ): Promise<Response> {
    const { about, setStopped, rateLimit } = dependencies ?? defaults();
    const limited = await rateLimit(ipIdentifier(request));
    if (limited) {
      return limited;
    }
    const link = await about(token);
    if (!link) {
      return respondWithPage(
        alertPage("This link is not valid", "Nothing was changed.", ""),
        404,
      );
    }
    const name = link.organizationName;
    if (request.method !== "POST") {
      return respondWithPage(
        alertPage(
          `Stop emails about ${name}’s jobs?`,
          `Nobody at ${name} will be emailed about its jobs. We’ll ask about jobs you posted on your page instead.`,
          form(token, "Stop these emails"),
        ),
        200,
      );
    }
    const again = new URL(request.url).searchParams.get("again") === "1";
    await setStopped(link.organizationId, !again);
    return respondWithPage(
      again
        ? alertPage(
            "Emails are back on",
            `We’ll ask about ${name}’s jobs once a month at most.`,
            "",
          )
        : alertPage(
            "Emails stopped",
            `Nobody at ${name} will be emailed about its jobs. Once a month we’ll ask on your page about jobs you posted. A job comes down a week later unless you say it’s still open.`,
            form(token, "Start again", "?again=1"),
          ),
      200,
    );
  };
}
