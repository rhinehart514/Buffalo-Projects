import type { Story } from "@ladle/react";
import { Button } from "./Button";
import { IconPlus, IconArrowRight, IconCheck } from "@tabler/icons-react";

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
      <IconPlus className="w-4 h-4 mr-2" />
      Add Item
    </Button>
    <Button variant="outline">
      Continue
      <IconArrowRight className="w-4 h-4 ml-2" />
    </Button>
    <Button variant="secondary">
      <IconCheck className="w-4 h-4" />
    </Button>
  </div>
);

export const States: Story = () => (
  <div className="flex gap-4 flex-wrap">
    <Button disabled>Disabled</Button>
    <Button className="opacity-50 pointer-events-none">Loading...</Button>
  </div>
);
