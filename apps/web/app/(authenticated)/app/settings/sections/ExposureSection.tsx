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

/**
 * Choices an older version of the site let you make, with a way to clear
 * them. Nothing about a builder is public (12/8), so a stored "link" or
 * "public" page choice and organization search change nothing anyone sees;
 * the lines only say so and offer to clear what is still stored. With
 * nothing stored, nothing shows.
 */
export function ExposureSection({
  builder,
  onSaved,
}: {
  builder: Builder;
  onSaved: (builder: Builder) => void;
}) {
  const [busy, setBusy] = useState<"page" | "orgs" | null>(null);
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
          name="Your page"
          says="Only you can see it. An older choice to share it is still saved, and does nothing."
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
                "Cleared.",
              )
            }
          >
            {busy === "page" ? "Clearing…" : "Clear it"}
          </SettingsInlineAction>
        </SettingsLine>
      )}
      {discovery?.enabled ? (
        <SettingsLine
          name="Organization search"
          says="Your older choice is on, but nobody can search for you."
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
