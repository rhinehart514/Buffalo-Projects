import type { Story } from "@ladle/react";
import { Input } from "./Input";
import { Textarea } from "./Textarea";

export const Default: Story = () => (
  <div className="flex flex-col gap-4 max-w-sm">
    <Input placeholder="Enter your name" />
    <Input type="email" placeholder="email@example.com" />
    <Input type="password" placeholder="Password" />
  </div>
);

export const WithLabel: Story = () => (
  <div className="flex flex-col gap-4 max-w-sm">
    <div className="flex flex-col gap-2">
      <label className="text-sm font-medium text-foreground">Email</label>
      <Input type="email" placeholder="you@example.com" />
    </div>
    <div className="flex flex-col gap-2">
      <label className="text-sm font-medium text-foreground">Password</label>
      <Input type="password" placeholder="Enter password" />
    </div>
  </div>
);

export const TextareaVariant: Story = () => (
  <div className="flex flex-col gap-4 max-w-md">
    <Textarea placeholder="Write your message..." rows={4} />
    <Textarea placeholder="With more rows" rows={6} />
  </div>
);

export const States: Story = () => (
  <div className="flex flex-col gap-4 max-w-sm">
    <Input placeholder="Normal" />
    <Input placeholder="Disabled" disabled />
    <Input placeholder="Read only" readOnly value="Read only value" />
  </div>
);
