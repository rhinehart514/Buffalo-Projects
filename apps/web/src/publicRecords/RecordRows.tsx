import type { ReactNode } from "react";

import styles from "./RecordSearch.module.css";

import { OutboundLink } from "@/components/common/OutboundLink";
import { DetailRow } from "@/components/patterns/Detail";
import { SectionHead } from "@/components/patterns/PageHead";
import { formatBuffaloDate } from "@/time/buffaloDate";

/** What the public-records pages share: a row, their notes and their sources. */

export function recordDay(day: string): string {
  return formatBuffaloDate(day, { month: "short" });
}

/** One record: its name opens it at the source, with what else it says under it. */
export function RecordRow({
  url,
  title,
  meta,
  children,
}: {
  url: string;
  title: ReactNode;
  meta?: ReactNode;
  children?: ReactNode;
}) {
  return (
    <DetailRow
      title={
        <OutboundLink url={url} goPath={null}>
          {title}
        </OutboundLink>
      }
      meta={meta}
    >
      {children ? <p className="text-meta text-ink-2">{children}</p> : null}
    </DetailRow>
  );
}

/** Words on a public-records page, at reading width. */
export function RecordNotes({
  id,
  title,
  children,
}: {
  id?: string;
  title?: string;
  children: ReactNode;
}) {
  return (
    <section className={styles["prose"]} aria-labelledby={title && id}>
      {title ? <SectionHead id={id} title={title} /> : null}
      {children}
    </section>
  );
}

export interface ListedSource {
  readonly name: string;
  readonly publisher: string;
  readonly url: string;
  readonly said: string;
}

/** Each dataset by name, with what is true of this copy of it. */
export function RecordSources({
  sources,
}: {
  sources: readonly ListedSource[];
}) {
  return (
    <ul>
      {sources.map(({ name, publisher, url, said }) => (
        <li key={url}>
          <OutboundLink url={url} goPath={null}>
            {publisher}, {name}
          </OutboundLink>
          . {said}
        </li>
      ))}
    </ul>
  );
}

/** What a dataset's answer says about its own age. */
export function sourceAge({
  ok,
  updatedAt,
}: {
  ok: boolean;
  updatedAt: string | null;
}): string {
  if (!ok) {
    return "It did not answer just now, so its records are missing here.";
  }
  return updatedAt ? `Last updated ${recordDay(updatedAt)}.` : "";
}

export type PageSearchParams = Readonly<
  Record<string, string | string[] | undefined>
>;

/** One typed value from the page's address, or undefined when it is blank. */
export function asked(
  params: PageSearchParams,
  name: string,
  maxLength: number,
): string | undefined {
  const value = [params[name]].flat()[0]?.trim().slice(0, maxLength).trim();
  return value === "" ? undefined : value;
}
