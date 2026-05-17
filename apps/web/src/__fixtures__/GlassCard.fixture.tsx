import {
  GlassCard,
  StatCard,
  ProjectCard,
  VouchCard,
} from "@/components/ui-next/GlassCard";

export default {
  Default: (
    <GlassCard className="max-w-md">
      <h3 className="text-lg font-semibold mb-2">Glass Card</h3>
      <p className="text-foreground-secondary">
        Translucent card with backdrop blur.
      </p>
    </GlassCard>
  ),

  Variants: (
    <div className="grid gap-4 max-w-md">
      <GlassCard variant="default">Default</GlassCard>
      <GlassCard variant="elevated">Elevated</GlassCard>
      <GlassCard variant="accent">Accent</GlassCard>
    </div>
  ),

  Stats: (
    <div className="grid grid-cols-3 gap-4">
      <StatCard
        label="Projects"
        value="12"
        change={{ value: "+3", positive: true }}
      />
      <StatCard label="Hours" value="248" />
      <StatCard label="Revenue" value="$4.2k" />
    </div>
  ),

  Project: (
    <ProjectCard
      title="Buffalo Projects"
      description="Portfolio and project tracking"
      status="live"
      tags={["Next.js", "Tailwind"]}
    />
  ),

  Vouch: (
    <VouchCard
      quote="Exceptional work and attention to detail."
      author="Jane Smith"
      role="Engineering Lead"
    />
  ),
};
