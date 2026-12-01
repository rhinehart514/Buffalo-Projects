"use client";

import { useState } from "react";

import {
  SettingsInlineAction,
  SettingsLine,
} from "../components/SettingsAtoms";

import { say } from "@/components/patterns/Say/say";
import type { Builder } from "@/domain/builderContract";
import { resolveBuilderPrivacy } from "@/domain/builderPrivacy";
import { clientRequest } from "@/lib/http/clientRequest";
import { emitBuilderChanged } from "@/lib/projectEvents";
import { usePublicPagesOpen } from "@/profile/ProfileShell";

/** Who your own choice lets in. */
const PAGE_CHOICE = {
  private: "only you",
  link: "only people with your link",
  public: "anyone",
} as const;

/**
 * What of you is already let out, with a way to pull it back. Nothing here
 * lets more out: it only turns off what an earlier choice turned on. While
 * public pages are closed it says so. Nothing shows when there is nothing to
 * turn off.
 */
export function ExposureSection({
  builder,
  onSaved,
}: {
  builder: Builder;
  onSaved: (builder: Builder) => void;
}) {
  const [busy, setBusy] = useState<"page" | "orgs" | null>(null);
  const publicOpen = usePublicPagesOpen();
  const page = resolveBuilderPrivacy(builder.privacy);
  const discovery = builder.discovery;
  const orgs = discovery?.enabled === true;
  if (page === "private" && !orgs) {
    return null;
  }

  async function run(
    kind: "page" | "orgs",
    request: () => Promise<Builder | null>,
    done: string,
  ) {
    setBusy(kind);
    try {
      const next = await request();
      if (next) {
        onSaved(next);
      }
      emitBuilderChanged();
      say({ look: "toast", tone: "done", text: done, irreversible: true });
    } catch {
      say({
        look: "toast",
        tone: "failed",
        text: "Couldn’t change that. Try again.",
        irreversible: true,
      });
    } finally {
      setBusy(null);
    }
  }

  return (
    <>
      {page === "private" ? null : (
        <SettingsLine
          name="Your public page"
          says={
            publicOpen
              ? `Open to ${PAGE_CHOICE[page]}.`
              : `Closed for now, like every public page. When they open, yours shows to ${PAGE_CHOICE[page]}.`
          }
        >
          <SettingsInlineAction
            disabled={busy !== null}
            onClick={() =>
              void run(
                "page",
                async () => {
                  await clientRequest(
                    "/api/builder/me/privacy",
                    {
                      method: "POST",
                      body: JSON.stringify({ privacy: "private" }),
                    },
                    "Couldn’t change that. Try again.",
                  );
                  return { ...builder, privacy: "private" };
                },
                "Public page is now private.",
              )
            }
          >
            {busy === "page" ? "Changing…" : "Keep it private"}
          </SettingsInlineAction>
        </SettingsLine>
      )}
      {discovery?.enabled ? (
        <SettingsLine
          name="Organizations can find you"
          says="Your choice: on. Nobody can search for you while public pages are closed."
        >
          <SettingsInlineAction
            disabled={busy !== null}
            onClick={() => {
              void run(
                "orgs",
                async () => {
                  const response = await clientRequest<{
                    builder?: Builder;
                  }>(
                    "/api/builder",
                    {
                      method: "PUT",
                      body: JSON.stringify({
                        discovery: {
                          enabled: false,
                          allowedOrgTypes: discovery.allowedOrgTypes,
                          searchableFields: discovery.searchableFields,
                        },
                      }),
                    },
                    "Couldn’t change that. Try again.",
                  );
                  return response.builder ?? null;
                },
                "Organizations can no longer find you.",
              );
            }}
          >
            {busy === "orgs" ? "Changing…" : "Turn off"}
          </SettingsInlineAction>
        </SettingsLine>
      ) : null}
    </>
  );
}
