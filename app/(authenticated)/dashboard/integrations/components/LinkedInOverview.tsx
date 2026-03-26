"use client";

import { IconBrandLinkedin, IconShare } from "@tabler/icons-react";

import type { LinkedInProfile } from "@/types/accelerator";

interface LinkedInOverviewProps {
  profile: LinkedInProfile;
  handle: string;
  siteUrl: string;
}

export function LinkedInOverview({
  profile,
  handle,
  siteUrl,
}: LinkedInOverviewProps) {
  const imported = profile.importedData;
  const shareUrl = `https://www.linkedin.com/sharing/share-offsite/?url=${encodeURIComponent(`${siteUrl}/b/${handle}`)}`;

  // Simple card when no imported data
  if (!imported) {
    return (
      <div className="rounded-xl border border-border bg-card p-5 space-y-5">
        <div className="flex items-center justify-between">
          <h3 className="text-sm font-semibold text-foreground">
            LinkedIn Profile
          </h3>
          <a
            href={profile.profileUrl}
            target="_blank"
            rel="noopener noreferrer"
            className="text-[10px] text-primary hover:text-primary/80 transition-colors no-underline"
          >
            @{profile.vanityHandle} &rarr;
          </a>
        </div>

        {/* Import CTA */}
        <div className="rounded-lg border border-dashed border-border bg-card/50 p-4 text-center space-y-2">
          <p className="text-xs text-muted-foreground">
            Import your LinkedIn data to enrich your project page
          </p>
          <p className="text-[10px] text-muted-foreground/60 leading-relaxed">
            Go to LinkedIn &rarr; Settings &rarr; Get a copy of your data
            &rarr; Download the .zip and upload it here.
          </p>
        </div>

        {/* Share button */}
        <a
          href={shareUrl}
          target="_blank"
          rel="noopener noreferrer"
          className="flex items-center justify-center gap-2 w-full rounded-lg border border-border px-4 py-2 text-xs font-medium text-foreground hover:bg-muted/50 transition-colors no-underline"
        >
          <IconShare size={14} />
          Share on LinkedIn
        </a>
      </div>
    );
  }

  return (
    <div className="rounded-xl border border-border bg-card p-5 space-y-5">
      {/* Header */}
      <div className="flex items-center justify-between">
        <h3 className="text-sm font-semibold text-foreground">
          LinkedIn Profile
        </h3>
        <a
          href={profile.profileUrl}
          target="_blank"
          rel="noopener noreferrer"
          className="text-[10px] text-primary hover:text-primary/80 transition-colors no-underline"
        >
          @{profile.vanityHandle} &rarr;
        </a>
      </div>

      {/* Headline */}
      {imported.headline && (
        <div className="flex items-start gap-2">
          <IconBrandLinkedin
            size={16}
            className="text-muted-foreground shrink-0 mt-0.5"
          />
          <p className="text-xs text-foreground leading-relaxed">
            {imported.headline}
          </p>
        </div>
      )}

      {/* Work history */}
      {imported.positions.length > 0 && (
        <div>
          <p className="text-[10px] font-mono uppercase tracking-wider text-muted-foreground mb-2">
            Experience
          </p>
          <div className="space-y-2">
            {imported.positions.slice(0, 3).map((pos, i) => (
              <div key={i} className="flex items-start gap-2">
                <div className="h-1.5 w-1.5 rounded-full bg-primary shrink-0 mt-1.5" />
                <div>
                  <p className="text-xs text-foreground font-medium">
                    {pos.title}
                  </p>
                  <p className="text-[10px] text-muted-foreground">
                    {pos.company}
                    {pos.startDate && (
                      <span>
                        {" "}
                        &middot; {pos.startDate}
                        {pos.endDate ? ` - ${pos.endDate}` : " - Present"}
                      </span>
                    )}
                  </p>
                </div>
              </div>
            ))}
          </div>
        </div>
      )}

      {/* Skills */}
      {imported.skills.length > 0 && (
        <div>
          <p className="text-[10px] font-mono uppercase tracking-wider text-muted-foreground mb-2">
            Skills
          </p>
          <div className="flex flex-wrap gap-1.5">
            {imported.skills.map((skill) => (
              <span
                key={skill}
                className="rounded-full bg-primary/10 border border-primary/20 px-2 py-0.5 text-[10px] text-primary"
              >
                {skill}
              </span>
            ))}
          </div>
        </div>
      )}

      {/* Recommendations */}
      {imported.recommendations.length > 0 && (
        <div>
          <p className="text-[10px] font-mono uppercase tracking-wider text-muted-foreground mb-2">
            Recommendations &middot; {imported.recommendations.length}
          </p>
          <div className="space-y-2">
            {imported.recommendations.slice(0, 2).map((rec, i) => (
              <div
                key={i}
                className="rounded-lg border border-border/50 bg-muted/20 p-3"
              >
                <p className="text-[10px] text-muted-foreground leading-relaxed">
                  &ldquo;
                  {rec.text.length > 120
                    ? `${rec.text.slice(0, 120)}...`
                    : rec.text}
                  &rdquo;
                </p>
                <p className="text-[10px] text-muted-foreground/60 mt-1">
                  &mdash; {rec.recommenderName}
                  {rec.relationship && `, ${rec.relationship}`}
                </p>
              </div>
            ))}
          </div>
        </div>
      )}

      {/* Share button */}
      <a
        href={shareUrl}
        target="_blank"
        rel="noopener noreferrer"
        className="flex items-center justify-center gap-2 w-full rounded-lg border border-border px-4 py-2 text-xs font-medium text-foreground hover:bg-muted/50 transition-colors no-underline"
      >
        <IconShare size={14} />
        Share on LinkedIn
      </a>
    </div>
  );
}
