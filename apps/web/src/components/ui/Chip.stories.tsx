import type { Story } from "@ladle/react";
import { useState } from "react";

import { Chip, TagChip } from "./Chip";

export const Default: Story = () => (
  <div className="flex flex-wrap gap-2">
    <Chip>Default</Chip>
    <Chip variant="status">Status</Chip>
    <Chip size="sm">Small</Chip>
    <Chip size="lg">Large</Chip>
  </div>
);

export const Selectable: Story = () => {
  const tags = ["Code", "Hardware", "Civic", "Docs"];
  const [picked, setPicked] = useState<string[]>(["Code"]);
  return (
    <div className="flex flex-wrap gap-2">
      {tags.map((tag) => (
        <Chip
          key={tag}
          selected={picked.includes(tag)}
          onClick={() =>
            setPicked((prev) =>
              prev.includes(tag)
                ? prev.filter((t) => t !== tag)
                : [...prev, tag],
            )
          }
        >
          {tag}
        </Chip>
      ))}
    </div>
  );
};

export const Tags: Story = () => (
  <div className="flex flex-wrap gap-2">
    <TagChip tag="Design" onRemove={() => {}} />
    <TagChip tag="Frontend" onRemove={() => {}} />
    <TagChip tag="Backend" onRemove={() => {}} />
    <TagChip tag="DevOps" onRemove={() => {}} />
  </div>
);
