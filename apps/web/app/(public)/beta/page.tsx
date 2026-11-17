import type { Metadata } from "next";

import { FILM } from "./film";
import { betaMetadata } from "./metadata";

import { JoinPage } from "@/waitlist/ui/JoinPage";

export const metadata: Metadata = betaMetadata;

export default function BetaPage() {
  return <JoinPage film={FILM} />;
}
