"use client";

import { parseAsString, useQueryState } from "nuqs";
import { Suspense } from "react";

import styles from "./JobCollectionPage.module.css";

import { Link } from "@/components/common/Link";
import { ButtonLink } from "@/components/ui/Button";
import { LinkPending } from "@/components/ui/LinkPending";

interface Props {
  /** The next page of this list, e.g. `/jobs?page=2`. */
  href: string;
  label: string;
  /** Whether the rows now on screen stay, so the reader keeps their place. */
  inPlace: boolean;
}

/** `sort` is the grid's own choice, so the longer list opens sorted the same. */
function MoreLink({
  href,
  label,
  inPlace,
  sort,
}: Props & { sort: string | null }) {
  const to = sort
    ? `${href}${href.includes("?") ? "&" : "?"}sort=${encodeURIComponent(sort)}`
    : href;
  return (
    <ButtonLink
      variant="secondary"
      className={styles["showMore"]}
      // Never prefetched: a later page is served by another route behind this
      // address, which a prefetch of the address would not find.
      render={<Link href={to} prefetch={false} scroll={!inPlace} />}
    >
      {label}
      <LinkPending />
    </ButtonLink>
  );
}

function SortedMoreLink(props: Props) {
  const [sort] = useQueryState("sort", parseAsString);
  return <MoreLink {...props} sort={sort} />;
}

/** The way to the rest of a long list: an ordinary link, without scripts too. */
export function ShowMore(props: Props) {
  return (
    <Suspense fallback={<MoreLink {...props} sort={null} />}>
      <SortedMoreLink {...props} />
    </Suspense>
  );
}
