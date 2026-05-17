import type { Story } from "@ladle/react";
import { Chip, SkillChip, TagChip, AvatarChip } from "./Chip";

export const Default: Story = () => (
  <div className="flex gap-2 flex-wrap">
    <Chip>Default Chip</Chip>
    <Chip variant="secondary">Secondary</Chip>
    <Chip variant="outline">Outline</Chip>
  </div>
);

export const Skills: Story = () => (
  <div className="flex gap-2 flex-wrap">
    <SkillChip>React</SkillChip>
    <SkillChip>TypeScript</SkillChip>
    <SkillChip>Node.js</SkillChip>
    <SkillChip>Tailwind CSS</SkillChip>
  </div>
);

export const Tags: Story = () => (
  <div className="flex gap-2 flex-wrap">
    <TagChip>Design</TagChip>
    <TagChip>Frontend</TagChip>
    <TagChip>Backend</TagChip>
    <TagChip>DevOps</TagChip>
  </div>
);

export const Avatars: Story = () => (
  <div className="flex gap-2 flex-wrap">
    <AvatarChip name="John Doe" />
    <AvatarChip name="Jane Smith" />
    <AvatarChip name="Alex Johnson" />
  </div>
);
