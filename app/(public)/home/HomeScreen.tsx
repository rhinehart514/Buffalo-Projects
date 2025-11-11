"use client";

import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";

import { GridPattern } from "@/components/graphics";
import { Button } from "@/components/unified";
import { useAuthStore } from "@/stores/authStore";
import { BUFFALO_BRAND } from "@/tokens/brand";

function TypewriterHeadline() {
  const phrases = [
    "Buffalo Projects",
    "Share your work.",
    "Connect with builders.",
    "Build in public.",
  ];

  const [currentPhraseIndex, setCurrentPhraseIndex] = useState(0);
  const [displayText, setDisplayText] = useState("");
  const [isDeleting, setIsDeleting] = useState(false);

  useEffect(() => {
    const currentPhrase = phrases[currentPhraseIndex];
    if (!currentPhrase) {
      return;
    }

    const typingSpeed = isDeleting ? 30 : 80;
    const pauseDuration = currentPhraseIndex === 0 ? 3000 : 2000; // Longer pause on "Buffalo Projects"

    const timeout = setTimeout(
      () => {
        if (!isDeleting && displayText === currentPhrase) {
          // Pause at the end before deleting
          setTimeout(() => setIsDeleting(true), pauseDuration);
        } else if (isDeleting && displayText === "") {
          // Move to next phrase
          setIsDeleting(false);
          setCurrentPhraseIndex((prev) => (prev + 1) % phrases.length);
        } else if (isDeleting) {
          // Delete character
          setDisplayText(currentPhrase.substring(0, displayText.length - 1));
        } else {
          // Add character
          setDisplayText(currentPhrase.substring(0, displayText.length + 1));
        }
      },
      displayText === currentPhrase && !isDeleting ? pauseDuration : typingSpeed,
    );

    return () => clearTimeout(timeout);
  }, [displayText, isDeleting, currentPhraseIndex, phrases]);

  return (
    <div className="min-h-[120px] md:min-h-[140px] flex items-center justify-center">
      <h1
        className="text-5xl md:text-6xl lg:text-7xl font-medium tracking-tight"
        style={{ color: BUFFALO_BRAND.text.primary }}
      >
        {displayText}
        <span
          className="inline-block w-1 h-12 md:h-16 lg:h-20 ml-2 animate-pulse"
          style={{ backgroundColor: BUFFALO_BRAND.blue.primary }}
        />
      </h1>
    </div>
  );
}

export function HomeScreen() {
  const router = useRouter();
  const user = useAuthStore((state) => state.user);

  return (
    <div className="min-h-screen relative flex items-center justify-center px-6 bg-black">
      {/* Subtle grid pattern background */}
      <GridPattern className="text-white" spacing={32} opacity={0.02} />

      {/* Buffalo blue glow effect */}
      <div
        className="absolute top-1/2 left-1/2 -translate-x-1/2 -translate-y-1/2 w-[600px] h-[600px] rounded-full blur-[120px] opacity-20 pointer-events-none"
        style={{
          background: `radial-gradient(circle, ${BUFFALO_BRAND.blue.primary} 0%, transparent 70%)`,
        }}
      />

      {/* Hero Content */}
      <div className="max-w-3xl mx-auto text-center py-20 relative z-10">
        {/* Typewriter Headline */}
        <TypewriterHeadline />

        {/* CTAs */}
        <div className="flex items-center justify-center mt-8">
          {user ? (
            <div className="flex flex-col sm:flex-row items-center justify-center gap-4">
              <Button
                variant="primary"
                size="lg"
                onClick={() => router.push("/profile")}
                className="min-w-[200px] h-14 text-lg font-medium"
              >
                Go to Profile
              </Button>
              <Button
                variant="outline"
                size="lg"
                onClick={() => router.push("/gallery")}
                className="min-w-[200px] h-14 text-lg font-medium"
              >
                Browse Gallery
              </Button>
            </div>
          ) : (
            <Button
              variant="primary"
              size="lg"
              onClick={() => router.push("/signup")}
              className="min-w-[240px] h-14 text-lg font-medium"
            >
              Get Started
            </Button>
          )}
        </div>
      </div>
    </div>
  );
}
