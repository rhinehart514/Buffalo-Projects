"use client";

import { useState } from "react";

import {
  SettingsInlineAction,
  SettingsLine,
} from "../components/SettingsAtoms";

import { say } from "@/components/patterns/Say/say";
import type { Builder } from "@/domain/builderContract";
import { emitBuilderChanged } from "@/lib/projectEvents";
import { clientRequest } from "@/services/http/clientRequest";

/**
 * A choice an older version of the site let you make, with a way to clear
 * it. Nothing about a builder is public (12/8), so organization search
 * changes nothing anyone sees; the line only says so and offers to turn off
 * what is still stored. A stored "link" or "public" page choice does nothing
 * either and is no longer shown (the stored value is left as it is). With
 * nothing stored, nothing shows.
 */
export function ExposureSection({
  builder,
  onSaved,
}: {
  builder: Builder;
  onSaved: (builder: Builder) => void;
}) {
  const [busy, setBusy] = useState<"orgs" | null>(null);
  const discovery = builder.discovery;
  if (discovery?.enabled !== true) {
    return null;
  }

  async function run(
    kind: "orgs",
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
