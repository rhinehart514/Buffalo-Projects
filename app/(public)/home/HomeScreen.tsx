"use client";

import { Building2, Heart, Lightbulb, TrendingUp, Users } from "lucide-react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, useState } from "react";
import type { ElementType } from "react";

import { BuffaloHero } from "@/components/design-system/BuffaloHero";
import { FadeIn, StaggerContainer, StaggerItem } from "@/components/motion";
import { Skeleton } from "@/components/ui/Skeleton";
import { Badge } from "@/components/unified";
import { Button } from "@/components/unified";
import { Card, CardDescription, CardTitle } from "@/components/unified";
import { cn } from "@/lib/utils";
import { firebaseDatabase } from "@/services/firebaseDatabase";
import { headingStyles, bodyStyles } from "@/styles/typography";
import type { Workspace } from "@/types";

export function HomeScreen() {
  const router = useRouter();
  const [stats, setStats] = useState({
    projects: 0,
    pivots: 0,
    comments: 0,
    loading: true,
  });
  const [featuredProjects, setFeaturedProjects] = useState<Workspace[]>([]);
  const [loadingProjects, setLoadingProjects] = useState(true);

  useEffect(() => {
    async function loadData() {
      try {
        // Get public projects count and featured projects
        const { projects } = await firebaseDatabase.getPublicProjects({
          limit: 6,
          orderBy: "publishedAt",
          direction: "desc",
        });

        setFeaturedProjects(projects);
        setStats((prev) => ({ ...prev, projects: projects.length }));
        setLoadingProjects(false);

        // Calculate total pivots
        const totalPivots = projects.reduce(
          (sum: number, p: Workspace) => sum + (p.pivots?.length || 0),
          0,
        );
        setStats((prev) => ({
          ...prev,
          pivots: totalPivots,
          loading: false,
        }));
      } catch (error) {
        console.error("Failed to load homepage data:", error);
        setStats((prev) => ({ ...prev, loading: false }));
        setLoadingProjects(false);
      }
    }

    void loadData();
  }, []);

  return (
    <div className="min-h-screen">
      {/* Hero Section */}
      <BuffaloHero
        badge={{
          icon: <Building2 className="w-4 h-4" />,
          text: "Building in Buffalo",
        }}
        title="Build in public."
        subtitle="Get the support you need."
        description="Free workspace tools to develop your business model, document pivots, and share progress. Connect with Buffalo mentors who can help you win."
        primaryCTA={{
          text: "Start Building (Free)",
          onClick: () => router.push("/local"),
        }}
        secondaryCTA={{
          text: "Explore Projects",
          onClick: () => router.push("/projects"),
        }}
      />

      {/* Social Proof Stats */}
      <section className="py-16 px-6 border-y border-white/10 bg-gradient-to-b from-transparent to-black/20">
        <div className="max-w-7xl mx-auto">
          <StaggerContainer>
            <div className="grid grid-cols-1 md:grid-cols-3 gap-8">
              <StaggerItem>
                <StatCard
                  icon={Users}
                  value={stats.loading ? "..." : stats.projects.toString()}
                  label="Teams building in public"
                  sublabel={
                    stats.projects === 0
                      ? "Be the first to share your journey"
                      : "Join the community"
                  }
                />
              </StaggerItem>
              <StaggerItem>
                <StatCard
                  icon={TrendingUp}
                  value={stats.loading ? "..." : stats.pivots.toString()}
                  label="Documented course corrections"
                  sublabel="Learn from real pivots"
                />
              </StaggerItem>
              <StaggerItem>
                <StatCard
                  icon={Heart}
                  value={stats.loading ? "..." : stats.comments.toString()}
                  label="Signals of community support"
                  sublabel="Get feedback from mentors"
                />
              </StaggerItem>
            </div>
          </StaggerContainer>
        </div>
      </section>

      {/* Featured Projects */}
      <section className="py-24 px-6">
        <div className="max-w-7xl mx-auto">
          <FadeIn>
            <div className="text-center mb-16">
              <h2
                className={cn(
                  headingStyles({
                    level: "h2",
                    weight: "bold",
                    align: "center",
                  }),
                  "mb-4",
                )}
              >
                Buffalo builders shipping in public
              </h2>
              <p className={bodyStyles({ variant: "lead", align: "center" })}>
                Real projects, real progress, real feedback.{" "}
                {featuredProjects.length > 0
                  ? "Join them."
                  : "Be the first to share your journey."}
              </p>
            </div>
          </FadeIn>

          {loadingProjects ? (
            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
              {Array.from({ length: 6 }).map((_, i) => (
                <Card key={i} className="p-6">
                  <Skeleton className="h-6 w-3/4 mb-3" />
                  <Skeleton className="h-4 w-full mb-2" />
                  <Skeleton className="h-4 w-5/6" />
                </Card>
              ))}
            </div>
          ) : featuredProjects.length > 0 ? (
            <StaggerContainer>
              <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6 mb-12">
                {featuredProjects.map((project) => (
                  <StaggerItem key={project.code}>
                    <ProjectCard project={project} />
                  </StaggerItem>
                ))}
              </div>
            </StaggerContainer>
          ) : (
            <EmptyProjectsState />
          )}

          <div className="text-center">
            <Button
              variant="secondary"
              size="lg"
              onClick={() => router.push("/projects")}
            >
              {featuredProjects.length > 0
                ? "View all projects"
                : "Start the first project"}{" "}
              →
            </Button>
          </div>
        </div>
      </section>

      {/* How It Works */}
      <section className="py-24 px-6 bg-gradient-to-b from-black/20 to-transparent border-t border-white/10">
        <div className="max-w-7xl mx-auto">
          <FadeIn>
            <div className="text-center mb-16">
              <h2
                className={cn(
                  headingStyles({
                    level: "h2",
                    weight: "bold",
                    align: "center",
                  }),
                  "mb-4",
                )}
              >
                Ship faster with the right support
              </h2>
              <p
                className={cn(
                  bodyStyles({ variant: "lead", align: "center" }),
                  "max-w-3xl mx-auto",
                )}
              >
                No more working in isolation. Build your business model,
                document your journey, and get connected with Buffalo mentors
                who actually want to help.
              </p>
            </div>
          </FadeIn>

          <StaggerContainer>
            <div className="grid grid-cols-1 md:grid-cols-3 gap-12">
              <StaggerItem>
                <FeatureCard
                  step="1"
                  title="Start building"
                  description="Free workspace tools: Business Model Canvas, journal, pivot tracker. No credit card. No commitment. Just build."
                  icon={Lightbulb}
                />
              </StaggerItem>
              <StaggerItem>
                <FeatureCard
                  step="2"
                  title="Share progress"
                  description="Publish your project when ready. Show your pivots, learnings, and current asks. Build credibility through transparency."
                  icon={TrendingUp}
                />
              </StaggerItem>
              <StaggerItem>
                <FeatureCard
                  step="3"
                  title="Get support"
                  description="Buffalo mentors see your work and reach out. Get feedback, intros, and advice from people who've done it before."
                  icon={Users}
                />
              </StaggerItem>
            </div>
          </StaggerContainer>

          <div className="text-center mt-16">
            <Button
              variant="primary"
              size="lg"
              onClick={() => router.push("/local")}
              className="min-w-[240px]"
            >
              Start for free →
            </Button>
            <p className="mt-4 text-sm text-neutral-400">
              No sign-up required to try the workspace
            </p>
          </div>
        </div>
      </section>

      {/* Final CTA */}
      <section className="py-24 px-6">
        <div className="max-w-4xl mx-auto text-center">
          <FadeIn>
            <h2
              className={cn(
                headingStyles({ level: "h2", weight: "bold", align: "center" }),
                "mb-6",
              )}
            >
              Buffalo&apos;s entrepreneurial nerve center
            </h2>
            <p
              className={cn(
                bodyStyles({ variant: "lead", align: "center" }),
                "mb-12",
              )}
            >
              Join students, professors, and founders documenting their startup
              journey. Built in Buffalo, for Buffalo.
            </p>
            <div className="flex flex-col sm:flex-row justify-center items-center gap-4">
              <Button
                variant="primary"
                size="lg"
                onClick={() => router.push("/local")}
              >
                Start building →
              </Button>
              <Button
                variant="ghost"
                size="lg"
                onClick={() => router.push("/about")}
              >
                Learn more
              </Button>
            </div>
          </FadeIn>
        </div>
      </section>
    </div>
  );
}

