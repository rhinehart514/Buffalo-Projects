import type { AnchorHTMLAttributes, ReactNode } from "react";

/**
 * A link to a listing's own page that counts the click through `/go/` and
 * still carries the real destination: `data-outbound-url` keeps it in the
 * markup for analytics and anyone inspecting the link. With no counted route
 * (`goPath` null) the real URL is the href.
 */
export function OutboundLink({
  url,
  goPath,
  children,
  ...anchor
}: Omit<AnchorHTMLAttributes<HTMLAnchorElement>, "href"> & {
  url: string;
  goPath: string | null;
  children: ReactNode;
}) {
  return (
    <a
      target="_blank"
      rel="noreferrer nofollow"
      {...anchor}
      href={goPath ?? url}
      data-outbound-url={url}
    >
      {children}
    </a>
  );
}
