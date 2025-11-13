"use client";

import { m } from "framer-motion";
import { useRouter } from "next/navigation";
import { useState, useEffect } from "react";
import type { ReactNode } from "react";

import { GradientMesh, GridPattern } from "@/components/graphics";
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
      className="min-h-[140px] md:min-h-[160px] flex items-center justify-center"
      initial={{ opacity: 0, y: 20 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.5, ease: [0.25, 0.1, 0.25, 1] }}
    >
      <h1 className="text-6xl md:text-7xl lg:text-8xl font-bold tracking-tight text-white">
        {displayText}
        <span
          className="inline-block w-1.5 h-14 md:h-16 lg:h-20 ml-3 rounded-sm"
          style={{
            background: `linear-gradient(135deg, ${BUFFALO_BRAND.blue.primary}, rgba(139, 92, 246, 0.8))`,
            animation: "pulse 1.5s cubic-bezier(0.4, 0, 0.6, 1) infinite",
            boxShadow: `0 0 20px ${BUFFALO_BRAND.blue.primary}40`,
            willChange: "opacity",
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
      whileHover={{ y: -6, scale: 1.02 }}
      transition={{ duration: 0.25, ease: [0.25, 0.1, 0.25, 1] }}
      style={{ willChange: "transform" }}
    >
      {/* Glassmorphism card - minimal blur for performance */}
      <div className="relative h-full p-8 rounded-3xl bg-white/[0.02] backdrop-blur-sm border border-white/[0.1] hover:border-white/[0.2] hover:bg-white/[0.04] transition-all duration-300 shadow-lg shadow-black/20 group-hover:shadow-xl group-hover:shadow-blue-500/10">
        {/* Subtle gradient overlay on hover */}
        <div className="absolute inset-0 rounded-3xl bg-gradient-to-br from-blue-500/[0.03] via-transparent to-purple-500/[0.03] opacity-0 group-hover:opacity-100 transition-opacity duration-300" />

        {/* Icon with subtle glow - no blur */}
        <div className="relative inline-flex mb-7">
          <div className="absolute inset-0 rounded-2xl bg-blue-500/20 opacity-0 group-hover:opacity-100 transition-opacity duration-300" />
          <div className="relative p-4 rounded-2xl bg-white/[0.06] text-blue-400 border border-white/[0.1] group-hover:border-blue-400/30 transition-all duration-300">
            {icon}
          </div>
        </div>

        <h3 className="relative text-xl font-semibold text-white mb-3 tracking-tight">
          {title}
        </h3>
        <p className="relative text-neutral-400 leading-relaxed">
          {description}
        </p>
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
        {/* Gradient mesh background */}
        <GradientMesh />

        {/* Subtle grid pattern overlay */}
        <GridPattern className="text-white" spacing={32} opacity={0.015} />

        {/* Hero Content */}
        <div className="max-w-4xl mx-auto text-center py-24 relative z-10">
          {/* Typewriter Headline */}
          <TypewriterHeadline />

          {/* Subheadline with motion */}
          <m.p
            className="text-xl md:text-2xl text-neutral-400 mt-8 mb-14 max-w-2xl mx-auto leading-relaxed font-light"
            initial={{ opacity: 0, y: 20 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{
              duration: 0.5,
              delay: 0.15,
              ease: [0.25, 0.1, 0.25, 1],
            }}
          >
            See who's building in Buffalo.{" "}
            <span className="text-white font-medium">
              Share what you're working on.
            </span>
          </m.p>

          {/* Single CTA - optimized for performance */}
          <m.div
            className="flex justify-center"
            initial={{ opacity: 0, y: 20 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{
              duration: 0.5,
              delay: 0.25,
              ease: [0.25, 0.1, 0.25, 1],
            }}
          >
            <Button
              variant="primary"
              size="xl"
              onClick={() => router.push(user ? "/dashboard" : "/signup")}
              rightIcon={
                <ArrowRight className="w-5 h-5 group-hover:translate-x-1 transition-transform duration-200" />
              }
              className="group relative shadow-2xl shadow-blue-500/30 hover:shadow-blue-500/50 transition-all duration-300 border border-white/10 hover:border-white/20"
            >
              {user ? "Create Project" : "Share Your Work"}
            </Button>
          </m.div>

          {/* Quick proof points - optimized */}
          <m.div
            className="flex flex-wrap items-center justify-center gap-4 mt-20"
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            transition={{ duration: 0.5, delay: 0.35 }}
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
                className="flex items-center gap-3 px-5 py-3 rounded-full bg-white/[0.03] border border-white/[0.1] backdrop-blur-sm hover:bg-white/[0.06] hover:border-white/[0.15] transition-all duration-200 shadow-lg shadow-black/10"
                initial={{ opacity: 0, y: 10 }}
                animate={{ opacity: 1, y: 0 }}
                transition={{
                  duration: 0.4,
                  delay: 0.4 + i * 0.08,
                  ease: [0.25, 0.1, 0.25, 1],
                }}
                whileHover={{ scale: 1.05, y: -3 }}
                style={{ willChange: "transform" }}
              >
                <div className="text-blue-400 flex items-center justify-center">
                  {item.icon}
                </div>
                <span className="text-sm font-medium text-neutral-200">
                  {item.text}
                </span>
              </m.div>
            ))}
          </m.div>
        </div>
      </div>

      {/* How it Works Section */}
      <section className="py-24 md:py-40 px-6 border-t border-white/[0.06] relative">
        <div className="max-w-6xl mx-auto">
          <ScrollReveal>
            <div className="text-center mb-24">
              <h2 className="text-5xl md:text-6xl lg:text-7xl font-bold text-white mb-6 tracking-tight">
                Share your progress
              </h2>
              <p className="text-xl md:text-2xl text-neutral-400 font-light max-w-2xl mx-auto">
                Side project, work in progress, or weekend hack. Buffalo wants
                to see it.
              </p>
            </div>
          </ScrollReveal>

          <div className="grid md:grid-cols-3 gap-6 md:gap-8 lg:gap-10">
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

      {/* Footer - Ultra Minimal */}
      <footer className="border-t border-white/[0.05] px-6 py-12">
        <div className="max-w-6xl mx-auto flex flex-col md:flex-row items-center justify-between gap-6">
          <div className="text-sm text-neutral-600 font-light">
            © Buffalo Projects
          </div>
          <div className="flex items-center gap-8">
            <button
              onClick={() => router.push("/about")}
              className="text-sm text-neutral-500 hover:text-white transition-colors duration-300 font-light"
            >
              About
            </button>
            <button
              onClick={() => router.push("/support")}
              className="text-sm text-neutral-500 hover:text-white transition-colors duration-300 font-light"
            >
              Support
            </button>
          </div>
        </div>
      </footer>
    </div>
  );
}
