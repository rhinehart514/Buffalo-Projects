import type { ReactNode } from "react";

import { SectionHead } from "@/components/patterns/PageHead";

/**
 * One section of the jobs data page: its title, a line on what it holds, then
 * the figures. The id stays on the section so `/data/jobs#coverage` and the
 * other anchors people already link to still land on it.
 */
export function DataSection({
  id,
  title,
  note = null,
  children,
}: {
  id: string;
  title: string;
  note?: ReactNode;
  children: ReactNode;
}) {
  return (
    <section id={id} aria-labelledby={`${id}-title`} className="scroll-mt-24">
      <SectionHead id={`${id}-title`} title={title} />
      {note ? (
        <p className="mt-2 text-body leading-body text-ink-2">{note}</p>
      ) : null}
      {children}
    </section>
  );
}

/** A wide table on a card that scrolls inside itself, never the page. */
export function DataTable({
  label,
  children,
}: {
  label: string;
  children: ReactNode;
}) {
  return (
    <>
      <p className="mt-4 text-meta text-ink-2 sm:hidden">
        Scroll the table sideways for every column.
      </p>
      <div
        className="mt-2 max-w-full overflow-x-auto rounded-card border border-transparent bg-card shadow-card focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-live sm:mt-4"
        role="region"
        aria-label={label}
        // Focusable so a keyboard can scroll it sideways; the outline is its
        // ring, since the card's shadow replaces the page's shadow ring.
        tabIndex={0}
      >
        {children}
      </div>
    </>
  );
}

/** Where a table's figures come from, set small under it. */
export function DataSource({ children }: { children: ReactNode }) {
  return <p className="mt-3 text-meta leading-body text-ink-2">{children}</p>;
}
