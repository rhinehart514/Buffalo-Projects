import Link from "next/link";

interface Props {
  handle: string;
}

export function ProjectFooter({ handle }: Props) {
  return (
    <div className="flex flex-col gap-3 pt-6 sm:flex-row sm:items-center sm:justify-between">
      <Link
        href={`/b/${handle}`}
        className="text-xs text-foreground-secondary/60 hover:text-primary transition-colors"
      >
        ← Full profile
      </Link>
      <p className="text-xs text-foreground-secondary/60">
        Built on{" "}
        <Link
          href="/"
          className="text-foreground-secondary/60 hover:text-primary transition-colors"
        >
          Buffalo Projects
        </Link>{" "}
        · Create your own project-backed profile
      </p>
    </div>
  );
}
