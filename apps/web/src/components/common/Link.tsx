"use client";

/**
 * Link — `next/link`, prefetching on intent instead of on sight.
 *
 * Next prefetches every `<Link>` that scrolls into view. Each prefetch is an
 * `?_rsc=` request the CDN cannot cache, so one page view of a jobs list, the
 * nav and the footer cost the server dozens of renders: on 2026-12-04 those
 * prefetches were three of every four server requests and 85% of server time.
 * This Link prefetches when a person points at, touches or focuses it, which
 * is still well before the click lands. Pass `prefetch` to choose yourself.
 */

import NextLink from "next/link";
import {
  useState,
  type ComponentProps,
  type FocusEvent,
  type MouseEvent,
  type TouchEvent,
} from "react";

import { holdNavigation, LinkPending } from "./navigationPending";

export type LinkProps = ComponentProps<typeof NextLink>;

export function Link({
  prefetch,
  onNavigate,
  onMouseEnter,
  onTouchStart,
  onFocus,
  children,
  ...rest
}: LinkProps) {
  const [intent, setIntent] = useState(false);
  return (
    <NextLink
      {...rest}
      // null is Next's default prefetch; false holds it until intent.
      prefetch={prefetch !== undefined ? prefetch : intent ? null : false}
      onNavigate={(event) => {
        holdNavigation(rest.href);
        onNavigate?.(event);
      }}
      onMouseEnter={(event: MouseEvent<HTMLAnchorElement>) => {
        setIntent(true);
        onMouseEnter?.(event);
      }}
      onTouchStart={(event: TouchEvent<HTMLAnchorElement>) => {
        setIntent(true);
        onTouchStart?.(event);
      }}
      onFocus={(event: FocusEvent<HTMLAnchorElement>) => {
        setIntent(true);
        onFocus?.(event);
      }}
    >
      {children}
      {/* Reports while its page is on the way: the shell's brand shows it. */}
      <LinkPending />
    </NextLink>
  );
}
