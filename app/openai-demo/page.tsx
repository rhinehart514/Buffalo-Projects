/**
 * OpenAI Component Demo - Buttery Smooth Animations
 * Showcase polished components with spring physics and micro-interactions
 */

"use client";

import { motion } from "framer-motion";
import { notFound } from "next/navigation";

import {
  OpenAIButton,
  OpenAICard,
  OpenAICardHeader,
  OpenAICardTitle,
  OpenAICardDescription,
  OpenAICardContent,
  OpenAICardFooter,
  OpenAIInput,
  OpenAITextarea,
} from "@/components/openai";
import { ANIMATIONS } from "@/lib/animations";
import { allowDemoContent } from "@/utils/env";

export default function OpenAIDemoPage() {
  if (!allowDemoContent()) {
    notFound();
  }

  return (
    <div className="min-h-screen bg-black">
      {/* Hero Section with blur-in animation */}
      <motion.section
        className="relative overflow-hidden border-b border-white/10 py-24"
        {...ANIMATIONS.presets.page}
      >
        {/* Animated gradient background */}
        <div className="absolute inset-0 bg-gradient-radial from-white/5 via-transparent to-transparent" />

        <div className="container relative z-10 mx-auto max-w-4xl px-6 text-center">
          <motion.div
            initial={{ opacity: 0, y: 20 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ ...ANIMATIONS.transition.butter, delay: 0.2 }}
          >
            <h1 className="mb-4 text-5xl font-semibold tracking-tight text-white">
              OpenAI-Level Polish
            </h1>
            <p className="text-lg text-white/60">
              Buttery smooth animations powered by spring physics.
              <br />
              Every interaction feels natural and responsive.
            </p>
          </motion.div>

          {/* Demo buttons with stagger */}
          <motion.div
            className="mt-8 flex flex-wrap items-center justify-center gap-4"
            initial="initial"
            animate="animate"
            variants={ANIMATIONS.variants.staggerContainer}
          >
            <motion.div variants={ANIMATIONS.variants.staggerItem}>
              <OpenAIButton
                leftIcon={
                  <svg
                    className="h-4 w-4"
                    fill="none"
                    viewBox="0 0 24 24"
                    stroke="currentColor"
                  >
                    <path
                      strokeLinecap="round"
                      strokeLinejoin="round"
                      strokeWidth={2}
                      d="M13 10V3L4 14h7v7l9-11h-7z"
                    />
                  </svg>
                }
              >
                Get Started
              </OpenAIButton>
            </motion.div>
            <motion.div variants={ANIMATIONS.variants.staggerItem}>
              <OpenAIButton variant="secondary">Learn More</OpenAIButton>
            </motion.div>
            <motion.div variants={ANIMATIONS.variants.staggerItem}>
              <OpenAIButton variant="ghost">View Docs</OpenAIButton>
            </motion.div>
          </motion.div>
        </div>
      </motion.section>

      {/* Components Showcase */}
      <div className="container mx-auto max-w-6xl px-6 py-16">
        {/* Buttons Section */}
        <motion.section
          className="mb-16"
          initial={{ opacity: 0, y: 20 }}
          whileInView={{ opacity: 1, y: 0 }}
          viewport={{ once: true, margin: "-100px" }}
          transition={ANIMATIONS.transition.butter}
        >
          <h2 className="mb-6 text-2xl font-semibold text-white">Buttons</h2>
          <p className="mb-8 text-[0.875rem] text-white/60">
            Magnetic hover effect with spring physics. Try clicking and
            dragging.
          </p>

          <div className="space-y-8">
            {/* Primary Buttons */}
            <div>
              <h3 className="mb-4 text-xs uppercase tracking-wide text-white/50">
                Primary
              </h3>
              <div className="flex flex-wrap items-center gap-4">
                <OpenAIButton size="sm">Small</OpenAIButton>
                <OpenAIButton size="md">Medium</OpenAIButton>
                <OpenAIButton size="lg">Large</OpenAIButton>
                <OpenAIButton isLoading>Loading</OpenAIButton>
                <OpenAIButton
                  rightIcon={
                    <svg
                      className="h-4 w-4"
                      fill="none"
                      viewBox="0 0 24 24"
                      stroke="currentColor"
                    >
                      <path
                        strokeLinecap="round"
                        strokeLinejoin="round"
                        strokeWidth={2}
                        d="M9 5l7 7-7 7"
                      />
                    </svg>
                  }
                >
                  With Icon
                </OpenAIButton>
              </div>
            </div>

            {/* Secondary Buttons */}
            <div>
              <h3 className="mb-4 text-xs uppercase tracking-wide text-white/50">
                Secondary
              </h3>
              <div className="flex flex-wrap items-center gap-4">
                <OpenAIButton variant="secondary" size="sm">
                  Small
                </OpenAIButton>
                <OpenAIButton variant="secondary" size="md">
                  Medium
                </OpenAIButton>
                <OpenAIButton variant="secondary" size="lg">
                  Large
                </OpenAIButton>
              </div>
            </div>

            {/* Ghost Buttons */}
            <div>
              <h3 className="mb-4 text-xs uppercase tracking-wide text-white/50">
                Ghost
              </h3>
              <div className="flex flex-wrap items-center gap-4">
                <OpenAIButton variant="ghost" size="sm">
                  Small
                </OpenAIButton>
                <OpenAIButton variant="ghost" size="md">
                  Medium
                </OpenAIButton>
                <OpenAIButton variant="ghost" size="lg">
                  Large
                </OpenAIButton>
              </div>
            </div>
          </div>
        </motion.section>

        {/* Cards Section */}
        <motion.section
          className="mb-16"
          initial={{ opacity: 0, y: 20 }}
          whileInView={{ opacity: 1, y: 0 }}
          viewport={{ once: true, margin: "-100px" }}
          transition={ANIMATIONS.transition.butter}
        >
          <h2 className="mb-6 text-2xl font-semibold text-white">Cards</h2>
          <p className="mb-8 text-[0.875rem] text-white/60">
            Glass morphism with smooth hover effects. Try hovering over
            interactive cards.
          </p>

          <div className="grid gap-6 md:grid-cols-2 lg:grid-cols-3">
            {/* Default Card */}
            <OpenAICard>
              <OpenAICardHeader>
                <OpenAICardTitle>Default Card</OpenAICardTitle>
                <OpenAICardDescription>
                  Glass effect with backdrop blur
                </OpenAICardDescription>
              </OpenAICardHeader>
              <OpenAICardContent>
                <p className="text-[0.875rem] text-white/70">
                  This card uses a glass morphism effect with subtle animations.
                </p>
              </OpenAICardContent>
            </OpenAICard>

            {/* Elevated Card */}
            <OpenAICard variant="elevated">
              <OpenAICardHeader>
                <OpenAICardTitle>Elevated Card</OpenAICardTitle>
                <OpenAICardDescription>
                  Enhanced shadow and blur
                </OpenAICardDescription>
              </OpenAICardHeader>
              <OpenAICardContent>
                <p className="text-[0.875rem] text-white/70">
                  Slightly more prominent with stronger blur effect.
                </p>
              </OpenAICardContent>
            </OpenAICard>

            {/* Interactive Card */}
            <OpenAICard variant="interactive">
              <OpenAICardHeader>
                <OpenAICardTitle>Interactive Card</OpenAICardTitle>
                <OpenAICardDescription>
                  Hover for smooth lift effect
                </OpenAICardDescription>
              </OpenAICardHeader>
              <OpenAICardContent>
                <p className="text-[0.875rem] text-white/70">
                  Click or hover to see the buttery smooth animations.
                </p>
              </OpenAICardContent>
              <OpenAICardFooter>
                <OpenAIButton variant="secondary" size="sm">
                  Explore
                </OpenAIButton>
              </OpenAICardFooter>
            </OpenAICard>
          </div>
        </motion.section>

        {/* Inputs Section */}
        <motion.section
          className="mb-16"
          initial={{ opacity: 0, y: 20 }}
          whileInView={{ opacity: 1, y: 0 }}
          viewport={{ once: true, margin: "-100px" }}
          transition={ANIMATIONS.transition.butter}
        >
          <h2 className="mb-6 text-2xl font-semibold text-white">Inputs</h2>
          <p className="mb-8 text-[0.875rem] text-white/60">
            Smooth focus transitions with animated borders. Try tabbing through
            them.
          </p>

          <div className="grid max-w-2xl gap-6 md:grid-cols-2">
            <OpenAIInput
              label="Project Name"
              placeholder="Enter project name"
              helperText="Choose a memorable name"
            />

            <OpenAIInput
              label="Email"
              type="email"
              placeholder="you@example.com"
              leftIcon={
                <svg
                  className="h-4 w-4"
                  fill="none"
                  viewBox="0 0 24 24"
                  stroke="currentColor"
                >
                  <path
                    strokeLinecap="round"
                    strokeLinejoin="round"
                    strokeWidth={2}
                    d="M16 12a4 4 0 10-8 0 4 4 0 008 0zm0 0v1.5a2.5 2.5 0 005 0V12a9 9 0 10-9 9m4.5-1.206a8.959 8.959 0 01-4.5 1.207"
                  />
                </svg>
              }
            />

            <div className="md:col-span-2">
              <OpenAITextarea
                label="Description"
                placeholder="Tell us about your project..."
                rows={4}
                helperText="Be as detailed as you like"
              />
            </div>

            <OpenAIInput
              label="With Error"
              placeholder="Enter value"
              error="This field is required"
            />

            <OpenAIInput
              label="Search"
              placeholder="Search..."
              leftIcon={
                <svg
                  className="h-4 w-4"
                  fill="none"
                  viewBox="0 0 24 24"
                  stroke="currentColor"
                >
                  <path
                    strokeLinecap="round"
                    strokeLinejoin="round"
                    strokeWidth={2}
                    d="M21 21l-6-6m2-5a7 7 0 11-14 0 7 7 0 0114 0z"
                  />
                </svg>
              }
              rightIcon={
                <kbd className="rounded bg-white/10 px-1.5 py-0.5 text-[0.6875rem] text-white/60">
                  ⌘K
                </kbd>
              }
            />
          </div>
        </motion.section>

        {/* Animation Showcase */}
        <motion.section
          className="mb-16"
          initial={{ opacity: 0, y: 20 }}
          whileInView={{ opacity: 1, y: 0 }}
          viewport={{ once: true, margin: "-100px" }}
          transition={ANIMATIONS.transition.butter}
        >
          <h2 className="mb-6 text-2xl font-semibold text-white">
            Animation Principles
          </h2>
          <p className="mb-8 text-[0.875rem] text-white/60">
            Every animation uses spring physics for natural, buttery smooth
            motion.
          </p>

          <div className="grid gap-6 md:grid-cols-2">
            <OpenAICard>
              <OpenAICardHeader>
                <OpenAICardTitle>Spring Physics</OpenAICardTitle>
              </OpenAICardHeader>
              <OpenAICardContent>
                <ul className="space-y-2 text-[0.875rem] text-white/70">
                  <li>• Stiffness: 200 (butter smooth)</li>
                  <li>• Damping: 30 (natural settle)</li>
                  <li>• Mass: 0.8 (light and responsive)</li>
                </ul>
              </OpenAICardContent>
            </OpenAICard>

            <OpenAICard>
              <OpenAICardHeader>
                <OpenAICardTitle>Easing Curves</OpenAICardTitle>
              </OpenAICardHeader>
              <OpenAICardContent>
                <ul className="space-y-2 text-[0.875rem] text-white/70">
                  <li>• Butter: cubic-bezier(0.16, 1, 0.3, 1)</li>
                  <li>• Duration: 200-300ms</li>
                  <li>• No linear animations</li>
                </ul>
              </OpenAICardContent>
            </OpenAICard>
          </div>
        </motion.section>

        {/* Footer */}
        <motion.div
          className="border-t border-white/10 pt-8 text-center"
          initial={{ opacity: 0 }}
          whileInView={{ opacity: 1 }}
          viewport={{ once: true }}
          transition={{ ...ANIMATIONS.transition.butter, delay: 0.2 }}
        >
          <p className="text-sm text-white/40">
            Built with Framer Motion • Spring Physics • Geist Sans
          </p>
        </motion.div>
      </div>
    </div>
  );
}
