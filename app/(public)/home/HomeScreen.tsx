"use client";

import { m } from "framer-motion";
import Link from "next/link";
import React from "react";

const fade = {
  hidden: { opacity: 0, y: 20 },
  visible: (i: number = 0) => ({
    opacity: 1,
    y: 0,
    transition: { duration: 0.6, delay: i * 0.1, ease: "easeOut" as const },
  }),
};

function Section({
  children,
  className = "",
  id,
}: {
  children: React.ReactNode;
  className?: string;
  id?: string;
}) {
  return (
    <m.section
      id={id}
      initial="hidden"
      whileInView="visible"
      viewport={{ once: true, amount: 0.2 }}
      variants={fade}
      className={className}
    >
      {children}
    </m.section>
  );
}

// ─── Hero ────────────────────────────────────────────────────────────
function Hero() {
  return (
    <section className="relative flex min-h-screen flex-col justify-end bg-black px-6 pb-20 md:pb-32">
      <div className="mx-auto w-full max-w-7xl">
        <m.h1
          initial={{ opacity: 0, y: 30 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.8, ease: "easeOut" }}
          className="max-w-5xl text-5xl font-bold leading-[0.95] tracking-tight text-white md:text-7xl lg:text-9xl"
        >
          The people who
          <br />
          stand out are the
          <br />
          ones who build.
        </m.h1>

        <div className="mt-16 flex flex-col items-start justify-between gap-12 md:mt-24 md:flex-row md:items-end">
          <m.div
            initial={{ opacity: 0, y: 20 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.6, delay: 0.5 }}
          >
            <Link
              href="/apply"
              className="inline-block border border-white bg-white px-10 py-5 text-base font-medium text-black transition-all hover:bg-transparent hover:text-white"
            >
              Apply for Spring 2026
            </Link>
          </m.div>

          <m.p
            initial={{ opacity: 0, y: 20 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.6, delay: 0.3 }}
            className="max-w-xs text-base leading-relaxed text-white/40 md:text-right md:text-lg"
          >
            A free 10-week accelerator
            <br />
            in Buffalo, NY.
          </m.p>
        </div>
      </div>
    </section>
  );
}

// ─── The Problem ─────────────────────────────────────────────────────
function Problem() {
  return (
    <Section className="bg-white px-6 py-32 md:py-48" id="problem">
      <div className="mx-auto max-w-6xl">
        <div className="grid gap-12 md:grid-cols-3 md:gap-8">
          <div className="md:col-span-2">
            <m.p
              variants={fade}
              className="text-3xl font-bold leading-snug tracking-tight text-black md:text-5xl lg:text-6xl lg:leading-[1.1]"
            >
              Entry-level jobs are disappearing. AI is replacing the work you
              were supposed to learn on.
            </m.p>
            <m.p
              variants={fade}
              custom={1}
              className="mt-8 text-2xl font-bold leading-snug tracking-tight text-black md:text-4xl"
            >
              Your degree alone won&rsquo;t get you hired.
            </m.p>
          </div>
          <div className="flex flex-col justify-end md:col-span-1">
            <m.p
              variants={fade}
              custom={2}
              className="text-base leading-relaxed text-black/40 md:text-lg"
            >
              Proof you can build is the new credential.
            </m.p>
          </div>
        </div>
      </div>
    </Section>
  );
}

// ─── What Buffalo Is ─────────────────────────────────────────────────
function WhatBuffaloIs() {
  return (
    <Section className="bg-black px-6 py-32 md:py-48" id="what">
      <div className="mx-auto max-w-6xl">
        <div className="grid md:grid-cols-3">
          <div className="md:col-start-2 md:col-span-2">
            <m.h2
              variants={fade}
              className="text-3xl font-bold leading-tight tracking-tight text-white md:text-5xl lg:text-6xl"
            >
              10 weeks. A pod of builders.
              <br />
              Ship something real.
            </m.h2>
            <m.p
              variants={fade}
              custom={1}
              className="mt-12 max-w-xl text-base leading-relaxed text-white/40 md:text-lg"
            >
              Free. Open to anyone. Two tracks: start something new, or build
              where you already are. Every week you ship. Every week you get
              feedback from people who&rsquo;ve done it.
            </m.p>
            <m.p
              variants={fade}
              custom={2}
              className="mt-6 max-w-xl text-base leading-relaxed text-white/40 md:text-lg"
            >
              AI is woven into the process — not taught as a sidebar. You use it
              to do what would have taken 10&times; longer without it.
            </m.p>
          </div>
        </div>
      </div>
    </Section>
  );
}