// Supporting Components

function StatCard({
  icon: Icon,
  value,
  label,
  sublabel,
}: {
  icon: ElementType;
  value: string;
  label: string;
  sublabel: string;
}) {
  return (
    <div className="text-center">
      <div className="inline-flex items-center justify-center w-12 h-12 rounded-full bg-gradient-to-br from-orange-500/20 to-red-500/20 border border-orange-500/30 mb-4">
        <Icon className="w-6 h-6 text-orange-400" />
      </div>
      <div
        className={cn(headingStyles({ level: "h1", weight: "bold" }), "mb-2")}
      >
        {value}
      </div>
      <div className={cn(bodyStyles({ variant: "base" }), "mb-1")}>{label}</div>
      <div className="text-sm text-neutral-500">{sublabel}</div>
    </div>
  );
}

function ProjectCard({ project }: { project: Workspace }) {
  const stageColors = {
    idea: "bg-purple-500/20 text-purple-300 border-purple-500/30",
    building: "bg-blue-500/20 text-blue-300 border-blue-500/30",
    testing: "bg-orange-500/20 text-orange-300 border-orange-500/30",
    launching: "bg-green-500/20 text-green-300 border-green-500/30",
  };

  const stage = project.stage || "idea";

  return (
    <Link href={`/p/${project.slug || project.code}`}>
      <Card className="group h-full p-6 hover:border-orange-500/50 transition-all duration-300 hover:shadow-lg hover:shadow-orange-500/10 hover:scale-[1.02]">
        <div className="flex items-start justify-between mb-3">
          <Badge
            className={cn(
              "text-xs px-2 py-1",
              stageColors[stage as keyof typeof stageColors],
            )}
          >
            {stage.charAt(0).toUpperCase() + stage.slice(1)}
          </Badge>
          {project.buffaloAffiliated && (
            <Badge className="text-xs px-2 py-1 bg-orange-500/20 text-orange-300 border-orange-500/30">
              Buffalo
            </Badge>
          )}
        </div>

        <CardTitle className="mb-2 group-hover:text-orange-400 transition-colors">
          {project.projectName || "Untitled Project"}
        </CardTitle>

        <CardDescription className="line-clamp-3 mb-4">
          {project.oneLiner ||
            project.description ||
            "Building something new..."}
        </CardDescription>

        {project.tags && project.tags.length > 0 && (
          <div className="flex flex-wrap gap-2">
            {project.tags.slice(0, 3).map((tag) => (
              <span
                key={tag}
                className="text-xs px-2 py-1 rounded bg-neutral-800 text-neutral-400"
              >
                {tag}
              </span>
            ))}
          </div>
        )}
      </Card>
    </Link>
  );
}

