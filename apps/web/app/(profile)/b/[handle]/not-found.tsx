import { DetailPage } from "@/components/patterns/Detail";
import { Skeleton } from "@/components/ui/Skeleton";
import { OwnerSwitch } from "@/profile/public/record/OwnerSwitch";
import { ProjectGone } from "@/profile/public/record/ProjectGone";

/**
 * /b/[handle]/[project] not-found boundary. /b/[handle] itself and a reader
 * with no sign-in cookie never get here: the middleware sends them to Your
 * projects or to sign in. Nothing about a builder is public, so the status
 * is always 404, with Next's noindex. When the reader owns the project, or
 * is on it (its team, or its owners added them), its room opens in its
 * place; while that is checked they see it loading. When
 * it isn't theirs or is gone, ProjectGone says so and points back to Your
 * projects (or to sign in, if the session is gone), never out to the map.
 */
export default function BuilderNotFound() {
  return (
    <OwnerSwitch pending={<OwnPageLoading />}>
      <ProjectGone />
    </OwnerSwitch>
  );
}

function OwnPageLoading() {
  return (
    <div aria-busy="true" aria-label="Loading your project">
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