// ─── How It Works ────────────────────────────────────────────────────
const steps = [
  {
    num: "01",
    title: "Validate",
    desc: "Talk to real people. Kill your assumptions.",
  },
  { num: "02", title: "Build", desc: "Ship a working prototype. Get users." },
  { num: "03", title: "Ship", desc: "Production quality. Real traction." },
  {
    num: "04",
    title: "Demo Day",
    desc: "Present to investors, founders, and press.",
  },
];

function HowItWorks() {
  return (
    <Section className="bg-white px-6 py-32 md:py-48" id="how">
      <div className="mx-auto max-w-7xl">
        <m.h2
          variants={fade}
          className="text-3xl font-bold tracking-tight text-black md:text-5xl"
        >
          How it works.
        </m.h2>
        <div className="mt-20 grid grid-cols-2 gap-x-6 gap-y-16 md:mt-28 md:grid-cols-4 md:gap-x-8">
          {steps.map((step, i) => (
            <m.div key={step.num} variants={fade} custom={i}>
              <span className="block text-7xl font-bold leading-none text-black/[0.07] md:text-8xl lg:text-9xl">
                {step.num}
              </span>
              <h3 className="mt-4 text-xl font-bold text-black md:text-2xl">
                {step.title}
              </h3>
              <p className="mt-2 text-sm leading-relaxed text-black/40 md:text-base">
                {step.desc}
              </p>
            </m.div>
          ))}
        </div>
      </div>
    </Section>
  );
}

// ─── Demo Day ────────────────────────────────────────────────────────
function DemoDay() {
  return (
    <Section className="bg-black px-6 py-32 md:py-48" id="demo">
      <div className="mx-auto max-w-7xl">
        <m.h2
          variants={fade}
          className="text-4xl font-bold leading-[0.95] tracking-tight text-white md:text-6xl lg:text-8xl"
        >
          Projects get a stage.
        </m.h2>
        <m.p
          variants={fade}
          custom={1}
          className="mt-12 max-w-lg text-base leading-relaxed text-white/40 md:mt-20 md:text-lg"
        >
          Investors, founders, and press in the room. Real outcomes, not
          certificates. The audience sees what one person can build in 10 weeks
          with AI. The lesson is visceral.
        </m.p>
      </div>
    </Section>
  );
}

// ─── Final CTA ───────────────────────────────────────────────────────
function FinalCTA() {
  return (
    <section className="bg-white px-6 py-36 text-center md:py-52">
      <m.div
        initial="hidden"
        whileInView="visible"
        viewport={{ once: true, amount: 0.3 }}
        variants={fade}
        className="mx-auto max-w-3xl"
      >
        <h2 className="text-4xl font-bold tracking-tight text-black md:text-6xl lg:text-7xl">
          Spring 2026.
          <br />
          Buffalo, NY.
        </h2>
        <div className="mt-16">
          <Link
            href="/apply"
            className="inline-block border-2 border-black bg-black px-12 py-5 text-lg font-medium text-white transition-all hover:bg-transparent hover:text-black"
          >
            Apply now
          </Link>
        </div>
      </m.div>
    </section>
  );
}

// ─── Main Export ─────────────────────────────────────────────────────
export function HomeScreen() {
  return (
    <main>
      <Hero />
      <Problem />
      <WhatBuffaloIs />
      <HowItWorks />
      <DemoDay />
      <FinalCTA />
    </main>
  );
}
