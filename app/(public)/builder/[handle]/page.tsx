import type { Metadata } from "next";
import { notFound } from "next/navigation";

import { BuilderProfile } from "./BuilderProfile";

import {
  getBuilderByHandle,
  getAllStageProgress,
  getSubmissionsForBuilder,
  getDistribution,
} from "@/services/acceleratorService";

interface Props {
  params: Promise<{ handle: string }>;
}

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const { handle } = await params;
  const builder = await getBuilderByHandle(handle);
  if (!builder) {return { title: "Builder Not Found" };}

  return {
    title: `${builder.name} — Buffalo Projects`,
    description: builder.projectTitle
      ? `${builder.name} is building ${builder.projectTitle} at Buffalo Projects.`
      : `${builder.name} is a builder at Buffalo Projects.`,
    openGraph: {
      title: `${builder.name} — Buffalo Projects`,
      description: builder.projectTitle
        ? `Building ${builder.projectTitle}`
        : "Builder at Buffalo Projects",
    },
  };
}

export default async function BuilderPage({ params }: Props) {
  const { handle } = await params;
  const builder = await getBuilderByHandle(handle);

  if (!builder || !builder.profilePublic) {
    notFound();
  }

  const [stages, submissions, distribution] = await Promise.all([
    getAllStageProgress(builder.uid),
    getSubmissionsForBuilder(builder.uid),
    getDistribution(builder.uid),
  ]);

  return (
    <BuilderProfile
      builder={builder}
      stages={stages}
      submissions={submissions}
      distribution={distribution}
    />
  );
}
