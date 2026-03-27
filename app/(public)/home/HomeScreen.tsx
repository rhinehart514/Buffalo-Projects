"use client";

import { m } from "framer-motion";
import Link from "next/link";
import { useEffect } from "react";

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

const PATHS = [
  {
    label: "I build things",
    desc: "Show what you\u2019ve made, track your progress, get a page that proves it.",
    href: "/signup",
  },
  {
    label: "I support builders",
    desc: "Share opportunities, find talented people, connect through real work.",
    href: "/for-organizations",
  },
  {
    label: "I do both",
    desc: "Build your own projects and bring opportunities to the community.",
    href: "/signup",
  },
];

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
      <div className="w-full max-w-2xl space-y-10 text-center">
        {/* Identity */}
        <m.h1
          className="font-display text-4xl font-semibold tracking-[-0.04em] text-foreground md:text-5xl lg:text-6xl"
          variants={fadeUp}
          initial="hidden"
          animate="visible"
          custom={0}
        >
          Buffalo is a builder culture.
        </m.h1>

        <m.p
          className="mx-auto max-w-md text-base text-muted-foreground md:text-lg"
          variants={fadeUp}
          initial="hidden"
          animate="visible"
          custom={0.12}
        >
          This is how the work gets seen.
        </m.p>

        {/* Three paths */}
        <m.div
          className="grid grid-cols-1 gap-3 sm:grid-cols-3"
          variants={fadeUp}
          initial="hidden"
          animate="visible"
          custom={0.28}
        >
          {PATHS.map((path) => (
            <Link
              key={path.label}
              href={path.href}
              className="group rounded-xl border border-border bg-card px-5 py-6 text-left transition-all hover:border-primary/40 hover:bg-card/80 no-underline"
            >
              <p className="text-base font-semibold text-foreground group-hover:text-primary transition-colors">
                {path.label}
              </p>
              <p className="mt-2 text-sm leading-relaxed text-muted-foreground">
                {path.desc}
              </p>
            </Link>
          ))}
        </m.div>

        {/* Proof */}
        <m.div
          className="flex flex-col items-center gap-3"
          variants={fadeUp}
          initial="hidden"
          animate="visible"
          custom={0.42}
        >
          <Link
            href="/b/jacob-rhinehart"
            className="text-sm text-muted-foreground transition-colors hover:text-foreground no-underline"
          >
            See what a project page looks like &rarr;
          </Link>
          <Link
            href="/builders"
            className="text-sm text-muted-foreground/60 transition-colors hover:text-foreground no-underline"
          >
            Browse the community &rarr;
          </Link>
        </m.div>

        {/* Footer note */}
        <m.p
          className="text-xs text-muted-foreground/50"
          variants={fadeUp}
          initial="hidden"
          animate="visible"
          custom={0.52}
        >
          Free. Open source. No catch.
        </m.p>
      </div>
    </div>
  );
}
