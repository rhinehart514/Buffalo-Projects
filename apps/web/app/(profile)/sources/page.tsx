import type { Metadata } from "next";

import { SourcesHome } from "@/profile/sources/SourcesHome";

export const metadata: Metadata = {
  title: "Sources",
  robots: { index: false, follow: false },
};

export const dynamic = "force-dynamic";

/**
 * Sources, signed in: what each of your projects reads and how the reading
 * is going. `?connect=stripe&project=<id>` is the link an agent hands its
 * person to finish connecting a source.
 */
export default async function SourcesPage({
  searchParams,
}: {
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}) {
  const params = await searchParams;
  const one = (value: string | string[] | undefined) =>
    (Array.isArray(value) ? value[0] : value)?.trim().slice(0, 128) ?? "";
  const connector = one(params["connect"]);
  const projectId = one(params["project"]);
  return (
    <SourcesHome
      ask={
        connector && /^[A-Za-z0-9_-]+$/u.test(projectId)
          ? { connector, projectId }
          : null
      }
    />
  );
}
