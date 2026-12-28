"use client";

import { useEffect, useState } from "react";

import { Applications } from "./Applications";
import { DeviceSavesOffer } from "./DeviceSavesOffer";
import { accountLine, deviceLine, type SavedLine, sortLines } from "./lines";
import { NewMatches } from "./NewMatches";
import styles from "./Saved.module.css";
import { useDeviceLookup } from "./useDeviceLookup";
import { useSaved } from "./useSaved";

import { Link } from "@/components/common/Link";
import { Empty } from "@/components/patterns/Empty";
import { PageBar } from "@/components/patterns/Instrument";
import { PageSheet, SectionHead } from "@/components/patterns/PageHead";
import { Button, ButtonLink } from "@/components/ui/Button";
import { Skeleton } from "@/components/ui/Skeleton";
import { X } from "@/icons";
import { useAuthStore } from "@/stores/authStore";
import { useOwnerRead } from "@/stores/ownerReads";
import { todayIso } from "@/time/buffaloDate";
import { DAY_MS } from "@/time/duration";
import { weekApi, type WeekApi, weekKey } from "@/week/weekApi";

/*
 * Saved: everything a person kept from Buffalo's own pages, in one
 * list, with what changed at its source. Signed in it also holds what is new
 * for their saved searches and the jobs they applied to. Signed out it lists
 * what this device kept.
 */

/** A first look counts the last seven days as new. */
const FIRST_LOOK_DAYS = 7;
const SIGN_IN = `/signin?redirect=${encodeURIComponent("/saved")}`;

const PLACES = [
  ["Jobs", "/jobs"],
  ["Events", "/events"],
  ["Funding", "/funding"],
  ["Places to sell", "/places-to-sell"],
] as const;

export function SavedScreen({
  api = weekApi,
  now: at,
}: {
  api?: WeekApi;
  /** Fixed in tests; when the page opened otherwise. */
  now?: number;
}) {
  const [now] = useState(() => at ?? Date.now());
  const uid = useAuthStore((state) => state.user?.uid ?? null);
  const initialized = useAuthStore((state) => state.initialized);
  const initialize = useAuthStore((state) => state.initialize);
  useEffect(() => {
    if (!initialized) {
      void initialize();
    }
  }, [initialized, initialize]);

  const signedIn = initialized && uid !== null;
  const saves = useSaved();
  const { saved, items, device, press } = saves;
  const lookup = useDeviceLookup(device, initialized && !uid);
  const week = useOwnerRead(signedIn ? uid : null, weekKey(api), () =>
    api.read(),
  );
  const view = signedIn ? (week.value ?? null) : null;

  // One look a visit: it answers the sitting before, so a reload keeps marks.
  const [looked, setLooked] = useState<string | null>(null);
  useEffect(() => {
    if (!signedIn) {
      return undefined;
    }
    let live = true;
    api
      .look()
      .then((since) => live && setLooked(since))
      .catch(() => undefined);
    return () => {
      live = false;
    };
  }, [api, signedIn]);
  const since = looked ?? view?.since ?? null;

  const today = todayIso(new Date(now));
  const lines = uid
    ? items
        .filter((item) => saved.has(item.id))
        .map((item) => accountLine(item, today))
    : [...device].flatMap(([id, name]) => {
        const found = lookup.found.get(id);
        const line =
          found === undefined ? null : deviceLine(id, name, found, today);
        return line ? [line] : [];
      });
  const { changed, kept } = sortLines(lines);

  const loading =
    !initialized ||
    (uid ? saves.loading || (!view && !week.error) : lookup.loading);
  const error = uid
    ? saves.error || (view ? "" : (week.error ?? ""))
    : lookup.failed
      ? "What you saved didn’t load."
      : "";
  const again = () => {
    if (uid) {
      void saves.again();
      void week.again();
    } else {
      lookup.again();
    }
  };
  const searches = view?.searches ?? [];
  const applications = view?.applications ?? [];
  const nothing =
    !loading &&
    !error &&
    !lines.length &&
    !searches.length &&
    !applications.length;
  const list = (rows: readonly SavedLine[]) => (
    <ul className={styles["rows"]}>
      {rows.map((row) => (
        <SavedRow
          key={row.id}
          row={row}
          onRemove={() => void press(row.id, row.title)}
        />
      ))}
    </ul>
  );

  return (
    <div className={styles["page"]}>
      <PageBar title="Saved" purpose="Only you see this" />
      <PageSheet>
        <DeviceSavesOffer saves={saves} />
        {error ? (
          <Empty
            variant="error"
            title="Some of Saved didn’t load"
            description={error}
            action={
              <Button size="sm" variant="outline" onClick={again}>
                Try again
              </Button>
            }
          />
        ) : null}
        {changed.length ? (
          <section
            className={styles["section"]}
            aria-labelledby="saved-changed"
          >
            <SectionHead
              id="saved-changed"
              title="Changed since you saved it"
              count={changed.length}
            />
            {list(changed)}
          </section>
        ) : null}
        {searches.length ? (
          <NewMatches
            api={api}
            searches={searches}
            sinceAt={since ? Date.parse(since) : now - FIRST_LOOK_DAYS * DAY_MS}
            saved={saved}
            onSave={(id, title) => void press(id, title)}
            now={now}
          />
        ) : null}
        {kept.length ? (
          <section className={styles["section"]} aria-labelledby="saved-kept">
            <SectionHead id="saved-kept" title="Saved" count={kept.length} />
            {list(kept)}
          </section>
        ) : null}
        {applications.length ? (
          <Applications api={api} listed={applications} now={now} />
        ) : null}
        {loading ? (
          <div className={styles["section"]} role="status" aria-label="Loading">
            <Skeleton variant="block" />
          </div>
        ) : null}
        {nothing ? (
          <Empty
            title={
              uid && device.size
                ? "Nothing in your account yet"
                : "Nothing saved yet"
            }
            description="Press Save on a job, an event, funding or a place to sell to keep it here."
            action={
              <div className={styles["choices"]}>
                {PLACES.map(([word, href]) => (
                  <ButtonLink
                    key={href}
                    size="sm"
                    variant="secondary"
                    href={href}
                    render={<Link href={href} />}
                  >
                    {word}
                  </ButtonLink>
                ))}
              </div>
            }
          />
        ) : null}
        {initialized && !uid ? (
          <p className={styles["kept"]}>
            Saved on this device only. <Link href={SIGN_IN}>Sign in</Link> to
            have it on your others.
          </p>
        ) : null}
      </PageSheet>
    </div>
  );
}

/** One saved thing: what it is, its day, what changed, and taking it off. */
function SavedRow({ row, onRemove }: { row: SavedLine; onRemove: () => void }) {
  return (
    <li className={styles["saved"]}>
      <div className={styles["text"]}>
        {row.path ? (
          <Link href={row.path} className={styles["title"]}>
            {row.title}
          </Link>
        ) : (
          <span className={styles["title"]}>{row.title}</span>
        )}
        {row.facts ? <span className={styles["meta"]}>{row.facts}</span> : null}
        {row.news ? (
          <span
            className={styles["news"]}
            data-gone={row.path ? undefined : ""}
          >
            {row.news}
          </span>
        ) : null}
      </div>
      <span className={styles["day"]}>{row.day}</span>
      <Button
        size="icon"
        variant="ghost"
        aria-label={`Remove ${row.title} from Saved`}
        onClick={onRemove}
      >
        <X aria-hidden="true" />
      </Button>
    </li>
  );
}
