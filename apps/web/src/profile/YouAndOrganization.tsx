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
import { cn } from "@/lib/utils";
import { watchSignedIn } from "@/services/http/clientAuth";
import { clientRequest } from "@/services/http/clientRequest";

const exchangesSchema = z.object({ exchanges: z.array(exchangeSchema) });

interface Between {
  readonly exchanges: readonly Exchange[];
  readonly nowMs: number;
}

const sameName = (a: string, b: string) =>
  a.trim().toLowerCase() === b.trim().toLowerCase();

/** What one person has with one Organization. Pure, so it is tested without a network. */
export function betweenYouAnd(
  organization: { readonly slug: string; readonly name: string },
  all: { readonly exchanges: readonly Exchange[] },
): Omit<Between, "nowMs"> {
  return {
    exchanges: all.exchanges.filter(
      (exchange) =>
        exchange.with.organizationSlug === organization.slug ||
        (exchange.with.kind === "organization" &&
          sameName(exchange.with.name, organization.name)),
    ),
  };
}

/**
 * On an Organization's page, for someone signed in: what is between you and
 * them: your questions, applications and agreements with them as plain lines.
 * A signed-out visitor makes no request and sees the page as it always was.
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
    void clientRequest<unknown>("/api/builder/exchanges", {
      cache: "no-store",
    }).then(
      (rawExchanges) => {
        const exchanges = exchangesSchema.safeParse(rawExchanges);
        if (live && exchanges.success) {
          setBetween({
            ...betweenYouAnd(
              { slug, name },
              { exchanges: exchanges.data.exchanges },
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
  if (lines.length === 0) {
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
      <Rows label={`Between you and ${name}`}>
        {lines.map((line) => (
          <Row key={line.id} lead={line.lead} detail={line.detail} />
        ))}
      </Rows>
      <p className={cn(styles["meta"], styles["muted"])}>
        Only you see this.{" "}
        <Link href="/app" className={styles["inlineLink"]}>
          Open your home
        </Link>
      </p>
    </Plate>
  );
}