function EmptyProjectsState() {
  const router = useRouter();

  return (
    <div className="text-center py-16">
      <div className="inline-flex items-center justify-center w-16 h-16 rounded-full bg-gradient-to-br from-orange-500/20 to-red-500/20 border border-orange-500/30 mb-6">
        <Users className="w-8 h-8 text-orange-400" />
      </div>
      <h3
        className={cn(headingStyles({ level: "h3", align: "center" }), "mb-3")}
      >
        Be the first Buffalo builder
      </h3>
      <p
        className={cn(
          bodyStyles({ variant: "base", align: "center" }),
          "mb-8 max-w-lg mx-auto",
        )}
      >
        Start your project today. Document your journey. Show other
        entrepreneurs that building in public works.
      </p>
      <Button variant="primary" size="lg" onClick={() => router.push("/local")}>
        Share your project →
      </Button>
    </div>
  );
}

function FeatureCard({
  step,
  title,
  description,
  icon: Icon,
}: {
  step: string;
  title: string;
  description: string;
  icon: ElementType;
}) {
  return (
    <div className="text-center">
      <div className="inline-flex items-center justify-center w-16 h-16 rounded-full bg-gradient-to-br from-orange-500/20 to-red-500/20 border border-orange-500/30 mb-6 relative">
        <Icon className="w-8 h-8 text-orange-400" />
        <div className="absolute -top-2 -right-2 w-8 h-8 rounded-full bg-orange-500 text-black text-sm font-bold flex items-center justify-center">
          {step}
        </div>
      </div>
      <h3
        className={cn(headingStyles({ level: "h3", align: "center" }), "mb-3")}
      >
        {title}
      </h3>
      <p className={bodyStyles({ variant: "base", align: "center" })}>
        {description}
      </p>
    </div>
  );
}
