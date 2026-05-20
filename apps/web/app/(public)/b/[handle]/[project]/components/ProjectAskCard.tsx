interface Props {
  currentAsk: string;
  contactLink: { href: string; label: string } | null;
}

export function ProjectAskCard({ currentAsk, contactLink }: Props) {
  return (
    <div className="rounded-3xl border border-glass-border bg-surface-elevated p-6 shadow-inner">
      <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <p className="text-[11px] font-semibold uppercase tracking-[0.16em] text-pen-text-tertiary">
            Current ask
          </p>
          <p className="mt-2 text-sm leading-6 text-foreground">{currentAsk}</p>
        </div>
        {contactLink ? (
          <a
            href={contactLink.href}
            target="_blank"
            rel="noopener noreferrer"
            className="inline-flex h-10 w-fit shrink-0 items-center rounded-full bg-foreground px-5 text-[13px] font-semibold text-background transition-colors hover:bg-foreground/90"
          >
            Respond
          </a>
        ) : null}
      </div>
    </div>
  );
}
