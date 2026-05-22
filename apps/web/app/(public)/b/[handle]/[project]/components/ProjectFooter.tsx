import Link from "next/link";

interface Props {
  handle: string;
  /** Override target for the "← Full profile" link. Falls back to `/b/${handle}`. */
  builderHref?: string | null;
}

export function ProjectFooter({ handle, builderHref }: Props) {
  const href = builderHref ?? `/b/${handle}`;
  return (
    <div className="flex flex-col gap-3 pt-6 sm:flex-row sm:items-center sm:justify-between">
      <Link
        href={href}
        className="text-xs text-foreground-secondary/60 transition-colors hover:text-foreground"
      >
        ← Full profile
      </Link>
      <p className="text-xs text-foreground-secondary/60">
        Built on{" "}
        <Link
          href="/"
          className="text-foreground-secondary/60 transition-colors hover:text-foreground"
        >
          Buffalo Projects
        </Link>{" "}
        · Create your own project-backed profile
      </p>
    </div>
  );
}
