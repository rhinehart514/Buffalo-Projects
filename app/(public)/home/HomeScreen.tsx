"use client";

import { motion } from "framer-motion";
import Link from "next/link";
import React from "react";

// ─── Animation helpers ───────────────────────────────────────────────
const fade = {
  hidden: { opacity: 0, y: 24 },
  visible: (i: number = 0) => ({
    opacity: 1,
    y: 0,
    transition: { duration: 0.5, delay: i * 0.1, ease: "easeOut" as const },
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
    <motion.section
      id={id}
      initial="hidden"
      whileInView="visible"
      viewport={{ once: true, amount: 0.2 }}
      variants={fade}
      className={`px-6 py-20 md:py-28 ${className}`}
    >
      <div className="mx-auto max-w-5xl">{children}</div>
    </motion.section>
  );
}

// ─── Colors ──────────────────────────────────────────────────────────
// Forest green: #2D5016  Burnt orange: #C4561A  Cream: #FAF7F2

// ─── Hero ────────────────────────────────────────────────────────────
function Hero() {
  return (
    <section className="relative overflow-hidden bg-[#FAF7F2] px-6 pb-24 pt-32 md:pb-32 md:pt-44">
      <div className="mx-auto max-w-4xl text-center">
        <motion.p
          initial={{ opacity: 0, y: 16 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.5 }}
          className="mb-4 text-sm font-semibold uppercase tracking-widest text-[#C4561A]"
        >
          Buffalo, NY
        </motion.p>
        <motion.h1
          initial={{ opacity: 0, y: 24 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.6, delay: 0.1 }}
          className="text-4xl font-bold leading-tight text-[#2D5016] md:text-6xl md:leading-tight"
        >
          The job market broke
          <br className="hidden md:block" /> its promise to you.
        </motion.h1>
        <motion.p
          initial={{ opacity: 0, y: 24 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.6, delay: 0.25 }}
          className="mx-auto mt-6 max-w-2xl text-lg leading-relaxed text-[#2D5016]/80 md:text-xl"
        >
          Entry-level jobs are disappearing. AI is replacing the grunt work
          juniors used to learn&nbsp;on. Your degree alone won&rsquo;t get you
          hired&nbsp;anymore.
        </motion.p>
        <motion.p
          initial={{ opacity: 0, y: 24 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.6, delay: 0.4 }}
          className="mx-auto mt-4 max-w-2xl text-lg font-semibold text-[#2D5016] md:text-xl"
        >
          Proof you can build is the new credential.
        </motion.p>
        <motion.div
          initial={{ opacity: 0, y: 24 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.6, delay: 0.55 }}
          className="mt-10"
        >
          <p className="mb-6 text-base text-[#2D5016]/70 md:text-lg">
            <span className="font-semibold text-[#2D5016]">
              Buffalo Projects
            </span>{" "}
            — Free 10-week builder accelerator. Spring&nbsp;2026.
          </p>
          <Link
            href="/apply"
            className="inline-block rounded-full bg-[#C4561A] px-10 py-4 text-lg font-bold text-white shadow-lg transition-all hover:bg-[#a84715] hover:shadow-xl active:scale-[0.98]"
          >
            Apply Now
          </Link>
        </motion.div>
      </div>
    </section>
  );
}

// ─── The Problem ─────────────────────────────────────────────────────
const stats = [
  {
    number: "67%",
    label: "fewer entry-level tech jobs",
    source: "since 2020",
  },
  {
    number: "1.6%",
    label: "hiring increase for the Class of 2026",
    source: "NACE survey",
  },
  {
    number: "16%",
    label: "employment drop for Gen Z in AI-affected roles",
    source: "Stanford, since late 2022",
  },
];

function Problem() {
  return (
    <Section className="bg-white" id="problem">
      <h2 className="text-center text-3xl font-bold text-[#2D5016] md:text-4xl">
        The numbers are real.
      </h2>
      <div className="mt-12 grid gap-6 md:grid-cols-3">
        {stats.map((s, i) => (
          <motion.div
            key={s.number}
            custom={i}
            variants={fade}
            className="rounded-2xl border border-[#2D5016]/10 bg-[#FAF7F2] p-8 text-center"
          >
            <p className="text-5xl font-bold text-[#C4561A]">{s.number}</p>
            <p className="mt-3 text-lg font-medium text-[#2D5016]">{s.label}</p>
            <p className="mt-1 text-sm text-[#2D5016]/50">{s.source}</p>
          </motion.div>
        ))}
      </div>
      <motion.p
        variants={fade}
        custom={4}
        className="mx-auto mt-10 max-w-2xl text-center text-base leading-relaxed text-[#2D5016]/70 md:text-lg"
      >
        Colleges are banning AI while employers require it. The gap between what
        school teaches and what the market demands has never been wider.
      </motion.p>
    </Section>
  );
}

// ─── Three Tracks ────────────────────────────────────────────────────
const tracks = [
  {
    emoji: "🌱",
    title: "Pre-Builder",
    tagline: "I want to build something but haven't started.",
    description:
      "Have an idea — or want to find one. The full 10-week structure takes you from zero to Demo Day. You'll get structure, accountability, AI skills, a pod, and your first shipped project.",
  },
  {
    emoji: "🔥",
    title: "Active Founder",
    tagline: "I'm already building and need community + a stage.",
    description:
      "You have a product, maybe users, maybe revenue. Plug in where it's useful — pod meetings, mentor sessions, pitch prep. Then present at Demo Day in front of investors and the ecosystem.",
  },
  {
    emoji: "⚙️",
    title: "Operator",
    tagline: "I'm building something where I already am.",
    description:
      "You're not starting a company — you're improving a process, system, or tool inside an organization. Turn a workplace frustration into a shipped improvement with portfolio proof.",
  },
];

function Tracks() {
  return (
    <Section className="bg-[#FAF7F2]" id="tracks">
      <h2 className="text-center text-3xl font-bold text-[#2D5016] md:text-4xl">
        Three tracks. One accelerator.
      </h2>
      <p className="mx-auto mt-4 max-w-xl text-center text-base text-[#2D5016]/70 md:text-lg">
        Show up at whatever stage you&rsquo;re at. We meet you there.
      </p>
      <div className="mt-12 grid gap-6 md:grid-cols-3">
        {tracks.map((t, i) => (
          <motion.div
            key={t.title}
            custom={i}
            variants={fade}
            className="rounded-2xl border border-[#2D5016]/10 bg-white p-8"
          >
            <span className="text-4xl">{t.emoji}</span>
            <h3 className="mt-4 text-xl font-bold text-[#2D5016]">{t.title}</h3>
            <p className="mt-1 text-sm font-medium italic text-[#C4561A]">
              &ldquo;{t.tagline}&rdquo;
            </p>
            <p className="mt-4 text-base leading-relaxed text-[#2D5016]/70">
              {t.description}
            </p>
          </motion.div>
        ))}
      </div>
    </Section>
  );
}

// ─── How It Works (Timeline) ─────────────────────────────────────────
const timeline = [
  { week: "0", title: "Kickoff", desc: "Meet your pod. Share your brief." },
  {
    week: "1–2",
    title: "Validate",
    desc: "Talk to real people. Kill assumptions.",
  },
  {
    week: "3–5",
    title: "Build",
    desc: "Ship a working prototype. Get users.",
  },
  {
    week: "6",
    title: "Business Model",
    desc: "Revenue plan or impact case.",
  },
  {
    week: "7–8",
    title: "Polish & Grow",
    desc: "Production quality. First 50 users.",
  },
  {
    week: "9–10",
    title: "Pitch & Demo Day",
    desc: "Present to investors, founders, press.",
  },
];

function HowItWorks() {
  return (
    <Section className="bg-white" id="how">
      <h2 className="text-center text-3xl font-bold text-[#2D5016] md:text-4xl">
        10 weeks. Real output every week.
      </h2>
      <div className="relative mt-14">
        {/* vertical line */}
        <div className="absolute bottom-0 left-5 top-0 w-px bg-[#2D5016]/15 md:left-1/2" />
        <div className="space-y-10">
          {timeline.map((step, i) => (
            <motion.div
              key={step.week}
              custom={i}
              variants={fade}
              className={`relative flex items-start gap-6 md:gap-12 ${
                i % 2 === 0
                  ? "md:flex-row"
                  : "md:flex-row-reverse md:text-right"
              }`}
            >
              {/* dot */}
              <div className="absolute left-5 top-1 z-10 h-3 w-3 -translate-x-1/2 rounded-full bg-[#C4561A] md:left-1/2" />
              {/* content */}
              <div className="w-full pl-10 md:w-1/2 md:pl-0">
                <p className="text-xs font-bold uppercase tracking-widest text-[#C4561A]">
                  Week {step.week}
                </p>
                <h3 className="mt-1 text-lg font-bold text-[#2D5016]">
                  {step.title}
                </h3>
                <p className="mt-1 text-base text-[#2D5016]/70">{step.desc}</p>
              </div>
              {/* spacer for the other side */}
              <div className="hidden w-1/2 md:block" />
            </motion.div>
          ))}
        </div>
      </div>
    </Section>
  );
}

// ─── AI-Native ───────────────────────────────────────────────────────
function AINative() {
  return (
    <Section className="bg-[#2D5016]" id="ai">
      <div className="mx-auto max-w-3xl text-center">
        <h2 className="text-3xl font-bold text-[#FAF7F2] md:text-4xl">
          AI is the method, not a module.
        </h2>
        <p className="mt-6 text-lg leading-relaxed text-[#FAF7F2]/80">
          Every week, you use AI to do what would have taken 10× longer without
          it. Research, prototyping, code, design, analysis, pitch prep&nbsp;—
          AI is woven into the actual building process, not taught as a sidebar.
        </p>
        <p className="mt-4 text-lg leading-relaxed text-[#FAF7F2]/80">
          We don&rsquo;t teach tools. Tools change monthly. We teach{" "}
          <span className="font-semibold text-[#FAF7F2]">adaptation</span>
          &nbsp;— the ability to evaluate new AI, integrate it into your
          workflow, and ship faster. That&rsquo;s the meta-skill that makes you
          dangerous in the job market.
        </p>
        <p className="mt-6 text-base font-medium italic text-[#FAF7F2]/60">
          By Demo Day, one person presents what used to require a team of ten.
          The audience sees it. The lesson is visceral.
        </p>
      </div>
    </Section>
  );
}

// ─── Buffalo Ecosystem ───────────────────────────────────────────────
const ecosystem = [
  {
    name: "43North",
    role: "Demo Day pipeline. Standout startups get warm intros.",
  },
  {
    name: "Panasci Competition",
    role: "Cohort projects can enter Panasci. We're the prep program.",
  },
  {
    name: "UB CoLab",
    role: "Complementary programming. CoLab hosts, we build.",
  },
];

function Ecosystem() {
  return (
    <Section className="bg-[#FAF7F2]" id="ecosystem">
      <h2 className="text-center text-3xl font-bold text-[#2D5016] md:text-4xl">
        Part of Buffalo&rsquo;s startup infrastructure.
      </h2>
      <p className="mx-auto mt-4 max-w-2xl text-center text-base text-[#2D5016]/70 md:text-lg">
        Buffalo has 43North, Panasci, UB CoLab, Buffalo Angels — all the pieces
        of a startup ecosystem. What&rsquo;s missing is the pipeline. Buffalo
        Projects is that pipeline.
      </p>
      <div className="mt-12 grid gap-6 md:grid-cols-3">
        {ecosystem.map((e, i) => (
          <motion.div
            key={e.name}
            custom={i}
            variants={fade}
            className="rounded-2xl border border-[#2D5016]/10 bg-white p-8"
          >
            <h3 className="text-lg font-bold text-[#2D5016]">{e.name}</h3>
            <p className="mt-2 text-base leading-relaxed text-[#2D5016]/70">
              {e.role}
            </p>
          </motion.div>
        ))}
      </div>
    </Section>
  );
}

// ─── CTA Footer ──────────────────────────────────────────────────────
function CTAFooter() {
  return (
    <section className="bg-[#2D5016] px-6 py-24 text-center md:py-32">
      <motion.div
        initial="hidden"
        whileInView="visible"
        viewport={{ once: true, amount: 0.3 }}
        variants={fade}
        className="mx-auto max-w-2xl"
      >
        <h2 className="text-3xl font-bold text-[#FAF7F2] md:text-4xl">
          Spring 2026. Apply by March&nbsp;15.
        </h2>
        <p className="mt-4 text-lg text-[#FAF7F2]/70">
          Free. 10 weeks. Build something real.
          <br />
          Present at Demo Day in front of people who can make things happen.
        </p>
        <Link
          href="/apply"
          className="mt-8 inline-block rounded-full bg-[#C4561A] px-10 py-4 text-lg font-bold text-white shadow-lg transition-all hover:bg-[#a84715] hover:shadow-xl active:scale-[0.98]"
        >
          Apply Now
        </Link>
      </motion.div>
    </section>
  );
}

// ─── Main Export ─────────────────────────────────────────────────────
export function HomeScreen() {
  return (
    <main className="min-h-screen bg-[#FAF7F2] text-[#2D5016]">
      <Hero />
      <Problem />
      <Tracks />
      <HowItWorks />
      <AINative />
      <Ecosystem />
      <CTAFooter />
    </main>
  );
}
