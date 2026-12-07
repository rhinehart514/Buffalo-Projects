"use client";

import { useRouter } from "next/navigation";
import { useEffect, useState, type ReactNode } from "react";

import { authorizedRequest } from "@/lib/http/clientRequest";

/**
 * Around the earlier Projects screen: when the project record is open to this
 * person, their projects live on its board, so they go straight there and the
 * earlier screen never starts (it would send them on to a project of its
 * own). `?classic` keeps the earlier screen while both run.
 */
export function RecordHome({ children }: { children: ReactNode }) {
  const router = useRouter();
  const [decided, setDecided] = useState(false);
  useEffect(() => {
    if (new URLSearchParams(window.location.search).has("classic")) {
      setDecided(true);
      return undefined;
    }
    let live = true;
    authorizedRequest("/api/agent-keys/self", { cache: "no-store" })
      .then(() => {
        if (live) {
          router.replace("/app/portfolio");
        }
      })
      .catch(() => {
        if (live) {
          setDecided(true);
        }
      });
    return () => {
      live = false;
    };
  }, [router]);
  return decided ? children : null;
}
