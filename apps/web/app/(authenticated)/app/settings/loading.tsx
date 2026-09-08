import { FullPageLoader } from "@/components/status/FullPageLoader";

export default function Loading() {
  return (
    <FullPageLoader message="Loading account settings" fullHeight={false} />
  );
}
