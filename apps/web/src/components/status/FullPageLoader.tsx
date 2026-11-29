import { RocketLoader } from "./RocketLoader";

import { cn } from "@/lib/utils";

interface FullPageLoaderProps {
  message?: string;
  fullHeight?: boolean;
}
export function FullPageLoader({
  message = "Loading Buffalo Projects",
  fullHeight = true,
}: FullPageLoaderProps) {
  return (
    <div
      data-slot="full-page-loader"
      data-size={fullHeight ? "full" : "section"}
      className={cn(
        "flex",
        fullHeight ? "min-h-dvh" : "min-h-[50dvh]",
        "items-center justify-center bg-background px-6",
      )}
    >
      <RocketLoader message={message} />
    </div>
  );
}
