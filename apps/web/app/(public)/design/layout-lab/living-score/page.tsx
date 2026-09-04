import type { Metadata } from "next";

import { LivingScore, type Movement } from "./LivingScore";

export const metadata: Metadata = {
  title: {
    absolute: "Living Score interface study — Buffalo Projects",
  },
  description:
    "An interactive study of intent, local paths, source-owned opportunity, and deliberate Project continuity as one continuous composition.",
  robots: { index: false, follow: false },
};

const MOVEMENTS = new Set<Movement>([
  "intent",
  "paths",
  "opportunity",
  "return",
]);

export default async function LivingScorePage({
  searchParams,
}: {
  searchParams: Promise<{ view?: string }>;
}) {
  const { view } = await searchParams;
  const initialMovement = MOVEMENTS.has(view as Movement)
    ? (view as Movement)
    : undefined;

  return <LivingScore initialMovement={initialMovement} />;
}
