import type { Meta, StoryObj } from "@storybook/react";
import { ArrowRight } from "lucide-react";

import { Button } from "@/components/ui/button";

const meta = {
  title: "UI/Button",
  component: Button,
  tags: ["autodocs"],
  parameters: {
    layout: "centered",
  },
  args: {
    children: "Launch project",
    variant: "primary",
    size: "default",
    animated: true,
    loading: false,
    block: false,
  },
  argTypes: {
    variant: {
      control: "select",
      options: [
        "primary",
        "secondary",
        "outline",
        "ghost",
        "link",
        "destructive",
        "success",
        "tertiary",
        "default",
      ],
    },
    size: {
      control: "select",
      options: [
        "xs",
        "sm",
        "md",
        "lg",
        "xl",
        "icon",
        "icon-sm",
        "icon-lg",
        "default",
      ],
    },
    block: { control: "boolean" },
    animated: { control: "boolean" },
    loading: { control: "boolean" },
    asChild: { table: { disable: true } },
    className: { table: { disable: true } },
    children: { control: "text" },
  },
} satisfies Meta<typeof Button>;

export default meta;

type Story = StoryObj<typeof meta>;

export const Primary: Story = {};

export const Secondary: Story = {
  args: {
    variant: "secondary",
    children: "Browse mentors",
  },
};

export const Destructive: Story = {
  args: {
    variant: "destructive",
    children: "Remove member",
  },
};

export const Loading: Story = {
  args: {
    loading: true,
    disabled: true,
    children: "Publishing",
  },
};

export const GhostWithIcon: Story = {
  args: {
    variant: "ghost",
    animated: false,
  },
  render: (args) => (
    <Button {...args}>
      <span className="inline-flex items-center gap-2">
        Review insights
        <ArrowRight className="h-4 w-4" />
      </span>
    </Button>
  ),
};

export const BlockAction: Story = {
  args: {
    block: true,
    size: "lg",
    children: "Request feedback",
  },
  parameters: {
    layout: "padded",
  },
};
