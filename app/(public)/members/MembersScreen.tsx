"use client";

import Link from "next/link";
import { useEffect, useState } from "react";

import {
  Badge,
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/unified";
import { Github, Globe, Linkedin } from "@/icons";
import { firebaseDatabase } from "@/services/firebaseDatabase";
import { headingStyles, bodyStyles } from "@/styles/typography";
import type { User } from "@/types";

export function MembersScreen() {
  const [creators, setCreators] = useState<User[]>([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    async function loadCreators() {
      try {
        const publicCreators = await firebaseDatabase.getPublicCreators({
          limit: 50,
        });
        setCreators(publicCreators);
      } catch (error) {
        console.error("Error loading creators:", error);
      } finally {
        setLoading(false);
      }
    }

    void loadCreators();
  }, []);

  const getSocialIcon = (platform: string) => {
    const platformLower = platform.toLowerCase();
    if (platformLower.includes("github")) {
      return Github;
    }
    if (platformLower.includes("linkedin")) {
      return Linkedin;
    }
    return Globe; // For Twitter, portfolio, or any other platform
  };

  return (
    <div className="bg-background text-foreground">
      <section className="border-b border-white/5 bg-gradient-to-b from-black via-black to-black/70 px-4 py-20 sm:px-6 lg:px-8">
        <div className="mx-auto max-w-6xl space-y-4">
          <p className="text-xs uppercase tracking-[0.28em] text-muted-foreground/70">
            Members
          </p>
          <h1 className={headingStyles({ level: "h1", weight: "bold" })}>
            Builders before logos
          </h1>
          <p className={bodyStyles({ variant: "lead" })}>
            Every member keeps a public footprint. Browse builders who have
            published projects, explore their work, and reach out with
            thoughtful feedback.
          </p>
          <div className="flex flex-wrap items-center gap-3">
            <Badge variant="outline" className="rounded-full border-white/20">
              {loading
                ? "Loading..."
                : `${creators.length}+ community ${creators.length === 1 ? "member" : "members"}`}
            </Badge>
          </div>
        </div>
      </section>

      <section className="px-4 py-20 sm:px-6 lg:px-8">
        {loading ? (
          <div className="mx-auto max-w-6xl text-center">
            <p className="text-muted-foreground">
              Loading community members...
            </p>
          </div>
        ) : creators.length === 0 ? (
          <div className="mx-auto max-w-6xl text-center">
            <p className="text-muted-foreground">
              No public creators yet. Be the first to publish a project!
            </p>
          </div>
        ) : (
          <div className="mx-auto grid max-w-6xl gap-6 md:grid-cols-3">
            {creators.map((creator) => (
              <Card
                key={creator.uid}
                className="border-white/10 bg-white/[0.02] p-6"
              >
                <CardHeader className="space-y-2">
                  <CardTitle className="text-2xl">
                    {creator.displayName || "Anonymous Builder"}
                  </CardTitle>
                  {creator.buffaloConnection && (
                    <CardDescription className="text-sm text-muted-foreground">
                      {creator.buffaloConnection}
                    </CardDescription>
                  )}
                </CardHeader>
                <CardContent className="space-y-4 p-0">
                  {creator.bio && (
                    <p className="text-sm text-muted-foreground/90">
                      {creator.bio}
                    </p>
                  )}
                  {creator.skills && creator.skills.length > 0 && (
                    <div className="flex flex-wrap gap-1.5">
                      {creator.skills.slice(0, 3).map((skill, i) => (
                        <Badge
                          key={i}
                          variant="secondary"
                          className="text-xs font-normal"
                        >
                          {skill}
                        </Badge>
                      ))}
                      {creator.skills.length > 3 && (
                        <Badge
                          variant="secondary"
                          className="text-xs font-normal"
                        >
                          +{creator.skills.length - 3}
                        </Badge>
                      )}
                    </div>
                  )}
                  {creator.socialLinks && creator.socialLinks.length > 0 && (
                    <div className="flex flex-wrap gap-2">
                      {creator.socialLinks.map((link, i) => {
                        const Icon = getSocialIcon(link.platform);
                        return (
                          <Link
                            key={i}
                            href={link.url}
                            target="_blank"
                            rel="noreferrer"
                            className="inline-flex items-center gap-2 rounded-full border border-white/10 px-4 py-1.5 text-xs uppercase tracking-[0.2em] text-muted-foreground transition hover:border-white/30 hover:text-white"
                          >
                            <Icon className="h-3.5 w-3.5" />
                            {link.platform}
                          </Link>
                        );
                      })}
                    </div>
                  )}
                </CardContent>
              </Card>
            ))}
          </div>
        )}
      </section>
    </div>
  );
}
