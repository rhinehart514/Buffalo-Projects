"use client";

import { useEffect, useState } from "react";
import { z } from "zod";

import styles from "./Workspace.module.css";

import { Link } from "@/components/common/Link";
import { Plate } from "@/components/ui/Plate";
import { Row, Rows } from "@/components/ui/Rows";
import { exchangeQuestion, exchangeWaiting } from "@/exchanges/between";
import { exchangeSchema, type Exchange } from "@/exchanges/contracts";
import { turn } from "@/exchanges/core";
import {
  opportunitiesResponseSchema,
  type SkillJobMatch,
} from "@/jobs/projectMatchContract";
import { clientRequest } from "@/lib/http/clientRequest";
import { cn } from "@/lib/utils";
import { watchSignedIn } from "@/presence/clientAuth";

const exchangesSchema = z.object({ exchanges: z.array(exchangeSchema) });

interface Between {
  readonly exchanges: readonly Exchange[];
  readonly roles: readonly SkillJobMatch[];
  readonly nowMs: number;
}

const sameName = (a: string, b: string) =>
  a.trim().toLowerCase() === b.trim().toLowerCase();

/** What one person has with one Organization. Pure, so it is tested without a network. */
export function betweenYouAnd(
  organization: { readonly slug: string; readonly name: string },
  all: {
    readonly exchanges: readonly Exchange[];
    readonly roles: readonly SkillJobMatch[];
  },
): Omit<Between, "nowMs"> {
  return {
    exchanges: all.exchanges.filter(
      (exchange) =>
        exchange.with.organizationSlug === organization.slug ||
        (exchange.with.kind === "organization" &&
          sameName(exchange.with.name, organization.name)),
    ),
    roles: all.roles.filter((role) =>
      sameName(role.employer, organization.name),
    ),
  };
}

/**
 * On an Organization's page, for someone signed in: what is between you and
 * them. Your questions, applications and agreements with them as plain lines,
 * and their open roles that ask for something your work shows, each with the
 * posting's words beside your own. A signed-out visitor makes no request and
 * sees the page as it always was.
 */
export function YouAndOrganization({
  slug,
  name,
}: {
  slug: string;
  name: string;
}) {
  // Public pages don't fill the signed-in store; ask Firebase directly.
  const [signedIn, setSignedIn] = useState(false);
  useEffect(() => watchSignedIn((user) => setSignedIn(Boolean(user))), []);
  const [between, setBetween] = useState<Between | null>(null);

  useEffect(() => {
    if (!signedIn) {
      return;
    }
    let live = true;
    void Promise.all([
      clientRequest<unknown>("/api/builder/exchanges", { cache: "no-store" }),
      // Someone with no shown skills has no fits; that is not a failure.
      clientRequest<unknown>("/api/builder/opportunities", {
        cache: "no-store",
      }).catch(() => null),
    ]).then(
      ([rawExchanges, rawRoles]) => {
        const exchanges = exchangesSchema.safeParse(rawExchanges);
        const roles = opportunitiesResponseSchema.safeParse(rawRoles);
        if (live && exchanges.success) {
          setBetween({
            ...betweenYouAnd(
              { slug, name },
              {
                exchanges: exchanges.data.exchanges,
                roles: roles.success ? roles.data.skillMatches : [],
              },
            ),
            nowMs: Date.now(),
          });
        }
      },
      () => undefined,
    );
    return () => {
      live = false;
    };
  }, [signedIn, slug, name]);

  if (!signedIn || between === null) {
    return null;
  }
  const lines = between.exchanges.map((exchange) => {
    const whose = turn(exchange, between.nowMs);
    const waiting = exchangeWaiting(exchange, between.nowMs);
    return {
      id: exchange.id,
      lead: exchange.subject,
      detail:
        whose === "theirs"
          ? waiting.label
          : (exchangeQuestion(exchange, between.nowMs)?.question ??
            "Nothing more is needed."),
    };
  });
  // Nothing between you is not worth a panel: the page says the rest.
  if (lines.length === 0 && between.roles.length === 0) {
    return null;
  }

  return (
    <Plate
      as="section"
      variant="floating"
      aria-label={`You and ${name}`}
      className={cn(styles["side"], styles["youAnd"])}
    >
      <p className={cn(styles["label"], styles["muted"])}>You and {name}</p>
      {lines.length > 0 ? (
        <Rows label={`Between you and ${name}`}>
          {lines.map((line) => (
            <Row key={line.id} lead={line.lead} detail={line.detail} />
          ))}
        </Rows>
      ) : null}
      {between.roles.length > 0 ? (
        <Rows
          label="Roles that ask for what your work shows"
          lead={`${between.roles.length} of their open roles ${between.roles.length === 1 ? "lines" : "line"} up with your work.`}
        >
          {between.roles.slice(0, 5).map((role) => {
            const [first] = role.skills;
            return (
              <Row
                key={role.jobId}
                lead={role.jobTitle}
                detail={
                  first
                    ? `They ask: “${first.postingQuote}” · You showed: “${first.work.line}”`
                    : role.location
                }
                note={
                  role.notShownYet.length > 0
                    ? `Not shown in your work yet: ${role.notShownYet.map((item) => item.label).join(", ")}.`
                    : undefined
                }
                action={<Link href={role.path}>Open the role</Link>}
              />
            );
          })}
        </Rows>
      ) : null}
      <p className={cn(styles["meta"], styles["muted"])}>
        Only you see this.{" "}
        <Link href="/app" className={styles["inlineLink"]}>
          Open your home
        </Link>
      </p>
    </Plate>
  );
}
