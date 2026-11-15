"use client";

import Link from "next/link";
import { useEffect, useState } from "react";

import { watchSignedIn } from "@/presence/clientAuth";
import { teamClient } from "@/teams/client";

type Stewardship = "unclaimed" | "pending" | "stewarded" | "disputed";

/**
 * Who keeps an Organization's page, and the one move that fits the reader.
 * The page is cached for everyone, so whether you are on its team is read
 * here, in your browser: its team gets "Open your team", everyone else a way
 * to say what is wrong.
 */
export function StewardshipPrompt({
  organizationId,
  slug,
  name,
  stewardship,
  classNames,
}: {
  organizationId: string;
  slug: string;
  name: string;
  stewardship: Stewardship;
  classNames: { link: string };
}) {
  // Public pages don't fill the signed-in store; ask Firebase directly.
  const [signedIn, setSignedIn] = useState(false);
  useEffect(() => watchSignedIn((user) => setSignedIn(Boolean(user))), []);
  const [onTeam, setOnTeam] = useState(false);

  useEffect(() => {
    if (!signedIn || stewardship !== "stewarded") {
      setOnTeam(false);
      return undefined;
    }
    let live = true;
    teamClient
      .mine()
      .then((teams) => {
        if (live) {
          setOnTeam(
            teams.some((team) => team.organizationId === organizationId),
          );
        }
      })
      .catch(() => undefined);
    return () => {
      live = false;
    };
  }, [signedIn, stewardship, organizationId]);

  const page = `/organizations/${encodeURIComponent(slug)}`;
  const prompt =
    stewardship === "stewarded"
      ? onTeam
        ? {
            heading: "You’re on its team",
            body: "Post roles and events, or correct what sources say, from your team.",
            href: "/app/team",
            label: "Open your team",
          }
        : {
            heading: "Kept by its team",
            body: `${name} keeps this page and its listings up to date. Something wrong?`,
            href: `${page}/corrections`,
            label: "Report a correction",
          }
      : stewardship !== "unclaimed"
        ? {
            heading: "Being confirmed",
            body: "Someone from here asked to keep this page. It goes live once they’re confirmed.",
            href: `${page}/corrections`,
            label: "Report a correction",
          }
        : {
            heading: `Work at ${name}?`,
            body: "Confirm this page, then post roles and events and correct what listings get wrong.",
            href: `${page}/claim`,
            label: "Confirm this page",
          };

  return (
    <>
      <h2>{prompt.heading}</h2>
      <p>{prompt.body}</p>
      <Link className={classNames.link} href={prompt.href}>
        {prompt.label} <span aria-hidden="true">→</span>
      </Link>
    </>
  );
}
