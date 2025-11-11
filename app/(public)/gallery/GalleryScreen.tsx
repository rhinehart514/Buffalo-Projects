"use client";

import { useEffect } from "react";

import { GalleryGrid } from "./components/GalleryGrid";

import AnalyticsService from "@/services/analyticsService";
import { useAuthStore } from "@/stores/authStore";

/**
 * Gallery screen - Auth-only via middleware
 * Displays public projects with search, filters, and pagination
 */
export function GalleryScreen() {
  const user = useAuthStore((state) => state.user);

  useEffect(() => {
    // Track gallery access
    AnalyticsService.track("gallery_view", {
      isAuthenticated: !!user,
    });
  }, [user]);

  // Middleware ensures user is authenticated before reaching this component
  return <GalleryGrid />;
}
