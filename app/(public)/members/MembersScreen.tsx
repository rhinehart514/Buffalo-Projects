"use client";

import { Github, Globe, Linkedin } from "lucide-react";
import Link from "next/link";

import {
  Badge,
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/unified";
import { headingStyles, bodyStyles } from "@/styles/typography";

const FEATURED_MEMBERS = [
  {
    name: "Laney Fraass",
    role: "Founder, Buffalo Projects",
    focus: "Community-first infrastructure, ruthless design systems",
    links: [
      {
        label: "LinkedIn",
        href: "https://www.linkedin.com/company/buffaloprojects",
        icon: Linkedin,
      },
      { label: "GitHub", href: "https://github.com/laneyfraass", icon: Github },
    ],
  },
  {
    name: "Avery Chen",
    role: "Product Lead, YC/SF Satellite",
    focus: "Workspace tooling + automated mentor routing",
    links: [
      { label: "Portfolio", href: "https://example.com/avery", icon: Globe },
    ],
  },
  {
    name: "Marcus Patel",
    role: "Hardware Operator, West Side Labs",
    focus: "Climate hardware proof-of-concept and deployment",
    links: [
      {
        label: "LinkedIn",
        href: "https://linkedin.com/in/marcuspatel",
        icon: Linkedin,
      },
    ],
  },
] as const;

export function MembersScreen() {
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
            Every member keeps a public footprint. Browse featured builders,
            explore their live projects, and reach out with thoughtful feedback.
          </p>
          <div className="flex flex-wrap items-center gap-3">
            <Badge variant="outline" className="rounded-full border-white/20">
              250+ verified members
            </Badge>
          </div>
        </div>
      </section>

      <section className="px-4 py-20 sm:px-6 lg:px-8">
        <div className="mx-auto grid max-w-6xl gap-6 md:grid-cols-3">
          {FEATURED_MEMBERS.map((member) => (
            <Card
              key={member.name}
              className="border-white/10 bg-white/[0.02] p-6"
            >
              <CardHeader className="space-y-2">
                <CardTitle className="text-2xl">{member.name}</CardTitle>
                <CardDescription className="text-sm text-muted-foreground">
                  {member.role}
                </CardDescription>
              </CardHeader>
              <CardContent className="space-y-4 p-0">
                <p className="text-sm text-muted-foreground/90">
                  {member.focus}
                </p>
                <div className="flex flex-wrap gap-2">
                  {member.links.map((link) => {
                    const Icon = link.icon;
                    return (
                      <Link
                        key={link.label}
                        href={link.href}
                        target="_blank"
                        rel="noreferrer"
                        className="inline-flex items-center gap-2 rounded-full border border-white/10 px-4 py-1.5 text-xs uppercase tracking-[0.2em] text-muted-foreground transition hover:border-white/30 hover:text-white"
                      >
                        <Icon className="h-3.5 w-3.5" />
                        {link.label}
                      </Link>
                    );
                  })}
                </div>
              </CardContent>
            </Card>
          ))}
        </div>
      </section>
    </div>
  );
}
