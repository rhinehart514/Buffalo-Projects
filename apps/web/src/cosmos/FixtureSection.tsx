import type { ReactNode } from "react";

import "@/tokens/profileInstrument.css";

/**
 * The page a fixture sits on. Face, Thumb, Check, Key and the move buttons
 * read their ground and ink from the profile instrument, which Cosmos does
 * not load globally, so every fixture of them stands on this.
 */
export function Screen({ children }: { children: ReactNode }) {
  return (
    <main data-instrument="" className="mx-auto grid max-w-4xl gap-8 py-6">
      {children}
    </main>
  );
}

/** A titled group of states, shared by the primitive and pattern fixtures. */
export function FixtureSection({
  title,
  note,
  children,
}: {
  title: string;
  /** What this group needs or leaves out, when it differs from the product. */
  note?: string;
  children: ReactNode;
}) {
  return (
    <section className="grid gap-4">
      <h2 className="text-sm font-semibold text-foreground-secondary">
        {title}
      </h2>
      {note ? (
        <p className="text-xs text-foreground-secondary">{note}</p>
      ) : null}
      {children}
    </section>
  );
}
