import Link from "next/link";

interface Props {
  handle: string;
  /** Override target for the "← Full profile" link. Falls back to `/b/${handle}`. */
  builderHref?: string | null;
}

export function ProjectFooter({ handle, builderHref }: Props) {
  const href = builderHref ?? `/b/${handle}`;
  return (
    <div className="mt-6 flex flex-col gap-3 border-t border-line pt-6 sm:flex-row sm:items-center sm:justify-between">
      <Link
        href={href}
        className="focus-ring w-fit rounded-control text-meta text-ink-2 transition-colors hover:text-ink"
      >
        ← Full profile
      </Link>
      <p className="text-meta text-ink-2">
        <Link
          href="/"
          className="focus-ring rounded-control text-ink-2 transition-colors hover:text-ink"
        >
          Buffalo Projects
        </Link>
      </p>
    </div>
  );
}
