"use client";

import { useState } from "react";
import { toast } from "sonner";

import { SettingsInlineAction, SettingsRow } from "../components/SettingsAtoms";

import type { Builder } from "@/domain/builderContract";
import { resolveBuilderPrivacy } from "@/domain/builderPrivacy";
import { clientRequest } from "@/lib/http/clientRequest";
import { emitBuilderChanged } from "@/lib/projectEvents";
import fi from "@/profile/Instrument.module.css";

const PAGE_WORDS = {
  private: "Only you",
  link: "People with your link",
  public: "Anyone",
} as const;

/**
 * What of you is already let out, with a way to pull it back. Public pages are
 * closed, so nothing here lets more out: it only turns off what an earlier
 * choice turned on. Nothing shows when there is nothing to turn off.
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
      toast.success(done);
    } catch {
      toast.error("Couldn’t change that. Try again.");
    } finally {
      setBusy(null);
    }
  }

  return (
    <>
      {page === "private" ? null : (
        <SettingsRow>
          <div className="flex flex-wrap items-center justify-between gap-4">
            <div className="min-w-0 flex-1">
              <p className={`text-foreground-secondary ${fi["setName"]}`}>
                Public page
              </p>
              <p
                className={`mt-1 text-foreground ${fi["mono"]} ${fi["setBody"]}`}
              >
                Set to {PAGE_WORDS[page].toLowerCase()}. Closed to everyone for
                now.
              </p>
            </div>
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
              {busy === "page" ? "Changing…" : "Make private"}
            </SettingsInlineAction>
          </div>
        </SettingsRow>
      )}
      {discovery?.enabled ? (
        <SettingsRow>
          <div className="flex flex-wrap items-center justify-between gap-4">
            <div className="min-w-0 flex-1">
              <p className={`text-foreground-secondary ${fi["setName"]}`}>
                Organizations can find you
              </p>
              <p
                className={`mt-1 text-foreground ${fi["mono"]} ${fi["setBody"]}`}
              >
                Turned on. No one can search while pages are closed.
              </p>
            </div>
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
          </div>
        </SettingsRow>
      ) : null}
    </>
  );
}
