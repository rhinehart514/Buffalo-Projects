"use client";
import { useSearchParams } from "next/navigation";

import { useAppData } from "../hooks/useAppData";

import { NextSteps } from "@/next-steps/NextSteps";

export default function NextStepsPage() {
  const { projects } = useAppData();
  const params = useSearchParams();
  return (
    <NextSteps
      projects={projects}
      initialItemId={params.get("item") ?? undefined}
      initialProjectId={params.get("project") ?? undefined}
    />
  );
}
