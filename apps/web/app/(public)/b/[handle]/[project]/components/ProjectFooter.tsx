import Link from "next/link";

interface Props {
  handle: string;
  /** Override target for the "← Full profile" link. Falls back to `/b/${handle}`. */
  builderHref?: string | null;
}

export function ProjectFooter({ handle, builderHref }: Props) {
  const href = builderHref ?? `/b/${handle}`;
  return (
    <div className="mt-6 flex flex-col gap-3 border-t border-border pt-6 sm:flex-row sm:items-center sm:justify-between">
      <Link
        href={href}
        className="text-xs text-foreground-secondary transition-colors hover:text-foreground"
      >
        ← Full profile
      </Link>
      <p className="text-xs text-foreground-secondary">
        <Link
          href="/"
          className="text-foreground-secondary transition-colors hover:text-foreground"
        >
          Buffalo Projects
        </Link>
      </p>
    </div>
  );
}
