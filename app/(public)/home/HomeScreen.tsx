"use client";

import { m } from "framer-motion";
import Link from "next/link";
import { useEffect } from "react";

import { LinkedInButton } from "@/components/auth/LinkedInButton";
import { useAuthStore } from "@/stores/authStore";

const EASE: [number, number, number, number] = [0.25, 0.1, 0.25, 1];

const fadeUp = {
  hidden: { opacity: 0, y: 20 },
  visible: (delay: number) => ({
    opacity: 1,
    y: 0,
    transition: { duration: 0.6, delay, ease: EASE },
  }),
};

export function HomeScreen() {
  const { user, loading: authLoading } = useAuthStore();
  const isAuthenticated = !authLoading && !!user;

  useEffect(() => {
    if (isAuthenticated) {
      window.location.href = "/dashboard";
    }
  }, [isAuthenticated]);

  if (authLoading || isAuthenticated) {
    return <div className="min-h-screen bg-background" />;
  }

  return (
    <div className="flex min-h-[100dvh] items-center justify-center bg-background px-6">
      <div className="w-full max-w-xl space-y-8 text-center">
        <m.h1
          className="font-display text-4xl font-semibold tracking-[-0.04em] text-foreground md:text-5xl lg:text-6xl"
          variants={fadeUp}
          initial="hidden"
          animate="visible"
          custom={0}
        >
          You built something.
          <br />
          <span className="text-muted-foreground">Nobody saw it.</span>
        </m.h1>

        <m.p
          className="mx-auto max-w-md text-base text-foreground-secondary md:text-lg"
          variants={fadeUp}
          initial="hidden"
          animate="visible"
          custom={0.15}
        >
          A proof page that builds itself as you work. Launching soon.
        </m.p>

        <m.div
          className="flex flex-col items-center gap-4"
          variants={fadeUp}
          initial="hidden"
          animate="visible"
          custom={0.3}
        >
          <Link
            href="/b/jacob-rhinehart"
            className="inline-flex items-center gap-2 rounded-full bg-primary px-6 py-3 text-sm font-medium text-foreground hover:brightness-110 transition-all no-underline"
          >
            See what it looks like &rarr;
          </Link>

          <div className="w-full max-w-xs">
            <LinkedInButton label="Sign up for early access" />
          </div>

          <Link
            href="/signup"
            className="text-sm text-muted-foreground transition-colors hover:text-foreground no-underline"
          >
            Or sign up with email &rarr;
          </Link>
        </m.div>
      </div>
    </div>
  );
}
