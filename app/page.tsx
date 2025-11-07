"use client";

import { useRouter } from "next/navigation";

import { Button } from "@/components/ui/button";

/**
 * Ultra-Minimal Landing Page
 * Simple entry point with logo, tagline, and CTA
 */
export default function HomePage() {
  const router = useRouter();

  return (
    <div className="flex min-h-[calc(100vh-4rem)] items-center justify-center bg-background px-6">
      <div className="text-center">
        {/* Logo / Branding */}
        <h1 className="mb-4 font-display text-6xl font-bold tracking-tight text-foreground md:text-7xl lg:text-8xl">
          Buffalo Projects
        </h1>

        {/* Tagline */}
        <p className="mb-12 text-lg text-muted-foreground md:text-xl">
          Build your startup in public
        </p>

        {/* CTA */}
        <Button
          size="lg"
          className="h-14 rounded-full px-10 text-base font-semibold shadow-lg shadow-primary/20 transition-all hover:shadow-primary/40"
          onClick={() => router.push("/join")}
        >
          Start Building
        </Button>
      </div>
    </div>
  );
}
