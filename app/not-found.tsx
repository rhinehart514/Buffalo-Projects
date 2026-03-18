import Link from "next/link";

import { AdaptiveNav } from "@/components/unified/AdaptiveNav";

export const dynamic = "force-dynamic";

export default function NotFound() {
  return (
    <div className="min-h-screen bg-[#09090b]">
      <AdaptiveNav />
      <div className="flex min-h-[calc(100vh-64px)] flex-col items-center justify-center gap-6 px-4 text-center">
        <div className="space-y-2">
          <h1 className="text-6xl font-bold text-white">404</h1>
          <h2 className="text-xl font-semibold text-white">
            Page Not Found
          </h2>
          <p className="max-w-md text-sm text-white/50">
            The page you&apos;re looking for doesn&apos;t exist or has been moved.
          </p>
        </div>
        <Link
          href="/"
          className="rounded-lg bg-blue-500 px-6 py-2 text-sm font-medium text-white transition-colors hover:bg-blue-600"
        >
          Go Home
        </Link>
      </div>
    </div>
  );
}
