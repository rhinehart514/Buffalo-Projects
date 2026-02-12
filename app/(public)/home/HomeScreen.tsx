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
    <section className="flex min-h-screen flex-col items-center justify-center bg-black px-6">
      <div className="mx-auto max-w-4xl text-center">
        <m.h1
          initial={{ opacity: 0, y: 30 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.8, ease: "easeOut" }}
          className="text-5xl font-bold leading-[1.05] tracking-tight text-white md:text-7xl lg:text-8xl"
        >
          The people who stand out
          <br />
          are the ones who build.
        </m.h1>
        <m.p
          initial={{ opacity: 0, y: 20 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.6, delay: 0.3 }}
          className="mx-auto mt-8 max-w-xl text-lg text-white/50 md:text-xl"
        >
          A free 10-week accelerator in Buffalo, NY.
        </m.p>
        <m.div
          initial={{ opacity: 0, y: 20 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.6, delay: 0.5 }}
          className="mt-12"
        >
          <Link
            href="/apply"
            className="inline-block border border-white bg-white px-8 py-4 text-base font-medium text-black transition-all hover:bg-transparent hover:text-white"
          >
            Apply for Spring 2026
          </Link>
        </m.div>
      </div>
    </section>
  );
}

// ─── The Problem ─────────────────────────────────────────────────────
function Problem() {
  return (
    <Section className="bg-white px-6 py-28 md:py-40" id="problem">
      <div className="mx-auto max-w-3xl">
        <m.p
          variants={fade}
          className="text-3xl font-bold leading-snug tracking-tight text-black md:text-5xl md:leading-snug"
        >
          Entry-level jobs are disappearing. AI is replacing the work you were
          supposed to learn on.
        </m.p>
        <m.p
          variants={fade}
          custom={1}
          className="mt-8 text-2xl font-bold leading-snug tracking-tight text-black md:text-4xl md:leading-snug"
        >
          Your degree alone won&rsquo;t get you hired.
        </m.p>
        <m.p
          variants={fade}
          custom={2}
          className="mt-12 text-lg text-black/50 md:text-xl"
        >
          Proof you can build is the new credential.
        </m.p>
      </div>
    </Section>
  );
}

// ─── What Buffalo Is ─────────────────────────────────────────────────
function WhatBuffaloIs() {
  return (
    <Section className="bg-black px-6 py-28 md:py-40" id="what">
      <div className="mx-auto max-w-3xl">
        <m.h2
          variants={fade}
          className="text-3xl font-bold leading-tight tracking-tight text-white md:text-5xl"
        >
          10 weeks. A pod of builders.
          <br />
          Ship something real.
        </m.h2>
        <m.p
          variants={fade}
          custom={1}
          className="mt-10 text-lg leading-relaxed text-white/50 md:text-xl"
        >
          Free. Open to anyone. Two tracks: start something new, or build where
          you already are. Every week you ship. Every week you get feedback from
          people who&rsquo;ve done it.
        </m.p>
        <m.p
          variants={fade}
          custom={2}
          className="mt-6 text-lg leading-relaxed text-white/50 md:text-xl"
        >
          AI is woven into the process — not taught as a sidebar. You use it to
          do what would have taken 10&times; longer without it.
        </m.p>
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
    <Section className="bg-white px-6 py-28 md:py-40" id="how">
      <div className="mx-auto max-w-3xl">
        <m.h2
          variants={fade}
          className="text-3xl font-bold tracking-tight text-black md:text-5xl"
        >
          How it works.
        </m.h2>
        <div className="mt-16 space-y-16 md:mt-20 md:space-y-20">
          {steps.map((step, i) => (
            <m.div key={step.num} variants={fade} custom={i}>
              <span className="text-sm font-medium text-black/30">
                {step.num}
              </span>
              <h3 className="mt-2 text-2xl font-bold text-black md:text-3xl">
                {step.title}
              </h3>
              <p className="mt-3 text-lg text-black/50 md:text-xl">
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
    <Section className="bg-black px-6 py-28 md:py-40" id="demo">
      <div className="mx-auto max-w-3xl">
        <m.h2
          variants={fade}
          className="text-3xl font-bold leading-tight tracking-tight text-white md:text-5xl"
        >
          Projects get a stage.
        </m.h2>
        <m.p
          variants={fade}
          custom={1}
          className="mt-8 text-lg leading-relaxed text-white/50 md:text-xl"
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
    <section className="bg-white px-6 py-28 text-center md:py-40">
      <m.div
        initial="hidden"
        whileInView="visible"
        viewport={{ once: true, amount: 0.3 }}
        variants={fade}
        className="mx-auto max-w-2xl"
      >
        <h2 className="text-3xl font-bold tracking-tight text-black md:text-5xl">
          Spring 2026. Buffalo, NY.
        </h2>
        <div className="mt-12">
          <Link
            href="/apply"
            className="inline-block border border-black bg-black px-8 py-4 text-base font-medium text-white transition-all hover:bg-transparent hover:text-black"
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
