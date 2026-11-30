import type { Story } from "@ladle/react";
import { useState } from "react";

import { StatusWord } from "./StatusWord";
import { Tag } from "./Tag";
import { Toggle } from "./toggle";

export const Default: Story = () => (
  <div className="flex flex-wrap gap-2">
    <Tag>Default</Tag>
    <Tag tone="muted">Status</Tag>
    <Tag size="sm">Small</Tag>
    <Tag size="lg">Large</Tag>
  </div>
);

export const Tones: Story = () => (
  <div className="grid gap-4">
    <div className="flex flex-wrap items-center gap-2">
      <Tag>Default</Tag>
      <Tag tone="muted">Muted</Tag>
      <Tag tone="success">Success</Tag>
      <Tag tone="warning">Warning</Tag>
      <Tag tone="danger">Danger</Tag>
    </div>
    <div className="flex flex-wrap items-center gap-2">
      <Tag fill="bare">Default bare</Tag>
      <Tag tone="muted" fill="bare" logo="github">
        GitHub
      </Tag>
    </div>
  </div>
);

export const WithAffordances: Story = () => (
  <div className="flex flex-wrap items-center gap-3">
    <Tag tone="success">Verified</Tag>
    <Tag tone="warning">Missing source</Tag>
    <Tag size="sm" onRemove={() => {}}>
      Source
    </Tag>
    <span className="text-body">
      <StatusWord status="live">Autosaved</StatusWord>
    </span>
  </div>
);

export const Selectable: Story = () => {
  const tags = ["Code", "Hardware", "Civic", "Docs"];
  const [picked, setPicked] = useState<string[]>(["Code"]);
  return (
    <div className="flex flex-wrap gap-2">
      {tags.map((tag) => (
        <Toggle
          variant="chip"
          key={tag}
          pressed={picked.includes(tag)}
          onPressedChange={() =>
            setPicked((prev) =>
              prev.includes(tag)
                ? prev.filter((t) => t !== tag)
                : [...prev, tag],
            )
          }
        >
          {tag}
        </Toggle>
      ))}
    </div>
  );
};

export const Tags: Story = () => (
  <div className="flex flex-wrap gap-2">
    <Tag onRemove={() => {}}>Design</Tag>
    <Tag onRemove={() => {}}>Frontend</Tag>
    <Tag onRemove={() => {}}>Backend</Tag>
    <Tag onRemove={() => {}}>DevOps</Tag>
  </div>
);
