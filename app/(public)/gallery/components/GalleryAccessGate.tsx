"use client";

import { useEffect } from "react";

import { GalleryGrid } from "./GalleryGrid";

import AnalyticsService from "@/services/analyticsService";
import { useAuthStore } from "@/stores/authStore";
import type { Workspace } from "@/types";

interface GalleryAccessGateProps {
  initialProjects?: Workspace[];
}

/**
 * Gallery access gate - Middleware handles auth redirect server-side
 * This component tracks analytics and displays the gallery grid
 */
export function GalleryAccessGate({
  initialProjects = [],
}: GalleryAccessGateProps) {
  const user = useAuthStore((state) => state.user);

  useEffect(() => {
    // Track gallery access
    AnalyticsService.track("gallery_view", {
      isAuthenticated: !!user,
    });
  }, [user]);

  // Middleware ensures user is authenticated before reaching this component
  // If not authenticated, they'll be redirected to /signin?redirect=/gallery
  return <GalleryGrid initialProjects={initialProjects} />;
}
