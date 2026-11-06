import type { Story } from "@ladle/react";
import { useState } from "react";

import { Toggle } from "./toggle";
import { Tag } from "./Tag";

export const Default: Story = () => (
  <div className="flex flex-wrap gap-2">
    <Tag>Default</Tag>
    <Tag tone="muted">Status</Tag>
    <Tag size="sm">Small</Tag>
    <Tag size="lg">Large</Tag>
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
