import { format } from "date-fns";
import {
  Search,
  TrendingUp,
  Users,
  Rocket,
  ExternalLink,
  Heart,
} from "lucide-react";
import { useEffect, useMemo, useState } from "react";
import { useNavigate } from "react-router-dom";

import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { firebaseDatabase } from "@/services/firebaseDatabase";
import localWorkspaceService from "@/services/localWorkspaceService";
import type { Workspace } from "@/types";

export default function PublicProjects() {
  const navigate = useNavigate();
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
          project.description
            ?.toLowerCase()
            .includes(searchQuery.toLowerCase()),
      ),
    [projects, searchQuery],
  );

  const pivotCount = useMemo(
    () =>
      projects.reduce((acc, project) => acc + (project.pivots?.length || 0), 0),
    [projects],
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
                void navigate("/signup");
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
                void navigate("/about");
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
                  ? "Adjust your filters or browse all projects to discover community workspaces."
                  : "Buffalo is full of builders. Publish your workspace and inspire the region."}
              </p>
              {!searchQuery && (
                <Button
                  onClick={() => {
                    void navigate("/signup");
                  }}
                  className="rounded-full px-4"
                >
                  <Rocket className="mr-2 h-4 w-4" />
                  Share your project
                </Button>
              )}
            </Card>
          ) : (
            <div className="grid gap-6 sm:grid-cols-2 xl:grid-cols-3">
              {filteredProjects.map((project) => (
                <Card
                  key={project.code}
                  variant="interactive"
                  className="group h-full"
                  onClick={() => {
                    void navigate(`/projects/${project.code}`);
                  }}
                >
                  <CardHeader className="space-y-3">
                    <div className="flex items-start justify-between gap-3">
                      <div>
                        <CardTitle className="text-lg text-foreground transition-colors group-hover:text-primary">
                          {project.projectName}
                        </CardTitle>
                        <CardDescription className="text-xs uppercase tracking-[0.28em] text-muted-foreground">
                          {project.code}
                        </CardDescription>
                      </div>
                      {project.publicLink && (
                        <ExternalLink className="h-4 w-4 text-muted-foreground transition-colors group-hover:text-primary" />
                      )}
                    </div>
                    <p className="line-clamp-3 text-sm text-muted-foreground">
                      {project.description ||
                        "A Buffalo entrepreneurial venture in motion."}
                    </p>
                  </CardHeader>
                  <CardContent className="space-y-4">
                    {project.pivots && project.pivots.length > 0 && (
                      <div className="flex items-center gap-2 text-sm text-muted-foreground">
                        <TrendingUp className="h-4 w-4 text-primary" />
                        {project.pivots.length} pivot
                        {project.pivots.length !== 1 ? "s" : ""} tracked
                      </div>
                    )}

                    <div className="flex flex-wrap gap-2">
                      <Badge
                        variant="secondary"
                        className="rounded-full bg-white/10 text-xs text-muted-foreground"
                      >
                        {project.stage
                          ? project.stage.toUpperCase()
                          : project.code}
                      </Badge>
                      {project.publicLink && (
                        <Badge
                          variant="outline"
                          className="rounded-full border-white/20 text-xs text-muted-foreground"
                        >
                          Live project
                        </Badge>
                      )}
                    </div>

                    <div className="border-t border-white/10 pt-4 text-xs text-muted-foreground">
                      Updated{" "}
                      {format(new Date(project.lastModified), "MMM d, yyyy")}
                    </div>
                  </CardContent>
                </Card>
              ))}
            </div>
          )}
        </div>
      </section>

      <section className="px-4 py-24 sm:px-6 lg:px-8">
        <div className="mx-auto max-w-4xl rounded-3xl border border-white/10 bg-white/[0.04] px-6 py-16 text-center backdrop-blur-xl sm:px-10">
          <span className="inline-flex items-center gap-2 rounded-full border border-white/10 bg-white/5 px-4 py-1 text-xs uppercase tracking-[0.28em] text-muted-foreground">
            Build in public
          </span>
          <h2 className="mt-6 font-display text-3xl text-foreground sm:text-4xl">
            Ship your next milestone with Buffalo cheering you on.
          </h2>
          <p className="mt-4 text-sm text-muted-foreground">
            Publish your workspace, tag collaborators, and show what Buffalo
            innovation looks like week after week.
          </p>
          <div className="mt-8 flex flex-col items-center gap-3 sm:flex-row sm:justify-center">
            <Button
              onClick={() => {
                void navigate("/signup");
              }}
              className="h-11 rounded-full px-6 text-sm font-semibold"
            >
              Start documenting
            </Button>
            <Button
              variant="ghost"
              onClick={() => {
                void navigate("/");
              }}
              className="h-11 rounded-full px-6 text-sm text-muted-foreground hover:text-foreground"
            >
              Back to home
            </Button>
          </div>
        </div>
      </section>
    </div>
  );
}
