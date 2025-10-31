import type { Metadata } from "next";

import { PublicProjectDetailScreen } from "./PublicProjectDetailScreen";

interface ProjectDetailPageProps {
  params: { slug: string };
}

export function generateMetadata({
  params,
}: ProjectDetailPageProps): Metadata {
  return {
    title: `Project ${params.slug} • Buffalo Projects`,
    description:
      "Discover Buffalo’s builders in public. Publish your build log and connect with mentors.",
  };
}

export default function ProjectDetailPage({ params }: ProjectDetailPageProps) {
  return <PublicProjectDetailScreen slug={params.slug} />;
}
