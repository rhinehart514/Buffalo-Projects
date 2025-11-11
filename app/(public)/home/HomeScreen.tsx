"use client";

import { useRouter } from "next/navigation";
import { Suspense } from "react";

import { BuffaloHero } from "@/components/design-system/BuffaloHero";
import { GridPattern, NoiseTexture } from "@/components/graphics";
import { FeaturedProjects } from "@/components/landing/FeaturedProjects";
import { ParallaxHero } from "@/components/landing/ParallaxHero";
import { FeaturedProjectsSkeleton } from "@/components/landing/ProjectCardSkeleton";
import { TwentySixTeaserSection } from "@/components/landing/TwentySixTeaserSection";
import { ScrollReveal } from "@/components/motion";
import { Button } from "@/components/unified";
import { cn } from "@/lib/utils";
import { headingStyles, bodyStyles } from "@/styles/typography";

export function HomeScreen() {
  const router = useRouter();

  return (
    <div className="min-h-screen relative">
      {/* Subtle grid pattern background */}
      <GridPattern className="text-white" spacing={32} opacity={0.015} />

      {/* Noise texture overlay */}
      <NoiseTexture opacity={0.012} />

      {/* Hero Section with Parallax */}
      <ParallaxHero strength={0.1} fadeOnScroll={false}>
        <BuffaloHero
          title="We're building. Together."
          description="We built the tools we needed. Canvas. Evidence. Pivot tracking. No permission required—just start building with us."
          primaryCTA={{
            text: "Get Building",
            onClick: () => router.push("/local"),
          }}
          secondaryCTA={{
            text: "See what we're building",
            onClick: () => router.push("/projects"),
          }}
        />
      </ParallaxHero>

      {/* What's Available NOW */}
      <section className="py-20 md:py-32 px-6 md:px-8 border-t border-white/5">
        <div className="max-w-6xl mx-auto">
          <ScrollReveal>
            <div className="text-center mb-16 md:mb-20 max-w-3xl mx-auto">
              <h2
                className={cn(
                  headingStyles({
                    level: "h2",
                    weight: "medium",
                    align: "center",
                  }),
                  "text-neutral-200 mb-4",
                )}
              >
                Build your project. Make it public.
              </h2>
              <p
                className={cn(
                  bodyStyles({ variant: "lead", align: "center" }),
                  "text-neutral-400",
                )}
              >
                Document your work today. When the gallery launches, you&apos;ll
                be ready to share.
              </p>
            </div>
          </ScrollReveal>

          <div className="grid grid-cols-1 md:grid-cols-3 gap-8 md:gap-12">
            <ScrollReveal delay={0}>
              <PublishJourneyCard
                title="Document your work"
                description="Canvas. Evidence. Pivot history. Build your project story as you go."
              />
            </ScrollReveal>
            <ScrollReveal delay={0.1}>
              <PublishJourneyCard
                title="Mark it public"
                description="When you're ready, mark your project for the gallery. It stays private until launch."
              />
            </ScrollReveal>
            <ScrollReveal delay={0.2}>
              <PublishJourneyCard
                title="Gallery coming soon"
                description="Public projects will go live with the '26 program. Get your work ready now."
              />
            </ScrollReveal>
          </div>
        </div>
      </section>

      {/* '26 Mystery Teaser */}
      <TwentySixTeaserSection />

      {/* Featured Projects */}
      <section className="py-20 md:py-32 px-6 md:px-8">
        <div className="max-w-7xl mx-auto">
          <ScrollReveal>
            <div className="text-center mb-16 md:mb-20">
              <h2
                className={cn(
                  headingStyles({
                    level: "h2",
                    weight: "medium",
                    align: "center",
                  }),
                  "text-neutral-200",
                )}
              >
                What we&apos;re building
              </h2>
            </div>
          </ScrollReveal>

          <Suspense fallback={<FeaturedProjectsSkeleton />}>
            <FeaturedProjects />
          </Suspense>
        </div>
      </section>

      {/* How It Works - Community Loop */}
      <section className="py-20 md:py-32 px-6 md:px-8 border-t border-white/5">
        <div className="max-w-6xl mx-auto">
          <div className="grid grid-cols-1 md:grid-cols-3 gap-12 md:gap-16">
            <ScrollReveal delay={0}>
              <FeatureCard
                title="We build"
                description="Canvas. Evidence. Pivot tracking. Start building without asking permission."
              />
            </ScrollReveal>
            <ScrollReveal delay={0.1}>
              <FeatureCard
                title="We publish"
                description="Share your projects when you're ready. Own your story, on your terms."
              />
            </ScrollReveal>
            <ScrollReveal delay={0.2}>
              <FeatureCard
                title="We grow together"
                description="Every project we build makes Buffalo's builder community stronger."
              />
            </ScrollReveal>
          </div>
        </div>
      </section>

      {/* Final CTA */}
      <section className="py-32 md:py-40 px-6 md:px-8 border-t border-white/5">
        <ScrollReveal>
          <div className="max-w-3xl mx-auto text-center space-y-10 md:space-y-12">
            <h2
              className={cn(
                headingStyles({
                  level: "h2",
                  weight: "medium",
                  align: "center",
                }),
                "text-neutral-200",
              )}
            >
              Start building with us
            </h2>
            <div className="flex flex-col items-center gap-4">
              <Button
                variant="primary"
                size="lg"
                onClick={() => router.push("/local")}
                className="h-14 px-12 text-base"
              >
                Get Building
              </Button>
              <p
                className={cn(
                  bodyStyles({ variant: "caption", align: "center" }),
                  "text-neutral-500",
                )}
              >
                No sign-up needed to start
              </p>
            </div>
          </div>
        </ScrollReveal>
      </section>
    </div>
  );
}

// Supporting Components

function PublishJourneyCard({
  title,
  description,
}: {
  title: string;
  description: string;
}) {
  return (
    <div
      className="relative rounded-3xl border border-white/[0.06]
                 bg-gradient-to-b from-white/[0.02] to-transparent
                 backdrop-blur-sm
                 p-8 md:p-10
                 shadow-[0_8px_32px_rgba(0,0,0,0.1)]
                 transition-all duration-500
                 hover:border-white/[0.12]
                 hover:shadow-[0_8px_32px_rgba(0,0,0,0.2)]
                 hover:scale-[1.02]
                 cursor-default
                 group"
    >
      {/* Title */}
      <h3
        className={cn(
          headingStyles({ level: "h3" }),
          "mb-4 text-neutral-200 transition-colors group-hover:text-white",
        )}
      >
        {title}
      </h3>

      {/* Description */}
      <p
        className={cn(
          bodyStyles({ variant: "base" }),
          "text-neutral-400 leading-relaxed transition-colors group-hover:text-neutral-300",
        )}
      >
        {description}
      </p>
    </div>
  );
}

function FeatureCard({
  title,
  description,
}: {
  title: string;
  description: string;
}) {
  return (
    <div className="text-center group cursor-default">
      <h3
        className={cn(
          headingStyles({ level: "h3", align: "center" }),
          "mb-3 text-neutral-200 transition-colors group-hover:text-white relative inline-block",
        )}
      >
        {title}
        <span className="absolute bottom-0 left-0 w-0 h-[2px] bg-blue-500 transition-all duration-300 group-hover:w-full" />
      </h3>
      <p
        className={cn(
          bodyStyles({ variant: "base", align: "center" }),
          "text-neutral-500 transition-colors group-hover:text-neutral-400",
        )}
      >
        {description}
      </p>
    </div>
  );
}
