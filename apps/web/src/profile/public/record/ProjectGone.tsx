"use client";

import { usePathname } from "next/navigation";

import { Link } from "@/components/common/Link";
import { DetailPage } from "@/components/patterns/Detail";
import { ButtonLink } from "@/components/ui/Button";
import { PROJECTS_PATH } from "@/lib/pagePaths";
import { useAuthStore } from "@/stores/authStore";

/**
 * A project address that didn't open for the signed-in reader: it was
 * deleted or it's someone else's, so they're pointed back to Your projects,
 * never out to the map. Signed out on this page (they just signed out, or
 * their session ended), they're asked to sign in and come straight back.
 */
export function ProjectGone() {
  const pathname = usePathname() ?? PROJECTS_PATH;
  const signedOut = useAuthStore((state) => state.initialized && !state.user);
  return (
    <DetailPage
      trail={[
        { label: "Your projects", href: PROJECTS_PATH },
        { label: signedOut ? "Sign in" : "Not here" },
      ]}
      side={null}
    >
      <div className="grid justify-items-start gap-3">
        {signedOut ? (
          <>
            <h1 className="text-title font-semibold">
              Sign in to open this project.
            </h1>
            <p className="text-ink-2">
              Projects are private: only the people on one can open it.
            </p>
            <ButtonLink
              render={
                <Link
                  href={`/signin?redirect=${encodeURIComponent(pathname)}`}
                />
              }
            >
              Sign in
            </ButtonLink>
          </>
        ) : (
          <>
            <h1 className="text-title font-semibold">
              This project isn’t here.
            </h1>
            <p className="text-ink-2">
              It was deleted, or it’s on someone else’s account. Ask its owner
              for its share link.
            </p>
            <ButtonLink render={<Link href={PROJECTS_PATH} />}>
              Your projects
            </ButtonLink>
          </>
        )}
      </div>
    </DetailPage>
  );
}
