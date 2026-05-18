import type { Story } from "@ladle/react";
import { X } from "lucide-react";

import { Badge, BadgeButton, BadgeDot, Dot } from "./Badge";

export const Variants: Story = () => (
  <div className="flex flex-wrap items-center gap-2">
    <Badge>Primary</Badge>
    <Badge variant="secondary">Secondary</Badge>
    <Badge variant="success">Success</Badge>
    <Badge variant="warning">Warning</Badge>
    <Badge variant="info">Info</Badge>
    <Badge variant="outline">Outline</Badge>
    <Badge variant="destructive">Destructive</Badge>
  </div>
);

export const Appearance: Story = () => (
  <div className="grid gap-4">
    <div className="flex flex-wrap items-center gap-2">
      <Badge variant="primary" appearance="light">
        Primary light
      </Badge>
      <Badge variant="success" appearance="light">
        Success light
      </Badge>
      <Badge variant="warning" appearance="light">
        Warning light
      </Badge>
      <Badge variant="info" appearance="light">
        Info light
      </Badge>
      <Badge variant="destructive" appearance="light">
        Destructive light
      </Badge>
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
      <Badge variant="info" appearance="outline">
        Info outline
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
      <Badge variant="info" appearance="ghost">
        Info ghost
      </Badge>
      <Badge variant="destructive" appearance="ghost">
        Destructive ghost
      </Badge>
    </div>
  </div>
);

export const Sizes: Story = () => (
  <div className="flex flex-wrap items-center gap-2">
    <Badge size="xs">Extra small</Badge>
    <Badge size="sm">Small</Badge>
    <Badge size="md">Medium</Badge>
    <Badge size="lg">Large</Badge>
    <Badge size="lg" shape="circle">
      Circle
    </Badge>
  </div>
);

export const WithAffordances: Story = () => (
  <div className="flex flex-wrap items-center gap-3">
    <Badge variant="success" appearance="light">
      <BadgeDot />
      Verified
    </Badge>
    <Badge variant="warning" appearance="light">
      <BadgeDot />
      Missing source
    </Badge>
    <Badge variant="info" appearance="outline" shape="circle">
      <BadgeDot />
      Source
      <BadgeButton aria-label="Remove source">
        <X aria-hidden />
      </BadgeButton>
    </Badge>
    <span className="inline-flex items-center gap-2 text-sm text-foreground-secondary">
      <Dot variant="success" /> Autosaved
    </span>
  </div>
);
