"use client";

import { m } from "framer-motion";
import { useRouter } from "next/navigation";
import { useState, useEffect } from "react";
import type { ReactNode } from "react";

import { GridPattern } from "@/components/graphics";
import { ScrollReveal } from "@/components/motion";
import { Button } from "@/components/unified";
import { ArrowRight, CheckCircle2, FolderGit2, Globe, PenTool } from "@/icons";
import { useAuthStore } from "@/stores/authStore";
import { BUFFALO_BRAND } from "@/tokens/brand";

// Phrases for typewriter effect
const TYPEWRITER_PHRASES = [
  "What are you building this week?",
  "Buffalo wants to know.",
  "Show your work.",
];

function TypewriterHeadline() {
  const phrases = TYPEWRITER_PHRASES;

  const [currentPhraseIndex, setCurrentPhraseIndex] = useState(0);
  const [displayText, setDisplayText] = useState("");
  const [isDeleting, setIsDeleting] = useState(false);

  useEffect(() => {
    const currentPhrase = phrases[currentPhraseIndex];
    if (!currentPhrase) {
      return;
    }

    const typingSpeed = isDeleting ? 25 : 60;
    const pauseDuration =
      currentPhraseIndex === phrases.length - 1 ? 2000 : 1800;

    const timeout = setTimeout(
      () => {
        if (!isDeleting && displayText === currentPhrase) {
          setTimeout(() => setIsDeleting(true), pauseDuration);
        } else if (isDeleting && displayText === "") {
          setIsDeleting(false);
          setCurrentPhraseIndex((prev) => (prev + 1) % phrases.length);
        } else if (isDeleting) {
          setDisplayText(currentPhrase.substring(0, displayText.length - 1));
        } else {
          setDisplayText(currentPhrase.substring(0, displayText.length + 1));
        }
      },
      displayText === currentPhrase && !isDeleting
        ? pauseDuration
        : typingSpeed,
    );

    return () => clearTimeout(timeout);
  }, [displayText, isDeleting, currentPhraseIndex, phrases]);

  return (
    <m.div
      className="min-h-[120px] md:min-h-[140px] flex items-center justify-center"
      initial={{ opacity: 0, y: 20 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.6 }}
    >
      <h1 className="text-5xl md:text-6xl lg:text-7xl font-semibold tracking-tight text-white">
        {displayText}
        <span
          className="inline-block w-1 h-12 md:h-14 lg:h-16 ml-2 rounded-sm"
          style={{
            backgroundColor: BUFFALO_BRAND.blue.primary,
            animation: "pulse 1.5s cubic-bezier(0.4, 0, 0.6, 1) infinite",
          }}
        />
      </h1>
    </m.div>
  );
}

function ImportMethodCard({
  icon,
  title,
  description,
}: {
  icon: ReactNode;
  title: string;
  description: string;
}) {
  return (
    <m.div
      className="relative group"
      whileHover={{ y: -4 }}
      transition={{ duration: 0.3 }}
    >
      <div className="relative h-full p-8 rounded-2xl bg-white/[0.03] border border-white/[0.08] hover:border-white/[0.15] transition-all duration-300">
        {/* Icon with glow */}
        <div className="relative inline-flex mb-6">
          <div className="absolute inset-0 rounded-xl bg-blue-500/20 blur-xl opacity-0 group-hover:opacity-100 transition-opacity duration-300" />
          <div className="relative p-3 rounded-xl bg-white/[0.05] text-blue-400 border border-white/[0.08]">
            {icon}
          </div>
        </div>

        <h3 className="text-xl font-semibold text-white mb-3">{title}</h3>
        <p className="text-neutral-400 leading-relaxed">{description}</p>
      </div>
    </m.div>
  );
}

