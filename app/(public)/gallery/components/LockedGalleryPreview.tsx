"use client";

import { m } from "framer-motion";
import { Lock, Rocket, TrendingUp, Users } from "lucide-react";
import { useRouter } from "next/navigation";
import { useEffect, useState } from "react";

import { Button } from "@/components/unified";
import { cn } from "@/lib/utils";
import { galleryAccessService } from "@/services/galleryAccessService";
import type { GalleryAccessStatus } from "@/services/galleryAccessService";
import { headingStyles, bodyStyles } from "@/styles/typography";

export function LockedGalleryPreview() {
  const router = useRouter();
  const [status, setStatus] = useState<GalleryAccessStatus | null>(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    const loadStatus = async () => {
      try {
        const accessStatus = await galleryAccessService.checkAccess(false);
        setStatus(accessStatus);
      } catch (error) {
        console.error("Failed to load gallery status:", error);
      } finally {
        setLoading(false);
      }
    };

    void loadStatus();

    // Refresh status every 30 seconds
    const interval = setInterval(() => {
      void loadStatus();
    }, 30000);

    return () => clearInterval(interval);
  }, []);

  if (loading || !status) {
    return (
      <div className="min-h-screen flex items-center justify-center">
        <div className="text-center">
          <div className="inline-flex items-center justify-center w-16 h-16 rounded-full bg-gradient-to-br from-blue-500/20 to-blue-600/20 border border-blue-500/30 mb-4 animate-pulse">
            <Rocket className="w-8 h-8 text-blue-400" />
          </div>
          <p className="text-sm text-muted-foreground">
            Loading gallery status...
          </p>
        </div>
      </div>
    );
  }

  const { projectCount, threshold, percentComplete } = status;
  const projectsRemaining = Math.max(0, threshold - projectCount);

  return (
    <div className="min-h-screen flex items-center justify-center px-6 py-32">
      {/* Background Elements */}
      <div className="absolute inset-0 overflow-hidden pointer-events-none">
        <div className="absolute top-1/4 left-1/4 w-96 h-96 bg-gradient-to-br from-blue-500/10 to-cyan-500/10 rounded-full blur-3xl animate-pulse" />
        <div className="absolute bottom-1/4 right-1/4 w-96 h-96 bg-gradient-to-br from-blue-600/10 to-purple-500/10 rounded-full blur-3xl animate-pulse" />
      </div>

      <m.div
        initial={{ opacity: 0, y: 20 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ duration: 0.6 }}
        className="max-w-3xl mx-auto text-center relative z-10"
      >
        {/* Lock Icon */}
        <div className="inline-flex items-center justify-center w-20 h-20 rounded-full bg-gradient-to-br from-blue-500/20 to-blue-600/20 border border-blue-500/30 mb-8">
          <Lock className="w-10 h-10 text-blue-400" />
        </div>

        {/* Heading */}
        <h1
          className={cn(
            headingStyles({ level: "hero", weight: "bold", align: "center" }),
            "mb-6",
          )}
        >
          Gallery Opening Soon
          <br />
          <span className="bg-gradient-to-r from-blue-400 via-blue-500 to-purple-500 bg-clip-text text-transparent">
            {projectCount}/{threshold} Projects
          </span>
        </h1>

        {/* Progress Bar */}
        <div className="max-w-xl mx-auto mb-8">
          <div className="relative h-4 rounded-full bg-white/10 overflow-hidden">
            <m.div
              initial={{ width: 0 }}
              animate={{ width: `${percentComplete}%` }}
              transition={{ duration: 1, ease: "easeOut" }}
              className="absolute inset-y-0 left-0 bg-gradient-to-r from-blue-500 to-blue-600 rounded-full"
            />
            <div className="absolute inset-0 flex items-center justify-center">
              <span className="text-xs font-bold text-white drop-shadow-lg">
                {percentComplete}% Complete
              </span>
            </div>
          </div>
          <p className="mt-2 text-sm text-muted-foreground">
            {projectsRemaining === 0
              ? "Opening now..."
              : `${projectsRemaining} more ${projectsRemaining === 1 ? "project" : "projects"} until launch`}
          </p>
        </div>

        {/* Description */}
        <p
          className={cn(
            bodyStyles({ variant: "lead", align: "center" }),
            "mb-4 max-w-2xl mx-auto",
          )}
        >
          The Buffalo Projects gallery will automatically open when we reach{" "}
          {threshold} published projects.
        </p>

        <p
          className={cn(
            bodyStyles({ variant: "base", align: "center" }),
            "mb-12 text-muted-foreground max-w-xl mx-auto",
          )}
        >
          Sign up now to get instant access to the gallery and start publishing
          your projects today.
        </p>

        {/* CTA Buttons */}
        <div className="flex flex-col sm:flex-row justify-center items-center gap-4 mb-16">
          <Button
            variant="primary"
            size="lg"
            onClick={() => router.push("/join?redirect=/gallery")}
            className="w-full sm:w-auto"
          >
            <Users className="mr-2 h-4 w-4" />
            Sign Up for Instant Access
          </Button>
          <Button
            variant="ghost"
            size="lg"
            onClick={() => router.push("/signup")}
            className="w-full sm:w-auto"
          >
            Get Started →
          </Button>
        </div>

        {/* Stats Cards */}
        <div className="grid grid-cols-1 sm:grid-cols-3 gap-4 max-w-2xl mx-auto">
          <m.div
            initial={{ opacity: 0, y: 20 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ delay: 0.2 }}
            className="p-6 rounded-lg border border-blue-500/20 bg-blue-500/5 backdrop-blur-sm"
          >
            <div className="flex items-center justify-center gap-2 mb-2">
              <TrendingUp className="h-5 w-5 text-blue-400" />
              <span className="text-2xl font-bold text-foreground">
                {projectCount}
              </span>
            </div>
            <p className="text-sm text-muted-foreground">
              Projects Ready
            </p>
          </m.div>

          <m.div
            initial={{ opacity: 0, y: 20 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ delay: 0.3 }}
            className="p-6 rounded-lg border border-purple-500/20 bg-purple-500/5 backdrop-blur-sm"
          >
            <div className="flex items-center justify-center gap-2 mb-2">
              <Rocket className="h-5 w-5 text-purple-400" />
              <span className="text-2xl font-bold text-foreground">
                {percentComplete}%
              </span>
            </div>
            <p className="text-sm text-muted-foreground">
              Progress to Launch
            </p>
          </m.div>

          <m.div
            initial={{ opacity: 0, y: 20 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ delay: 0.4 }}
            className="p-6 rounded-lg border border-cyan-500/20 bg-cyan-500/5 backdrop-blur-sm"
          >
            <div className="flex items-center justify-center gap-2 mb-2">
              <Users className="h-5 w-5 text-cyan-400" />
              <span className="text-2xl font-bold text-foreground">
                {projectsRemaining}
              </span>
            </div>
            <p className="text-sm text-muted-foreground">
              {projectsRemaining === 1 ? "Project" : "Projects"} to Go
            </p>
          </m.div>
        </div>

        {/* Info Box */}
        <m.div
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          transition={{ delay: 0.6 }}
          className="mt-12 p-6 rounded-lg border border-blue-500/20 bg-blue-500/5 backdrop-blur-sm"
        >
          <p className={cn(bodyStyles({ variant: "caption" }), "text-blue-200/80")}>
            💡 <strong className="text-blue-100">Pro Tip:</strong> Create an
            account now to get instant gallery access. When you sign up, you can
            browse all published projects immediately—no waiting required.
          </p>
        </m.div>
      </m.div>
    </div>
  );
}
