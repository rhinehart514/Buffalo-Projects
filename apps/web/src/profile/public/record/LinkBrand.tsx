import { Link } from "@/components/common/Link";
import { BuffaloProjectsMark } from "@/components/public/BuffaloProjectsMark";

/** The brand over a page opened from a link: where this came from, linking home. */
export function LinkBrand() {
  return (
    <Link
      href="/"
      data-brand-link
      className="focus-blue mb-8 inline-flex min-h-11 w-fit items-center gap-2 rounded-control text-body font-medium text-ink"
    >
      <BuffaloProjectsMark className="size-7" />
      <span>Buffalo Projects</span>
    </Link>
  );
}
