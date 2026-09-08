import { RocketLoader } from "@/components/status/RocketLoader";

export default function WorkspaceLoading() {
  return (
    <div
      className="flex min-h-64 items-center justify-center p-6"
      aria-busy="true"
    >
      <RocketLoader message="Opening page" />
    </div>
  );
}
