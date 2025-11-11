"use client";

import { m } from "framer-motion";
import { ArrowRight, CheckCircle2, Github, Globe, PenTool } from "lucide-react";
import { useRouter } from "next/navigation";
import { useState, useEffect } from "react";
import type { ReactNode } from "react";

import { GridPattern } from "@/components/graphics";
import { ScrollReveal } from "@/components/motion";
import { Button } from "@/components/unified";
import { useAuthStore } from "@/stores/authStore";
import { BUFFALO_BRAND } from "@/tokens/brand";

// Phrases for typewriter effect
const TYPEWRITER_PHRASES = [
  "Showcase your project.",
  "From idea to launch.",
  "Built in Buffalo.",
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
            Give your project a home.
            <span className="text-white font-semibold">
              {" "}
              From first commit to full launch.
            </span>
          </m.p>

          {/* Single CTA with motion */}
          <m.div
            initial={{ opacity: 0, y: 20 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.6, delay: 0.5 }}
          >
            <Button
              variant="primary"
              size="lg"
              onClick={() => router.push(user ? "/profile" : "/signup")}
              className="h-14 px-10 text-lg group"
            >
              Get Started
              <ArrowRight className="ml-2 w-5 h-5 group-hover:translate-x-1 transition-transform" />
            </Button>
          </m.div>

          {/* Quick proof points with stagger animation */}
          <m.div
            className="flex flex-wrap items-center justify-center gap-8 mt-16"
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            transition={{ duration: 0.6, delay: 0.7 }}
          >
            {[
              {
                icon: <CheckCircle2 className="w-5 h-5" />,
                text: "Track your progress",
              },
              {
                icon: <CheckCircle2 className="w-5 h-5" />,
                text: "Share your journey",
              },
              {
                icon: <CheckCircle2 className="w-5 h-5" />,
                text: "Launch with confidence",
              },
            ].map((item, i) => (
              <m.div
                key={i}
                className="flex items-center gap-2 text-sm text-neutral-500"
                initial={{ opacity: 0, x: -20 }}
                animate={{ opacity: 1, x: 0 }}
                transition={{ duration: 0.4, delay: 0.8 + i * 0.1 }}
              >
                <div className="text-blue-500">{item.icon}</div>
                <span>{item.text}</span>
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
                Start with what you have
              </h2>
              <p className="text-lg text-neutral-500">
                GitHub repo, live URL, or just an idea. We'll help you showcase
                it.
              </p>
            </div>
          </ScrollReveal>

          <div className="grid md:grid-cols-3 gap-8 md:gap-12">
            <ScrollReveal delay={0.1}>
              <ImportMethodCard
                icon={<Github className="w-8 h-8" />}
                title="Connect your repo"
                description="Already coding? Link your GitHub repo and we'll create a showcase page that grows with your project."
              />
            </ScrollReveal>

            <ScrollReveal delay={0.2}>
              <ImportMethodCard
                icon={<Globe className="w-8 h-8" />}
                title="Share your site"
                description="Have a live demo or landing page? Drop the URL and we'll build a project showcase around it."
              />
            </ScrollReveal>

            <ScrollReveal delay={0.3}>
              <ImportMethodCard
                icon={<PenTool className="w-8 h-8" />}
                title="Start from an idea"
                description="Just getting started? Describe your vision and document your journey from concept to reality."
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
