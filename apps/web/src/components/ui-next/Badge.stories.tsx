import type { Story } from "@ladle/react";
import { Badge, Dot } from "./Badge";

export const Variants: Story = () => (
  <div className="flex gap-2 flex-wrap">
    <Badge>Default</Badge>
    <Badge variant="secondary">Secondary</Badge>
    <Badge variant="outline">Outline</Badge>
    <Badge variant="destructive">Destructive</Badge>
  </div>
);

export const Sizes: Story = () => (
  <div className="flex gap-2 items-center">
    <Badge size="sm">Small</Badge>
    <Badge size="default">Default</Badge>
    <Badge size="lg">Large</Badge>
  </div>
);

export const WithDot: Story = () => (
  <div className="flex gap-4 flex-wrap">
    <Badge>
      <Dot className="bg-success" />
      Active
    </Badge>
    <Badge>
      <Dot className="bg-warning" />
      Pending
    </Badge>
    <Badge>
      <Dot className="bg-destructive" />
      Error
    </Badge>
  </div>
);
