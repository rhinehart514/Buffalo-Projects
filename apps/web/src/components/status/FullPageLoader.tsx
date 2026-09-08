import { RocketLoader } from "./RocketLoader";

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
      className={`flex ${fullHeight ? "min-h-screen" : "min-h-[50vh]"} items-center justify-center bg-background px-6`}
    >
      <RocketLoader message={message} />
    </div>
  );
}
