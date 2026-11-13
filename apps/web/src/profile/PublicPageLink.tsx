"use client";

import { Link } from "next-view-transitions";
import { useEffect, useState } from "react";

import styles from "./Instrument.module.css";
import { usePublicPagesOpen } from "./ProfileShell";

import { clientRequest } from "@/lib/http/clientRequest";
import { useAuthStore } from "@/stores/authStore";

/** The owner's public address, once their handle is known. */
function useHandle(): string | null {
  const known = useAuthStore((state) => state.builderHandle);
  const [read, setRead] = useState<string | null>(null);
  useEffect(() => {
    if (known) {
      return undefined;
    }
    let live = true;
    clientRequest<{ builder: { handle?: string | null } | null }>(
      "/api/builder",
      { cache: "no-store" },
    )
      .then((data) => live && setRead(data.builder?.handle ?? null))
      .catch(() => undefined);
    return () => {
      live = false;
    };
  }, [known]);
  return known ?? read;
}

/**
 * Where the owner's public page stands: `open` is whether public pages are on
 * at all (PUBLIC_PROFILES_OPEN, read by the server), `href` is their address
 * once it is known. When they are off, nothing is promised and nothing links.
 */
export function usePublicPage(): { open: boolean; href: string | null } {
  const open = usePublicPagesOpen();
  const handle = useHandle();
  return { open, href: open && handle ? `/b/${handle}` : null };
}

/** The line a screen shows about the public page, and the way to it when there is one. */
export function PublicPageLink() {
  const { open, href } = usePublicPage();
  if (!open) {
    return (
      <span className={styles["teamWork"]}>Public pages are off for now</span>
    );
  }
  return href ? (
    <Link href={href} className={styles["quiet"]}>
      Open your page
    </Link>
  ) : null;
}
