import type { Story } from "@ladle/react";

import { ArrowRight, Check, Plus } from "@/icons";

import { Button } from "./Button";

export const Primary: Story = () => (
  <div className="flex gap-4 flex-wrap">
    <Button>Default</Button>
    <Button variant="secondary">Secondary</Button>
    <Button variant="outline">Outline</Button>
    <Button variant="ghost">Ghost</Button>
    <Button variant="destructive">Destructive</Button>
  </div>
);

export const Sizes: Story = () => (
  <div className="flex gap-4 items-center">
    <Button size="sm">Small</Button>
    <Button size="default">Default</Button>
    <Button size="lg">Large</Button>
  </div>
);

export const WithIcons: Story = () => (
  <div className="flex gap-4 flex-wrap">
    <Button>
      <Plus className="mr-2 size-4" strokeWidth={1.5} />
      Add Item
    </Button>
    <Button variant="outline">
      Continue
      <ArrowRight className="ml-2 size-4" strokeWidth={1.5} />
    </Button>
    <Button variant="secondary">
      <Check className="size-4" strokeWidth={1.5} />
    </Button>
  </div>
);

export const States: Story = () => (
  <div className="flex gap-4 flex-wrap">
    <Button disabled>Disabled</Button>
    <Button status="pending">Saving</Button>
    <Button status="success">Saved</Button>
  </div>
);
