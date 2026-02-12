"use client";

import { m } from "framer-motion";
import Link from "next/link";
import React from "react";

const fade = {
  hidden: { opacity: 0, y: 12 },
  visible: {
    opacity: 1,
    y: 0,
    transition: { duration: 0.6, ease: "easeOut" as const },
  },
};

function S({
  children,
  className = "",
}: {
  children: React.ReactNode;
  className?: string;
}) {
  return (
    <m.section
      initial="hidden"
      whileInView="visible"
      viewport={{ once: true, amount: 0.2 }}
      variants={fade}
      className={`px-6 py-24 md:py-32 ${className}`}
    >
      <div className="mx-auto max-w-2xl">{children}</div>
    </m.section>
  );
}

const weeks = [
  "validate your idea",
  "design the solution",
  "build v1",
  "get it in people's hands",
  "iterate",
  "business model",
  "polish",
  "growth plan",
  "pitch prep",
  "demo day",
];

export function HomeScreen() {
  return (
    <main className="bg-black text-white">
      {/* hero */}
      <section className="flex min-h-[90vh] flex-col justify-end px-6 pb-24 md:pb-32">
        <div className="mx-auto w-full max-w-2xl">
          <m.h1
            initial={{ opacity: 0, y: 20 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.8, ease: "easeOut" }}
            className="text-4xl font-bold tracking-tight md:text-6xl"
          >
            this is not a class.
          </m.h1>
          <m.p
            initial={{ opacity: 0, y: 16 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.6, delay: 0.3 }}
            className="mt-8 max-w-lg text-lg leading-relaxed text-white/50 md:text-xl"
          >
            or a bootcamp. or a lecture series. we won&rsquo;t teach you
            entrepreneurship theory. that stuff is everywhere and it
            doesn&rsquo;t work.
          </m.p>
        </div>
      </section>

      {/* build it */}
      <S>
        <h2 className="text-3xl font-bold tracking-tight md:text-5xl">
          you show up with an idea. you build it. you ship it. in 10 weeks.
        </h2>
        <p className="mt-8 text-lg leading-relaxed text-white/50 md:text-xl">
          alongside a pod of 4-6 other builders who hold you accountable. every
          week you make progress or you explain why you didn&rsquo;t.
        </p>
      </S>

      {/* day job */}
      <S>
        <h2 className="text-3xl font-bold tracking-tight md:text-5xl">
          got a day job? a full course load? np.
        </h2>
        <p className="mt-8 text-lg leading-relaxed text-white/50 md:text-xl">
          most of the people who do this have other stuff going on. that&rsquo;s
          fine. we meet once a week. the rest is on your time.
        </p>
      </S>

      {/* 10 weeks */}
      <S>
        <h2 className="text-3xl font-bold tracking-tight md:text-5xl">
          10 weeks.
        </h2>
        <div className="mt-10 space-y-3">
          {weeks.map((w, i) => (
            <p key={i} className="text-lg text-white/50 md:text-xl">
              <span className="text-white/80">week {i + 1}:</span> {w}
            </p>
          ))}
        </div>
      </S>

      {/* demo day */}
      <S>
        <h2 className="text-3xl font-bold tracking-tight md:text-5xl">
          at the end, you present.
        </h2>
        <p className="mt-8 text-lg leading-relaxed text-white/50 md:text-xl">
          demo day. investors, founders, press. real people in a real room. not
          a zoom call. not a class presentation. this is buffalo&rsquo;s version
          of yc demo day.
        </p>
      </S>

      {/* three types */}
      <S>
        <h2 className="text-3xl font-bold tracking-tight md:text-5xl">
          three types of people do this.
        </h2>
        <div className="mt-10 space-y-4">
          <p className="text-lg text-white/50 md:text-xl">
            you want to start something but haven&rsquo;t yet.
          </p>
          <p className="text-lg text-white/50 md:text-xl">
            you&rsquo;re already building a startup and need a stage.
          </p>
          <p className="text-lg text-white/50 md:text-xl">
            you want to build something where you already work.
          </p>
        </div>
      </S>

      {/* ai */}
      <S>
        <h2 className="text-3xl font-bold tracking-tight md:text-5xl">
          ai is how you build here.
        </h2>
        <p className="mt-8 text-lg leading-relaxed text-white/50 md:text-xl">
          not a workshop. not a module. every week you use ai to do what
          would&rsquo;ve taken 10x longer. by demo day you&rsquo;ve shipped
          something that would&rsquo;ve needed a team of 10 two years ago.
        </p>
      </S>

      {/* cta */}
      <section className="px-6 py-32 text-center md:py-48">
        <m.div
          initial="hidden"
          whileInView="visible"
          viewport={{ once: true, amount: 0.3 }}
          variants={fade}
          className="mx-auto max-w-2xl"
        >
          <h2 className="text-4xl font-bold tracking-tight md:text-6xl">
            spring 2026. buffalo, ny.
          </h2>
          <p className="mt-6 text-xl text-white/50">apply by march 15.</p>
          <div className="mt-12">
            <Link
              href="/apply"
              className="inline-block border border-white/30 px-10 py-4 text-lg text-white transition-colors hover:border-white hover:bg-white hover:text-black"
            >
              apply
            </Link>
          </div>
          <p className="mt-16 text-2xl">🦬</p>
        </m.div>
      </section>
    </main>
  );
}