export function HomeScreen() {
  const router = useRouter();
  const user = useAuthStore((state) => state.user);

  return (
    <div className="relative bg-black overflow-hidden">
      {/* Hero Section */}
      <div className="min-h-screen relative flex items-center justify-center px-6">
        {/* Animated grid pattern */}
        <GridPattern className="text-white" spacing={32} opacity={0.02} />

        {/* Hero Content */}
        <div className="max-w-4xl mx-auto text-center py-20 relative z-10">
          {/* Typewriter Headline */}
          <TypewriterHeadline />

          {/* Subheadline with motion */}
          <m.p
            className="text-xl md:text-2xl text-neutral-400 mt-6 mb-12 max-w-2xl mx-auto leading-relaxed"
            initial={{ opacity: 0, y: 20 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.6, delay: 0.3 }}
          >
            See who's building in Buffalo.
            <span className="text-white font-semibold">
              {" "}
              Share what you're working on.
            </span>
          </m.p>

          {/* Single CTA with motion */}
          <m.div
            className="flex justify-center"
            initial={{ opacity: 0, y: 20 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.6, delay: 0.5 }}
          >
            <Button
              variant="primary"
              size="xl"
              onClick={() => router.push(user ? "/dashboard" : "/signup")}
              rightIcon={
                <ArrowRight className="w-5 h-5 group-hover:translate-x-1 transition-transform" />
              }
              className="group shadow-lg shadow-blue-500/25 hover:shadow-xl hover:shadow-blue-500/35 transition-all duration-300"
            >
              {user ? "Create Project" : "Share Your Work"}
            </Button>
          </m.div>

          {/* Quick proof points with stagger animation */}
          <m.div
            className="flex flex-wrap items-center justify-center gap-6 mt-16"
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            transition={{ duration: 0.6, delay: 0.7 }}
          >
            {[
              {
                icon: <CheckCircle2 className="w-5 h-5" />,
                text: "Built in Buffalo",
              },
              {
                icon: <CheckCircle2 className="w-5 h-5" />,
                text: "For Buffalo",
              },
              {
                icon: <CheckCircle2 className="w-5 h-5" />,
                text: "Show your work",
              },
            ].map((item, i) => (
              <m.div
                key={i}
                className="flex items-center gap-2.5 px-4 py-2.5 rounded-full bg-white/[0.02] border border-white/[0.08] backdrop-blur-sm hover:bg-white/[0.04] hover:border-white/[0.12] transition-all duration-300"
                initial={{ opacity: 0, x: -20 }}
                animate={{ opacity: 1, x: 0 }}
                transition={{ duration: 0.4, delay: 0.8 + i * 0.1 }}
                whileHover={{ scale: 1.05, y: -2 }}
              >
                <div className="text-blue-400 flex items-center justify-center">
                  {item.icon}
                </div>
                <span className="text-sm font-medium text-neutral-300">
                  {item.text}
                </span>
              </m.div>
            ))}
          </m.div>
        </div>
      </div>

      {/* How it Works Section */}
      <section className="py-20 md:py-32 px-6 border-t border-white/[0.08] relative">
        <div className="max-w-5xl mx-auto">
          <ScrollReveal>
            <div className="text-center mb-20">
              <h2 className="text-4xl md:text-5xl font-semibold text-white mb-4">
                Share your progress
              </h2>
              <p className="text-lg text-neutral-500">
                Side project, work in progress, or weekend hack. Buffalo wants
                to see it.
              </p>
            </div>
          </ScrollReveal>

          <div className="grid md:grid-cols-3 gap-8 md:gap-12">
            <ScrollReveal delay={0.1}>
              <ImportMethodCard
                icon={<FolderGit2 className="w-8 h-8" />}
                title="Link your repo"
                description="Working on something? Share your GitHub repo. Let Buffalo see what you're building."
              />
            </ScrollReveal>

            <ScrollReveal delay={0.2}>
              <ImportMethodCard
                icon={<Globe className="w-8 h-8" />}
                title="Drop a link"
                description="Got something live? Share the URL. Show Buffalo what you've deployed."
              />
            </ScrollReveal>

            <ScrollReveal delay={0.3}>
              <ImportMethodCard
                icon={<PenTool className="w-8 h-8" />}
                title="Just write it down"
                description="Early stages? No problem. Describe what you're working on this week."
              />
            </ScrollReveal>
          </div>
        </div>
      </section>

      {/* Footer - Minimal */}
      <footer className="border-t border-white/[0.06] px-6 py-8">
        <div className="max-w-5xl mx-auto flex flex-col md:flex-row items-center justify-between gap-4">
          <div className="text-sm text-neutral-600">© Buffalo Projects</div>
          <div className="flex items-center gap-6">
            <button
              onClick={() => router.push("/about")}
              className="text-sm text-neutral-500 hover:text-white transition-colors"
            >
              About
            </button>
            <button
              onClick={() => router.push("/support")}
              className="text-sm text-neutral-500 hover:text-white transition-colors"
            >
              Support
            </button>
          </div>
        </div>
      </footer>
    </div>
  );
}
