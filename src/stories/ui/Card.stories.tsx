import type { ComponentProps } from "react";
import type { Meta, StoryObj } from "@storybook/react";

import { Button } from "@/components/ui/button";
import {
  Card,
  CardContent,
  CardDescription,
  CardFooter,
  CardHeader,
  CardTitle,
  FeatureCard,
} from "@/components/ui/card";

const meta = {
  title: "UI/Card",
  component: Card,
  tags: ["autodocs"],
  parameters: {
    layout: "padded",
  },
  args: {
    padding: "default",
    animate: false,
    hover: true,
    className: "max-w-lg",
  },
  argTypes: {
    variant: {
      control: "select",
      options: [
        "default",
        "interactive",
        "elevated",
        "minimal",
        "ghost",
        "outline",
        "feature",
        "light",
      ],
    },
    padding: {
      control: "select",
      options: ["none", "xs", "sm", "default", "lg"],
    },
    className: { table: { disable: true } },
    children: { table: { disable: true } },
  },
  subcomponents: {
    CardHeader,
    CardTitle,
    CardDescription,
    CardContent,
    CardFooter,
    FeatureCard,
  },
} satisfies Meta<typeof Card>;

export default meta;

type Story = StoryObj<typeof meta>;

const BaseCard = (args: ComponentProps<typeof Card>) => (
  <Card {...args}>
    <CardHeader>
      <CardTitle>Buffalo workspace</CardTitle>
      <CardDescription>
        A precise, Vercel-inspired canvas for sharing progress with mentors.
      </CardDescription>
    </CardHeader>
    <CardContent className="space-y-4 text-sm text-muted-foreground">
      <p>Key signals</p>
      <ul className="space-y-2 text-muted-foreground/80">
        <li>• Weekly velocity up 14%</li>
        <li>• Active mentors: 18</li>
        <li>• Open feedback items: 6</li>
      </ul>
    </CardContent>
    <CardFooter className="flex items-center gap-3">
      <Button variant="secondary" size="sm">
        Review updates
      </Button>
      <Button variant="ghost" size="sm">
        Share link
      </Button>
    </CardFooter>
  </Card>
);

export const Overview: Story = {
  render: (args) => <BaseCard {...args} />,
};

export const Interactive: Story = {
  args: {
    variant: "interactive",
    animate: true,
  },
  render: (args) => <BaseCard {...args} />,
};

export const Minimal: Story = {
  args: {
    variant: "minimal",
    padding: "sm",
  },
  render: (args) => <BaseCard {...args} />,
};

export const FeatureSpotlight: Story = {
  args: {
    animate: true,
    className: "max-w-md",
  },
  render: (args) => (
    <FeatureCard {...args}>
      <CardHeader className="space-y-4">
        <p className="text-xs uppercase tracking-[0.2em] text-accent">
          Launch-ready
        </p>
        <CardTitle>Mentor brief</CardTitle>
        <CardDescription>
          Curated highlights pulled from the workspace timeline with motion
          micro-interactions applied automatically.
        </CardDescription>
      </CardHeader>
      <CardContent className="space-y-4 text-sm text-muted-foreground">
        <div>
          <p className="text-xs uppercase text-muted-foreground/80">
            This week
          </p>
          <p className="text-base text-foreground">
            New onboarding experiment improved conversion by 22%.
          </p>
        </div>
        <div>
          <p className="text-xs uppercase text-muted-foreground/80">
            Next focus
          </p>
          <p className="text-base text-foreground">
            Ship mentor CRM filters + AI-assisted summaries.
          </p>
        </div>
      </CardContent>
      <CardFooter>
        <Button size="sm" variant="secondary">
          Review case study
        </Button>
      </CardFooter>
    </FeatureCard>
  ),
};
