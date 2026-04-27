import type { Metadata } from "next";
import Link from "next/link";

import { InviteScreen } from "./screen";

import { adminDb } from "@/services/firebaseAdmin";
import { getInviteByToken } from "@/services/projectInviteService";
import type { ProjectInvite, Project, Builder } from "@/types/accelerator";

interface PageProps {
  params: Promise<{ token: string }>;
}

async function getInviteData(token: string) {
  // Query project_invites collection via projectInviteService
  const invite = await getInviteByToken(token);

  if (!invite || invite.status !== "pending") {
    return null;
  }

  // Look up ownerId from the invite doc in project_invites
  const inviteDoc = await adminDb
    .collection("project_invites")
    .where("inviteToken", "==", token)
    .limit(1)
    .get();

  if (inviteDoc.empty) {
    return null;
  }

  const inviteData = inviteDoc.docs[0]!.data();
  const ownerId = inviteData["ownerId"] as string;
  const projectId = invite.projectId;

  if (!ownerId || !projectId) {
    return null;
  }

  // Fetch project
  const projectDoc = await adminDb
    .collection("builders")
    .doc(ownerId)
    .collection("projects")
    .doc(projectId)
    .get();

  if (!projectDoc.exists) {
    return null;
  }

  const projectData = projectDoc.data();

  // Fetch inviter
  const builderDoc = await adminDb
    .collection("builders")
    .doc(invite.inviterId)
    .get();
  const builderData = builderDoc.exists ? builderDoc.data() : null;

  const inviteResult: ProjectInvite = {
    id: inviteDoc.docs[0]!.id,
    projectId,
    inviterId: invite.inviterId,
    inviteToken: token,
    role: invite.role,
    status: invite.status,
    createdAt: invite.createdAt,
    inviteeEmail: invite.inviteeEmail,
  };

  const project: Pick<Project, "id" | "title" | "description"> = {
    id: projectId,
    title: (projectData?.["title"] as string) ?? "Untitled Project",
    description: (projectData?.["description"] as string) ?? "",
  };

  const inviter: Pick<Builder, "uid" | "name" | "avatarUrl"> = {
    uid: invite.inviterId,
    name:
      (builderData?.["displayName"] as string) ||
      (builderData?.["name"] as string) ||
      (builderData?.["handle"] as string) ||
      "Someone",
    avatarUrl: builderData?.["avatarUrl"] as string | undefined,
  };

  return { invite: inviteResult, project, inviter };
}

export async function generateMetadata({
  params,
}: PageProps): Promise<Metadata> {
  const { token } = await params;
  const data = await getInviteData(token);

  if (!data) {
    return {
      title: "Invalid Invite | Buffalo Projects",
    };
  }

  return {
    title: `Join ${data.project.title} | Buffalo Projects`,
    description: `${data.inviter.name} invited you to join ${data.project.title} as a ${data.invite.role}`,
  };
}

export default async function InvitePage({ params }: PageProps) {
  const { token } = await params;
  const data = await getInviteData(token);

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
    <div className="relative -mt-14 flex min-h-screen items-center justify-center overflow-hidden px-5 py-16 sm:py-24">
      <div className="relative z-10 w-full max-w-[440px]">
        <div
          className="rounded-[20px] p-8 text-center"
          style={{
            background: "rgba(255,255,255,0.024)",
            border: "1px solid rgba(255,255,255,0.063)",
            backdropFilter: "blur(56px)",
            WebkitBackdropFilter: "blur(56px)",
            boxShadow:
              "0 8px 40px rgba(0,0,0,0.1), inset 0 1px 0 rgba(255,255,255,0.03)",
          }}
        >
          <h1 className="font-sans text-[18px] font-semibold text-[#EAEDF3]">
            This invite has expired.
          </h1>
          <p className="mx-auto mt-2 max-w-sm text-[14px] leading-relaxed text-[#8B8FA5]">
            Invite links expire after 7 days. Ask whoever sent it for a fresh
            link.
          </p>
          <Link
            href="/"
            className="mt-6 inline-flex h-10 items-center justify-center rounded-xl px-4 font-sans text-[13px] font-medium text-[#8B8FA5] transition-colors hover:text-[#EAEDF3]"
            style={{ border: "1px solid rgba(255,255,255,0.04)" }}
          >
            Back to Buffalo Projects
          </Link>
        </div>
      </div>
    </div>
  );
}
