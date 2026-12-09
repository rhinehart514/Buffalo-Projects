import { cookies } from "next/headers";

import { NotFoundContent } from "../../../NotFoundContent";

import { DetailPage } from "@/components/patterns/Detail";
import { Skeleton } from "@/components/ui/Skeleton";
import { OwnerSwitch } from "@/profile/public/record/OwnerSwitch";

/**
 * /b/[handle] and /b/[handle]/[project] not-found boundary. Nothing about a
 * builder is public, so every visitor gets the same 404, with Next's noindex. When the signed-in reader owns the handle, their own page (or
 * project) opens in its place with everything on it. A reader the browser
 * says is signed in sees their page loading, never the 404, while that is
 * checked. The route's layout already draws the shell, so this draws none.
 */
export default async function BuilderNotFound() {
  const signedIn = (await cookies()).get("buffalo-auth")?.value === "1";
  return (
    <OwnerSwitch pending={signedIn ? <OwnPageLoading /> : undefined}>
      <NotFoundContent />
    </OwnerSwitch>
  );
}

function OwnPageLoading() {
  return (
    <div aria-busy="true" aria-label="Loading your page">
      <DetailPage trail={[{ label: "Your projects" }]} side={null}>
        <div className="grid gap-6">
          <Skeleton variant="avatar" />
          <Skeleton variant="title" />
          <Skeleton variant="block" />
          <Skeleton variant="row" />
          <Skeleton variant="row" />
        </div>
      </DetailPage>
    </div>
  );
}
