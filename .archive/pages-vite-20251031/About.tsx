import { ArrowRight, Compass, Users, Globe, Brain } from "lucide-react";
import { useNavigate } from "react-router-dom";

import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";

const values = [
  {
    icon: <Users className="h-5 w-5 text-primary" />,
    title: "Community first",
    description:
      "We’re building a platform where Buffalo founders can share context, celebrate progress, and learn together.",
  },
  {
    icon: <Brain className="h-5 w-5 text-primary" />,
    title: "Learning through pivots",
    description:
      "Every experiment and pivot is documented so you can understand your trajectory and tell a better story.",
  },
  {
    icon: <Compass className="h-5 w-5 text-primary" />,
    title: "Transparent trajectories",
    description:
      "Share your workspace publicly or keep it private—control how your journey is surfaced to collaborators.",
  },
  {
    icon: <Globe className="h-5 w-5 text-primary" />,
    title: "Buffalo to the world",
    description:
      "Built in Western New York, ready for any founder who believes in open, AI-powered entrepreneurship.",
  },
];

export default function About() {
  const navigate = useNavigate();

  return (
    <div className="bg-background text-foreground">
      <section className="relative overflow-hidden border-b border-white/10">
        <div
          className="pointer-events-none absolute inset-0 bg-hero-grid opacity-60"
          aria-hidden
        />
        <div className="pointer-events-none absolute left-[45%] top-[15%] h-72 w-72 -translate-x-1/2 rounded-full bg-primary/30 blur-[150px]" />

        <div className="relative mx-auto flex max-w-6xl flex-col gap-6 px-4 pt-28 pb-20 sm:px-6 lg:px-8">
          <span className="inline-flex w-fit items-center gap-2 rounded-full border border-white/10 bg-white/5 px-4 py-1 text-xs uppercase tracking-[0.28em] text-muted-foreground">
            About Buffalo Projects
          </span>
          <h1 className="font-display text-4xl leading-snug sm:text-5xl md:text-6xl">
            A home for Buffalo&apos;s founders to document, share, and ship
            ideas.
          </h1>
          <p className="max-w-3xl text-base text-muted-foreground sm:text-lg">
            Buffalo Projects unifies canvases, pivots, and public updates so
            students, professors, and founders can move from classroom discovery
            to real launches—powered by AI insights and an ecosystem that loves
            to build.
          </p>
          <div className="flex flex-col gap-3 sm:flex-row sm:items-center">
            <Button
              onClick={() => {
                void navigate("/signup");
              }}
              className="h-12 rounded-full px-6 text-sm font-semibold"
            >
              Join the community
              <ArrowRight className="ml-2 h-4 w-4" />
            </Button>
            <Button
              variant="ghost"
              onClick={() => {
                void navigate("/projects");
              }}
              className="h-12 rounded-full px-6 text-sm text-muted-foreground hover:text-foreground"
            >
              Explore live workspaces
            </Button>
          </div>
        </div>
      </section>

      <section className="border-b border-white/10">
        <div className="mx-auto max-w-6xl px-4 py-24 sm:px-6 lg:px-8">
          <div className="grid gap-10 lg:grid-cols-[1.1fr_0.9fr]">
            <Card variant="light" className="space-y-6">
              <CardHeader className="space-y-3 pb-0">
                <CardTitle className="text-3xl text-foreground">
                  Built by Buffalo, for Buffalo.
                </CardTitle>
              </CardHeader>
              <CardContent className="space-y-4 text-sm text-muted-foreground leading-relaxed">
                <p>
                  Buffalo Projects started inside the University at Buffalo as a
                  way to help student founders keep momentum between pitch
                  events, studio classes, and investor meetings.
                </p>
                <p>
                  The platform has since evolved into a full-stack operating
                  system: AI recommendations, pivot tracking, document storage,
                  and a public profile that showcases your journey to the
                  community.
                </p>
                <p>
                  We believe Western New York entrepreneurs deserve the same
                  polished, AI-native tooling that you’d find in any coastal
                  hub. Buffalo Projects delivers that—while staying true to the
                  grit and collaboration the region is known for.
                </p>
              </CardContent>
            </Card>

            <Card variant="light" className="space-y-6">
              <CardHeader className="space-y-2 pb-0">
                <CardTitle className="text-3xl text-foreground">
                  Why we exist
                </CardTitle>
              </CardHeader>
              <CardContent className="space-y-4 text-sm text-muted-foreground leading-relaxed">
                <p>
                  Traditional project management tools weren’t designed for the
                  messy, experimental nature of early-stage
                  entrepreneurship—especially in an academic setting.
                </p>
                <p>
                  Buffalo Projects combines workspace persistence, AI-assisted
                  structure, and community publishing into a single product.
                  Your ideas never get lost in spreadsheets or slides again.
                </p>
                <p>
                  Professors, mentors, and partners can follow along, offer
                  feedback, and celebrate your wins in real-time.
                </p>
              </CardContent>
            </Card>
          </div>
        </div>
      </section>

      <section className="border-b border-white/10">
        <div className="mx-auto max-w-6xl px-4 py-24 sm:px-6 lg:px-8">
          <div className="grid gap-6 sm:grid-cols-2">
            {values.map((value) => (
              <Card key={value.title} variant="light" className="space-y-4">
                <CardHeader className="flex flex-row items-center gap-4 pb-4">
                  <span className="flex h-11 w-11 items-center justify-center rounded-2xl bg-primary/10">
                    {value.icon}
                  </span>
                  <CardTitle className="text-lg text-foreground">
                    {value.title}
                  </CardTitle>
                </CardHeader>
                <CardContent>
                  <p className="text-sm leading-relaxed text-muted-foreground">
                    {value.description}
                  </p>
                </CardContent>
              </Card>
            ))}
          </div>
        </div>
      </section>

      <section className="border-b border-white/10">
        <div className="mx-auto max-w-6xl px-4 py-24 sm:px-6 lg:px-8">
          <Card
            variant="light"
            className="relative overflow-hidden border border-white/10 bg-frost"
          >
            <div className="pointer-events-none absolute -left-20 top-[-40px] h-64 w-64 rounded-full bg-primary/20 blur-[140px]" />
            <div className="pointer-events-none absolute right-[-10%] bottom-[-30%] h-72 w-72 rounded-full bg-blue-400/20 blur-[140px]" />
            <CardContent className="relative space-y-6 text-sm leading-relaxed text-muted-foreground">
              <h2 className="font-display text-3xl text-foreground">
                Our Buffalo promise
              </h2>
              <p>
                Buffalo Projects will always center accessibility, transparency,
                and community-driven features. We actively partner with campus
                programs, local incubators, and regional investors to ensure
                your workspace connects you to the right opportunities.
              </p>
              <p>
                The platform is free for students and early founders. Premium
                features help universities and organizations onboard cohorts,
                track progress, and deliver high-touch support.
              </p>
              <p>
                No ads. No data reselling. Just focused tools for people
                building the next generation of Buffalo startups.
              </p>
            </CardContent>
          </Card>
        </div>
      </section>

      <section className="px-4 py-24 sm:px-6 lg:px-8">
        <div className="mx-auto max-w-4xl overflow-hidden rounded-3xl border border-white/10 bg-white/[0.04] px-6 py-16 text-center backdrop-blur-xl sm:px-10">
          <span className="inline-flex items-center gap-2 rounded-full border border-white/10 bg-white/5 px-4 py-1 text-xs uppercase tracking-[0.28em] text-muted-foreground">
            Ready when you are
          </span>
          <h2 className="mt-6 font-display text-3xl text-foreground sm:text-4xl">
            Let&apos;s build something Buffalo can rally around.
          </h2>
          <p className="mt-4 text-sm text-muted-foreground">
            Create a workspace, invite collaborators, and share your journey.
            Buffalo Projects is the operating system for Western New York
            entrepreneurship—and we’re just getting started.
          </p>
          <div className="mt-10 flex flex-col gap-3 sm:flex-row sm:justify-center">
            <Button
              onClick={() => {
                void navigate("/signup");
              }}
              className="h-11 rounded-full px-6 text-sm font-semibold"
            >
              Start a workspace
            </Button>
            <Button
              variant="ghost"
              onClick={() => {
                void navigate("/resources");
              }}
              className="h-11 rounded-full px-6 text-sm text-muted-foreground hover:text-foreground"
            >
              Visit resource hub
            </Button>
          </div>
        </div>
      </section>
    </div>
  );
}
