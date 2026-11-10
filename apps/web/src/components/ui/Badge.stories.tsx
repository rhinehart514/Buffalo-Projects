import type { Story } from "@ladle/react";

import { Badge } from "./Badge";
import { Tag } from "./Tag";
import { StatusWord } from "./StatusWord";

export const Variants: Story = () => (
  <div className="flex flex-wrap items-center gap-2">
    <Badge>Primary</Badge>
    <Badge variant="secondary">Secondary</Badge>
    <Badge variant="success">Success</Badge>
    <Badge variant="warning">Warning</Badge>
    <Badge variant="outline">Outline</Badge>
    <Badge variant="destructive">Destructive</Badge>
  </div>
);

export const Appearance: Story = () => (
  <div className="grid gap-4">
    <div className="flex flex-wrap items-center gap-2">
      <Badge variant="primary">Primary</Badge>
      <Badge variant="success">Success</Badge>
      <Badge variant="warning">Warning</Badge>
      <Badge variant="destructive">Destructive</Badge>
    </div>
    <div className="flex flex-wrap items-center gap-2">
      <Badge variant="primary" appearance="outline">
        Primary outline
      </Badge>
      <Badge variant="success" appearance="outline">
        Success outline
      </Badge>
      <Badge variant="warning" appearance="outline">
        Warning outline
      </Badge>
      <Badge variant="destructive" appearance="outline">
        Destructive outline
      </Badge>
    </div>
    <div className="flex flex-wrap items-center gap-2">
      <Badge variant="primary" appearance="ghost">
        Primary ghost
      </Badge>
      <Badge variant="success" appearance="ghost">
        Success ghost
      </Badge>
      <Badge variant="warning" appearance="ghost">
        Warning ghost
      </Badge>
      <Badge variant="destructive" appearance="ghost">
        Destructive ghost
      </Badge>
    </div>
  </div>
);

export const Sizes: Story = () => (
  <div className="flex flex-wrap items-center gap-2">
    <Badge size="sm">Small</Badge>
    <Badge size="md">Medium</Badge>
    <Badge size="lg">Large</Badge>
  </div>
);

export const WithAffordances: Story = () => (
  <div className="flex flex-wrap items-center gap-3">
    <Badge variant="success">Verified</Badge>
    <Badge variant="warning">Missing source</Badge>
    <Tag size="sm" onRemove={() => {}}>
      Source
    </Tag>
    <span className="text-sm">
      <StatusWord status="live">Autosaved</StatusWord>
    </span>
  </div>
);
