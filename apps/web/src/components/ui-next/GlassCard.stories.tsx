import type { Story } from "@ladle/react";
import { GlassCard, StatCard, ProjectCard, VouchCard } from "./GlassCard";
import { Button } from "./Button";

export const Default: Story = () => (
  <div className="grid gap-4 max-w-md">
    <GlassCard>
      <h3 className="text-lg font-semibold mb-2">Glass Card</h3>
      <p className="text-foreground-secondary">
        A translucent card with backdrop blur and subtle border.
      </p>
    </GlassCard>
  </div>
);

export const Variants: Story = () => (
  <div className="grid gap-4 max-w-md">
    <GlassCard variant="default">Default variant</GlassCard>
    <GlassCard variant="elevated">Elevated variant</GlassCard>
    <GlassCard variant="accent">Accent variant</GlassCard>
    <GlassCard variant="stat">Stat variant</GlassCard>
    <GlassCard variant="row">Row variant</GlassCard>
    <GlassCard variant="session">Session variant</GlassCard>
  </div>
);

export const Stats: Story = () => (
  <div className="grid grid-cols-3 gap-4">
    <StatCard
      label="Projects"
      value="12"
      change={{ value: "+3", positive: true }}
    />
    <StatCard label="Hours" value="248" subtitle="this week" />
    <StatCard
      label="Revenue"
      value="$4.2k"
      change={{ value: "+12%", positive: true }}
    />
  </div>
);

export const Projects: Story = () => (
  <div className="grid gap-4 max-w-sm">
    <ProjectCard
      title="Buffalo Projects"
      description="Portfolio and project tracking platform"
      status="live"
      tags={["Next.js", "Tailwind"]}
    />
    <ProjectCard
      title="Design System"
      description="Component library with evidence-workspace surfaces"
      status="building"
    />
    <ProjectCard
      title="Old Project"
      description="Archived for reference"
      status="archived"
    />
  </div>
);

export const Vouches: Story = () => (
  <div className="grid gap-4 max-w-md">
    <VouchCard
      quote="Exceptional work ethic and attention to detail. Shipped a complex feature in record time."
      author="Jane Smith"
      role="Engineering Lead at Acme"
    />
  </div>
);

export const WithActions: Story = () => (
  <GlassCard className="max-w-md">
    <h3 className="text-lg font-semibold mb-2">Card with Actions</h3>
    <p className="text-foreground-secondary mb-4">
      Cards can contain any content including buttons and forms.
    </p>
    <div className="flex gap-2">
      <Button size="sm">Confirm</Button>
      <Button size="sm" variant="ghost">
        Cancel
      </Button>
    </div>
  </GlassCard>
);
