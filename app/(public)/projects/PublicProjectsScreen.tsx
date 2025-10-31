"use client";

import { format } from "date-fns";
import {
  ExternalLink,
  Heart,
  Rocket,
  Search,
  TrendingUp,
  Users,
} from "lucide-react";
import { useRouter } from "next/navigation";
import { useEffect, useMemo, useState } from "react";

import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import {
  Card,
  CardContent,
  CardDescription,
  CardTitle,
} from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { firebaseDatabase } from "@/services/firebaseDatabase";
import { localWorkspaceService } from "@/services/localWorkspaceService";
import type { Workspace } from "@/types";

export function PublicProjectsScreen() {
  const router = useRouter();
  const [projects, setProjects] = useState<Workspace[]>([]);
  const [searchQuery, setSearchQuery] = useState("");
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    void loadPublicProjects();
  }, []);

  const loadPublicProjects = async () => {
    try {
      setLoading(true);
      const publicProjects = await firebaseDatabase.getPublicWorkspaces(50);
      if (publicProjects.length === 0) {
        const localProjects = localWorkspaceService
          .getWorkspaces()
          .filter((workspace) => workspace.isPublic)
          .slice(0, 50);
        setProjects(localProjects);
      } else {
        setProjects(publicProjects);
      }
    } finally {
      setLoading(false);
    }
  };

  const filteredProjects = useMemo(
    () =>
      projects.filter(
        (project) =>
          project.projectName
            .toLowerCase()
            .includes(searchQuery.toLowerCase()) ||
          project.description?.toLowerCase().includes(searchQuery.toLowerCase())
      ),
    [projects, searchQuery]
  );

  const pivotCount = useMemo(
    () =>
      projects.reduce((acc, project) => acc + (project.pivots?.length || 0), 0),
    [projects]
  );

  return (
    <div className="bg-background text-foreground">
      <section className="relative overflow-hidden border-b border-white/10">
        <div
          className="pointer-events-none absolute inset-0 bg-hero-grid opacity-60"
          aria-hidden
        />
        <div className="pointer-events-none absolute left-1/2 top-[18%] h-72 w-72 -translate-x-1/2 rounded-full bg-primary/35 blur-[150px]" />

        <div className="relative mx-auto flex max-w-6xl flex-col items-center gap-6 px-4 pt-28 pb-20 text-center sm:px-6 lg:px-8">
          <span className="text-5xl">🦬</span>
          <span className="inline-flex items-center gap-2 rounded-full border border-white/10 bg-white/5 px-4 py-1 text-xs uppercase tracking-[0.28em] text-muted-foreground">
            Buffalo community showcase
          </span>
          <h1 className="font-display text-4xl leading-tight sm:text-5xl">
            Track Buffalo&apos;s builders in public.
          </h1>
          <p className="max-w-3xl text-base text-muted-foreground sm:text-lg">
            Discover student ventures, community startups, and teams documenting
            every pivot. Buffalo Projects lets you follow their journey, learn
            what&apos;s working, and ship alongside them.
          </p>
          <div className="flex flex-col items-center gap-3 sm:flex-row">
            <Button
              size="lg"
              onClick={() => {
                router.push("/signup");
              }}
              className="h-12 rounded-full px-6 text-sm font-semibold"
            >
              <Rocket className="mr-2 h-4 w-4" />
              Share your project
            </Button>
            <Button
              size="lg"
              variant="ghost"
              onClick={() => {
                router.push("/about");
              }}
              className="h-12 rounded-full px-6 text-sm text-muted-foreground hover:text-foreground"
            >
              Learn about the community
            </Button>
          </div>
        </div>
      </section>

      <section className="border-b border-white/10">
        <div className="mx-auto max-w-6xl px-4 py-12 sm:px-6 lg:px-8">
          <div className="grid gap-4 sm:grid-cols-3">
            <Card
              variant="light"
              className="rounded-3xl border-white/10 bg-white/5 text-center"
            >
              <CardContent className="space-y-2 py-6">
                <Users className="mx-auto h-6 w-6 text-primary" />
                <p className="font-display text-2xl text-foreground">
                  {projects.length}
                </p>
                <p className="text-xs uppercase tracking-[0.28em] text-muted-foreground">
                  Projects shared
                </p>
              </CardContent>
            </Card>
            <Card
              variant="light"
              className="rounded-3xl border-white/10 bg-white/5 text-center"
            >
              <CardContent className="space-y-2 py-6">
                <TrendingUp className="mx-auto h-6 w-6 text-primary" />
                <p className="font-display text-2xl text-foreground">
                  {pivotCount}
                </p>
                <p className="text-xs uppercase tracking-[0.28em] text-muted-foreground">
                  Pivots logged
                </p>
              </CardContent>
            </Card>
            <Card
              variant="light"
              className="rounded-3xl border-white/10 bg-white/5 text-center"
            >
              <CardContent className="space-y-2 py-6">
                <Heart className="mx-auto h-6 w-6 text-primary" />
                <p className="font-display text-2xl text-foreground">100%</p>
                <p className="text-xs uppercase tracking-[0.28em] text-muted-foreground">
                  Buffalo grit
                </p>
              </CardContent>
            </Card>
          </div>
        </div>
      </section>

      <section className="border-b border-white/10">
        <div className="mx-auto max-w-6xl px-4 py-16 sm:px-6 lg:px-8">
          <div className="mb-8">
            <div className="relative">
              <Search className="pointer-events-none absolute left-5 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
              <Input
                type="text"
                placeholder="Search Buffalo projects…"
                value={searchQuery}
                onChange={(event) => setSearchQuery(event.target.value)}
                aria-label="Search projects"
                className="h-12 rounded-full pl-12 text-sm"
              />
            </div>
          </div>

          {loading ? (
            <Card
              variant="light"
              className="flex items-center justify-center py-16 text-muted-foreground"
            >
              Loading projects…
            </Card>
          ) : filteredProjects.length === 0 ? (
            <Card
              variant="light"
              className="flex flex-col items-center gap-4 py-16 text-center"
            >
              <Rocket className="h-10 w-10 text-primary" />
              <p className="font-display text-2xl text-foreground">
                {searchQuery ? "No projects found." : "Be the first to share."}
              </p>
              <p className="max-w-md text-sm text-muted-foreground">
                {searchQuery
                  ? "Try another keyword or filter."
                  : "Publish your build log and join Buffalo’s builders in public."}
              </p>
              <Button
                size="sm"
                onClick={() => {
                  router.push("/signup");
                }}
                className="rounded-full px-4 text-xs uppercase tracking-[0.24em]"
              >
                Get started
              </Button>
            </Card>
          ) : (
            <div className="grid gap-6 sm:grid-cols-2 lg:grid-cols-3">
              {filteredProjects.map((project) => (
                <Card
                  key={project.code}
                  variant="light"
                  className="group flex h-full flex-col justify-between rounded-3xl border-white/10 bg-white/5 p-6 transition hover:border-primary/60 hover:bg-white/10"
                >
                  <div className="space-y-3">
                    <div className="flex items-center gap-3 text-xs text-muted-foreground">
                      {project.stage && (
                        <Badge
                          variant="secondary"
                          className="rounded-full bg-white/10 text-xs text-muted-foreground"
                        >
                          Stage: {project.stage}
                        </Badge>
                      )}
                      <span>
                        Updated{" "}
                        {format(
                          new Date(project.lastModified ?? project.createdAt),
                          "MMM d, yyyy"
                        )}
                      </span>
                    </div>
                    <CardTitle className="font-display text-xl text-foreground">
                      {project.projectName}
                    </CardTitle>
                    <CardDescription className="line-clamp-3 text-sm text-muted-foreground">
                      {project.description ||
                        project.projectDescription ||
                        "Buffalo-based builder documenting their journey in public."}
                    </CardDescription>
                  </div>
                  <div className="mt-6 flex flex-wrap items-center justify-between gap-3">
                    <Button
                      size="sm"
                      className="rounded-full px-4 text-xs uppercase tracking-[0.24em]"
                      onClick={() => {
                        router.push(`/p/${project.code}`);
                      }}
                    >
                      View project
                    </Button>
                    {project.publicLink && (
                      <Button
                        size="sm"
                        variant="ghost"
                        className="text-muted-foreground hover:text-foreground"
                        onClick={() => {
                          window.open(project.publicLink ?? "", "_blank");
                        }}
                      >
                        <ExternalLink className="mr-2 h-4 w-4" />
                        External link
                      </Button>
                    )}
                  </div>
                </Card>
              ))}
            </div>
          )}
        </div>
      </section>
    </div>
  );
}
