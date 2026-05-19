"use client";

import { useState } from "react";
import { toast } from "sonner";

import { DiscoverCard, PageHeader, PageShell } from "@/components/ui-next";

interface DiscoverCategory {
  id: string;
  title: string;
  subtitle: string;
  imageUrl: string;
  themeColor: string;
  href?: string;
  comingSoon: boolean;
  count?: number;
}

const DISCOVER_CATEGORIES: DiscoverCategory[] = [
  {
    id: "programs",
    title: "Programs",
    subtitle: "Cohort-based builder programs",
    imageUrl:
      "https://images.unsplash.com/photo-1522071820081-009f0129c71c?w=800&auto=format&fit=crop&q=80",
    themeColor: "220 60% 35%", // Deep blue
    href: "/app/discover/programs",
    comingSoon: false,
    count: 2,
  },
  {
    id: "jobs",
    title: "Jobs",
    subtitle: "Full-time engineering roles",
    imageUrl:
      "https://images.unsplash.com/photo-1497215728101-856f4ea42174?w=800&auto=format&fit=crop&q=80",
    themeColor: "150 50% 28%", // Deep green
    comingSoon: true,
  },
  {
    id: "internships",
    title: "Internships",
    subtitle: "Summer and part-time positions",
    imageUrl:
      "https://images.unsplash.com/photo-1531482615713-2afd69097998?w=800&auto=format&fit=crop&q=80",
    themeColor: "280 45% 35%", // Purple
    comingSoon: true,
  },
  {
    id: "fellowships",
    title: "Fellowships",
    subtitle: "Funded builder residencies",
    imageUrl:
      "https://images.unsplash.com/photo-1517245386807-bb43f82c33c4?w=800&auto=format&fit=crop&q=80",
    themeColor: "350 55% 40%", // Rose
    comingSoon: true,
  },
  {
    id: "grants",
    title: "Grants",
    subtitle: "Non-dilutive funding for projects",
    imageUrl:
      "https://images.unsplash.com/photo-1554224155-6726b3ff858f?w=800&auto=format&fit=crop&q=80",
    themeColor: "45 80% 40%", // Gold
    comingSoon: true,
  },
  {
    id: "events",
    title: "Events",
    subtitle: "Hackathons, meetups, and conferences",
    imageUrl:
      "https://images.unsplash.com/photo-1540575467063-178a50c2df87?w=800&auto=format&fit=crop&q=80",
    themeColor: "190 60% 32%", // Teal
    comingSoon: true,
  },
  {
    id: "competitions",
    title: "Competitions",
    subtitle: "Challenges with prizes and recognition",
    imageUrl:
      "https://images.unsplash.com/photo-1567521464027-f127ff144326?w=800&auto=format&fit=crop&q=80",
    themeColor: "25 70% 40%", // Orange
    comingSoon: true,
  },
];

export function DiscoverScreen() {
  const [notifications, setNotifications] = useState<Record<string, boolean>>(
    {},
  );

  const handleNotifyToggle = (categoryId: string) => {
    setNotifications((prev) => {
      const newState = !prev[categoryId];
      if (newState) {
        toast.success("You'll be notified when this launches");
      } else {
        toast("Notifications turned off");
      }
      return { ...prev, [categoryId]: newState };
    });
  };

  return (
    <PageShell contentClassName="max-w-[1200px] pb-24">
      <PageHeader
        eyebrow="Buffalo Projects"
        title="Discover"
        description="Programs, jobs, grants, and more for builders."
      />

      <div className="mt-8 grid gap-5 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4">
        {DISCOVER_CATEGORIES.map((category) => (
          <div key={category.id} className="h-[280px]">
            <DiscoverCard
              title={category.title}
              subtitle={category.subtitle}
              imageUrl={category.imageUrl}
              themeColor={category.themeColor}
              href={category.href}
              comingSoon={category.comingSoon}
              count={category.count}
              notifyEnabled={notifications[category.id]}
              onNotifyToggle={() => handleNotifyToggle(category.id)}
            />
          </div>
        ))}
      </div>
    </PageShell>
  );
}
