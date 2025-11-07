"use client";

import { motion, useReducedMotion } from "framer-motion";
import { useRouter } from "next/navigation";

import { TwentySixCountdown } from "@/components/common/TwentySixCountdown";
import { Button } from "@/components/ui-next";

/**
 * '26 Page - Minimal Mystery Teaser
 *
 * Single full-screen section with:
 * - Massive '26 with rainbow gradient + 3D layered shadow
 * - Countdown timer
 * - One mysterious tagline
 * - Single primary CTA
 *
 * Design: Pure mystery/intrigue, minimal visual noise
 */
export function TwentySixLockedScreen() {
  const router = useRouter();
  const shouldReduceMotion = useReducedMotion();

  return (
    <div className="relative min-h-screen bg-black text-foreground overflow-hidden">
      {/* Animated Gradient Background Layers - Calmer, Slower */}
      <div className="absolute inset-0 overflow-hidden pointer-events-none">
        {/* Softer purple orb top-left */}
        {!shouldReduceMotion && (
          <motion.div
            className="absolute -top-[10%] -left-[10%] w-[600px] h-[600px] rounded-full blur-[80px]"
            style={{
              background:
                "radial-gradient(circle, rgba(168, 85, 247, 0.12) 0%, transparent 70%)",
            }}
            animate={{
              scale: [1, 1.1, 1],
              opacity: [0.4, 0.6, 0.4],
              rotate: [0, 90, 180],
            }}
            transition={{
              duration: 25,
              repeat: Infinity,
              ease: "linear",
            }}
          />
        )}

        {/* Softer pink orb bottom-right */}
        {!shouldReduceMotion && (
          <motion.div
            className="absolute -bottom-[10%] -right-[10%] w-[600px] h-[600px] rounded-full blur-[80px]"
            style={{
              background:
                "radial-gradient(circle, rgba(236, 72, 153, 0.08) 0%, transparent 70%)",
            }}
            animate={{
              scale: [1, 1.1, 1],
              opacity: [0.3, 0.5, 0.3],
              rotate: [180, 270, 360],
            }}
            transition={{
              duration: 30,
              repeat: Infinity,
              ease: "linear",
            }}
          />
        )}

        {/* Gentle center orb with slower pulsing animation */}
        {!shouldReduceMotion && (
          <motion.div
            className="absolute top-1/2 left-1/2 -translate-x-1/2 -translate-y-1/2 w-[1000px] h-[1000px] rounded-full blur-[100px]"
            style={{
              background:
                "radial-gradient(circle, rgba(139, 92, 246, 0.08) 0%, transparent 70%)",
            }}
            animate={{
              scale: [1, 1.15, 1],
              opacity: [0.06, 0.12, 0.06],
            }}
            transition={{
              duration: 35,
              repeat: Infinity,
              ease: "easeInOut",
            }}
          />
        )}

        {/* Fewer, calmer particles (twinkling stars) */}
        {!shouldReduceMotion &&
          Array.from({ length: 18 }).map((_, i) => (
            <motion.div
              key={i}
              className="absolute w-[1.5px] h-[1.5px] rounded-full bg-white/40"
              style={{
                top: `${Math.random() * 100}%`,
                left: `${Math.random() * 100}%`,
              }}
              animate={{
                opacity: [0.1, 0.5, 0.1],
              }}
              transition={{
                duration: Math.random() * 4 + 3,
                repeat: Infinity,
                delay: Math.random() * 5,
                ease: "easeInOut",
              }}
            />
          ))}
      </div>

      {/* Single Hero Section */}
      <section className="relative z-10 flex min-h-screen items-center justify-center px-6 py-24">
        <div className="w-full max-w-5xl text-center">
          {/* Massive '26 Hero with Soft Glow + Float */}
          <div className="relative mb-12 md:mb-16 lg:mb-20">
            {/* Gentle radial spotlight behind '26 */}
            {!shouldReduceMotion && (
              <div className="absolute inset-0 flex items-center justify-center pointer-events-none">
                <motion.div
                  className="w-[400px] h-[400px] md:w-[600px] md:h-[600px] rounded-full"
                  style={{
                    background:
                      "radial-gradient(circle, rgba(216,180,254,0.1) 0%, rgba(244,114,182,0.06) 40%, transparent 70%)",
                    filter: "blur(60px)",
                  }}
                  animate={{
                    scale: [1, 1.2, 1],
                    opacity: [0.4, 0.7, 0.4],
                  }}
                  transition={{
                    duration: 12,
                    repeat: Infinity,
                    ease: "easeInOut",
                  }}
                />
              </div>
            )}

            {/* Floating '26 typography with fluid sizing */}
            <motion.div
              animate={
                shouldReduceMotion
                  ? {}
                  : {
                      y: [0, -8, 0],
                    }
              }
              transition={{
                duration: 8,
                repeat: Infinity,
                ease: "easeInOut",
              }}
            >
              <motion.h1
                className="relative font-display font-black leading-none bg-gradient-to-r from-purple-300 via-pink-300 to-orange-300 bg-clip-text text-transparent"
                style={{
                  fontSize: "clamp(7rem, 22vw, 16rem)",
                  letterSpacing: "-0.05em",
                  backgroundSize: "200% 100%",
                  filter:
                    "drop-shadow(0 0 40px rgba(216, 180, 254, 0.3)) drop-shadow(0 0 80px rgba(244, 114, 182, 0.2))",
                }}
                initial={shouldReduceMotion ? {} : { scale: 0.9, opacity: 0 }}
                animate={shouldReduceMotion ? {} : { scale: 1, opacity: 1 }}
                transition={{ duration: 1.2, ease: [0.16, 1, 0.3, 1] }}
              >
                &apos;26
              </motion.h1>
            </motion.div>
          </div>

          {/* Grouped Content Container: Countdown + Tagline + CTA */}
          <motion.div
            className="relative max-w-4xl mx-auto"
            initial={shouldReduceMotion ? {} : { opacity: 0, y: 20 }}
            animate={shouldReduceMotion ? {} : { opacity: 1, y: 0 }}
            transition={{ delay: 0.4, duration: 0.8 }}
          >
            {/* Subtle frosted glass container */}
            <div
              className="relative rounded-3xl border border-white/[0.06]
                            bg-gradient-to-b from-white/[0.02] to-transparent
                            backdrop-blur-sm
                            px-6 md:px-12 py-12 md:py-16
                            shadow-[0_8px_32px_rgba(0,0,0,0.2)]"
            >
              {/* Countdown Timer */}
              <div className="mb-12 md:mb-16">
                <TwentySixCountdown
                  size="lg"
                  showSeconds
                  showLabels
                  rainbow={false}
                  onExpire="hide"
                />
              </div>

              {/* Mysterious Tagline */}
              <div className="relative max-w-2xl mx-auto mb-10 md:mb-12">
                <p className="text-lg md:text-xl text-foreground/80 text-center leading-relaxed">
                  Something extraordinary is coming to Buffalo&apos;s builder
                  community
                </p>

                {/* Subtle gradient underline */}
                {!shouldReduceMotion && (
                  <motion.div
                    className="mx-auto mt-6 h-[1px] bg-gradient-to-r from-transparent via-purple-300/30 to-transparent"
                    initial={{ width: 0, opacity: 0 }}
                    animate={{ width: "60%", opacity: 1 }}
                    transition={{
                      delay: 0.8,
                      duration: 1.4,
                      ease: [0.16, 1, 0.3, 1],
                    }}
                  />
                )}
              </div>

              {/* Primary CTA with Subtle Glow */}
              <div className="relative inline-block">
                {/* Gentle pulsing glow */}
                {!shouldReduceMotion && (
                  <motion.div
                    className="absolute -inset-3 rounded-full blur-xl"
                    style={{
                      background:
                        "radial-gradient(circle, rgba(139,92,246,0.2) 0%, transparent 70%)",
                    }}
                    animate={{
                      scale: [1, 1.15, 1],
                      opacity: [0.3, 0.5, 0.3],
                    }}
                    transition={{
                      duration: 4,
                      repeat: Infinity,
                      ease: "easeInOut",
                    }}
                  />
                )}

                {/* Button with refined hover */}
                <motion.div
                  whileHover={
                    shouldReduceMotion
                      ? {}
                      : {
                          scale: 1.03,
                        }
                  }
                  whileTap={{ scale: 0.98 }}
                  transition={{ type: "spring", stiffness: 400, damping: 20 }}
                >
                  <Button
                    size="lg"
                    className="relative h-12 md:h-14 rounded-full px-10 md:px-12 text-sm md:text-base font-semibold
                               bg-gradient-to-r from-purple-500/90 via-pink-500/90 to-orange-400/90
                               hover:from-purple-500 hover:via-pink-500 hover:to-orange-400
                               border border-white/[0.15] hover:border-white/[0.25]
                               transition-all duration-500
                               shadow-lg hover:shadow-xl"
                    onClick={() => router.push("/join")}
                  >
                    <span className="relative z-10">Get Building</span>
                  </Button>
                </motion.div>
              </div>
            </div>
          </motion.div>
        </div>
      </section>
    </div>
  );
}
