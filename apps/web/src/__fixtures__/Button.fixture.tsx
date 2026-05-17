import { ArrowRight, Plus } from "lucide-react";

import { Button } from "@/components/ui-next/Button";

export default {
  Primary: <Button>Primary Button</Button>,

  Variants: (
    <div className="flex gap-4 flex-wrap">
      <Button>Default</Button>
      <Button variant="secondary">Secondary</Button>
      <Button variant="outline">Outline</Button>
      <Button variant="ghost">Ghost</Button>
      <Button variant="destructive">Destructive</Button>
    </div>
  ),

  Sizes: (
    <div className="flex gap-4 items-center">
      <Button size="sm">Small</Button>
      <Button size="default">Default</Button>
      <Button size="lg">Large</Button>
    </div>
  ),

  WithIcon: (
    <div className="flex gap-4">
      <Button>
        <Plus className="w-4 h-4 mr-2" strokeWidth={1.5} />
        Add Item
      </Button>
      <Button variant="outline">
        Continue
        <ArrowRight className="w-4 h-4 ml-2" strokeWidth={1.5} />
      </Button>
    </div>
  ),

  Disabled: <Button disabled>Disabled</Button>,
};
