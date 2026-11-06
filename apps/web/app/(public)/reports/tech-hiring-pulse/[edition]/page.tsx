import { notFound } from "next/navigation";

import {
  TechPulseReport,
  techPulseMetadata,
} from "../../_components/TechPulseReport";

import { TECH_PULSE_EDITIONS } from "@/reports/techPulseEditions";

export const dynamicParams = false;

interface Props {
  params: Promise<{ edition: string }>;
}

function findEdition(edition: string) {
  return TECH_PULSE_EDITIONS.find((entry) => entry.edition === edition);
}

export function generateStaticParams() {
  return TECH_PULSE_EDITIONS.map(({ edition }) => ({ edition }));
}

export async function generateMetadata({ params }: Props) {
  const edition = findEdition((await params).edition);
  return edition ? techPulseMetadata(edition) : {};
}

export default async function TechHiringPulseEdition({ params }: Props) {
  const edition = findEdition((await params).edition);
  if (!edition) {
    notFound();
  }
  return <TechPulseReport edition={edition} editions={TECH_PULSE_EDITIONS} />;
}
