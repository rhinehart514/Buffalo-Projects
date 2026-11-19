import Link from "next/link";
import { cache } from "react";

import { InviteScreen } from "./screen";

import { ButtonLink } from "@/components/ui/Button";
import {
  Card,
  CardContent,
  CardDescription,
  CardFooter,
  CardTitle,
} from "@/components/ui/Card";
import { getInviteByToken, resolvePendingInviteView } from "@/projects/invites";

interface PageProps {
  params: Promise<{ token: string }>;
}

async function getInviteData(token: string) {
  const invite = await getInviteByToken(token);

  if (!invite || invite.status !== "pending") {
    return null;
  }

  const view = await resolvePendingInviteView(invite);
  if (!view) {
    return null;
  }

  // This object crosses the server/client boundary. Keep it to the two fields
  // the screen renders; Firebase UIDs, the invitee email, and stored token
  // metadata stay server-only.
  const inviteView = {
    role: invite.role,
    kind: invite.kind ?? "collaborator",
  };

  return { invite: inviteView, ...view };
}

const getCachedInviteData = cache(getInviteData);

export default async function InvitePage({ params }: PageProps) {
  const { token } = await params;
  const data = await getCachedInviteData(token);

  if (!data) {
    return <ExpiredInviteScreen />;
  }

  return (
    <InviteScreen
      token={token}
      invite={data.invite}
      project={data.project}
      inviter={data.inviter}
    />
  );
}

function ExpiredInviteScreen() {
  return (
    <div className="relative -mt-[var(--bp-public-nav-offset)] flex min-h-screen items-center justify-center overflow-hidden px-5 py-16 sm:py-24">
      <div className="relative z-10 w-full max-w-[440px]">
        <Card padding="xl" className="text-center">
          <CardContent className="items-center gap-2">
            <CardTitle as="h1" className="text-[18px]">
              This invite is unavailable.
            </CardTitle>
            <CardDescription className="mx-auto max-w-sm">
              Invite links expire or can be withdrawn. Ask whoever sent it for a
              fresh link.
            </CardDescription>
          </CardContent>
          <CardFooter className="justify-center">
            <ButtonLink
              render={<Link href="/" />}
              variant="secondary"
              size="lg"
            >
              Back to Buffalo Projects
            </ButtonLink>
          </CardFooter>
        </Card>
      </div>
    </div>
  );
}
