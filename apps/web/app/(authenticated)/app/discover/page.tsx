import { DiscoverScreen } from "./DiscoverScreen";

import { listPrograms } from "@/services/programService";

export const revalidate = 60;

export default async function DiscoverPage() {
  const programs = await listPrograms({ limit: 6, upcomingOnly: true }).catch(
    () => [],
  );
  return <DiscoverScreen programs={programs} />;
}
