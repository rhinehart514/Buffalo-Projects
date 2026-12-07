"use client";

import { useState } from "react";

import { PageState } from "../components/PageState";
import {
  SettingsInlineAction,
  SettingsLine,
} from "../components/SettingsAtoms";

import { Link } from "@/components/common/Link";
import { say } from "@/components/patterns/Say/say";
import type { Builder } from "@/domain/builderContract";
import { resolveBuilderPrivacy } from "@/domain/builderPrivacy";
import { clientRequest } from "@/lib/http/clientRequest";
import { emitBuilderChanged } from "@/lib/projectEvents";
import { usePublicPagesOpen } from "@/profile/ProfileShell";

/** Who your own choice lets in, once public pages are open. */
const PAGE_CHOICE = {
  link: "people with your link",
  public: "anyone",
} as const;

/**
 * What of you is let out, with a way to pull it back. Nothing here lets more
 * out: it only turns off what an earlier choice turned on. Whether public
 * pages are open at all is the server's reading (PUBLIC_PROFILES_OPEN), so
 * the line says the truth either way and links to your page only while it
 * can open. While they are closed and nothing is let out, nothing shows.
 */
export function ExposureSection({
  builder,
  onSaved,
}: {
  builder: Builder;
  onSaved: (builder: Builder) => void;
}) {
  const [busy, setBusy] = useState<"page" | "orgs" | null>(null);
  const open = usePublicPagesOpen();
  const page = resolveBuilderPrivacy(builder.privacy);
  const discovery = builder.discovery;
  const orgs = discovery?.enabled === true;
  if (page === "private" && !orgs && !open) {
    return null;
  }
  const address = `/b/${builder.handle}`;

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
      {page === "private" ? (
        open ? (
          <SettingsLine
            name="Your public page"
            says={
              <span className="flex flex-wrap items-baseline gap-x-2">
                <PageState privacy={page} open={open} />
                <span>Only you can see it.</span>
              </span>
            }
          />
        ) : null
      ) : (
        <SettingsLine
          name="Your public page"
          says={
            <span className="flex flex-wrap items-baseline gap-x-2">
              <PageState privacy={page} open={open} />
              {open ? (
                <Link href={address}>{address}</Link>
              ) : (
                <span>
                  Shows to {PAGE_CHOICE[page]} once public pages open.
                </span>
              )}
            </span>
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
          says={
            open
              ? "On. Organizations of the kinds you chose can find you."
              : "Your choice: on. Nobody can search for you while public pages are closed."
          }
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
