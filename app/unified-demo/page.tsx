/**
 * Unified Design System Demo
 * YC/SF minimalism + OpenAI buttery smooth animations
 * The perfect balance of fast, clear, and delightful
 */

"use client";

import { motion } from "framer-motion";
import { ArrowRight, Star, Zap, Heart } from "lucide-react";
import { notFound } from "next/navigation";

import {
  Button,
  Card,
  CardHeader,
  CardTitle,
  CardDescription,
  CardContent,
  CardFooter,
  Input,
  Textarea,
  Badge,
  Dot,
} from "@/components/ui-next";
import { ANIMATIONS } from "@/lib/animations";

export default function UnifiedDemoPage() {
  // Only show demo pages in development
  if (process.env.NODE_ENV !== "development") {
    notFound();
  }

  return (
    <div className="min-h-screen bg-black text-white">
      {/* Hero */}
      <motion.section
        className="border-b border-white/10 px-6 py-24"
        initial={{ opacity: 0 }}
        animate={{ opacity: 1 }}
        transition={ANIMATIONS.transition.butter}
      >
        <div className="mx-auto max-w-5xl">
          <motion.div
            initial={{ opacity: 0, y: 20 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ ...ANIMATIONS.transition.butter, delay: 0.1 }}
          >
            <Badge variant="blue" className="mb-6">
              Unified Design System
            </Badge>
          </motion.div>

          <motion.h1
            className="mb-4 text-5xl font-bold tracking-tight"
            initial={{ opacity: 0, y: 20 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ ...ANIMATIONS.transition.butter, delay: 0.2 }}
          >
            YC/SF + OpenAI
          </motion.h1>

          <motion.p
            className="mb-8 text-xl text-white/60"
            initial={{ opacity: 0, y: 20 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ ...ANIMATIONS.transition.butter, delay: 0.3 }}
          >
            The perfect balance of minimalism and delight. Clean visual design
            meets buttery smooth interactions.
          </motion.p>

          <motion.div
            className="flex flex-wrap gap-3"
            initial={{ opacity: 0, y: 20 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ ...ANIMATIONS.transition.butter, delay: 0.4 }}
          >
            <Button size="lg" rightIcon={<ArrowRight className="h-4 w-4" />}>
              Get Started
            </Button>
            <Button variant="secondary" size="lg">
              View Documentation
            </Button>
          </motion.div>
        </div>
      </motion.section>

      {/* Principles */}
      <section className="border-b border-white/10 px-6 py-16">
        <div className="mx-auto max-w-5xl">
          <h2 className="mb-8 text-2xl font-semibold">Design Principles</h2>

          <div className="grid gap-4 md:grid-cols-3">
            <Card variant="elevated" animated>
              <CardHeader>
                <Zap className="mb-3 h-6 w-6 text-white/80" />
                <CardTitle>YC/SF Minimalism</CardTitle>
              </CardHeader>
              <CardContent>
                <CardDescription>
                  Pure black backgrounds, subtle borders, high contrast text,
                  15px body type. Fast, clear, no distractions.
                </CardDescription>
              </CardContent>
            </Card>

            <Card variant="elevated" animated>
              <CardHeader>
                <Star className="mb-3 h-6 w-6 text-white/80" />
                <CardTitle>OpenAI Polish</CardTitle>
              </CardHeader>
              <CardContent>
                <CardDescription>
                  Spring physics, magnetic hover, glass effects, 60fps
                  animations. Every interaction feels delightful.
                </CardDescription>
              </CardContent>
            </Card>

            <Card variant="elevated" animated>
              <CardHeader>
                <Heart className="mb-3 h-6 w-6 text-white/80" />
                <CardTitle>Perfect Balance</CardTitle>
              </CardHeader>
              <CardContent>
                <CardDescription>
                  Speed and clarity from YC/SF. Delight from OpenAI. The best
                  of both worlds for your users.
                </CardDescription>
              </CardContent>
            </Card>
          </div>
        </div>
      </section>

      {/* Button Showcase */}
      <section className="border-b border-white/10 px-6 py-16">
        <div className="mx-auto max-w-5xl">
          <h2 className="mb-8 text-2xl font-semibold">Buttons</h2>

          <div className="space-y-8">
            {/* Variants */}
            <div>
              <h3 className="mb-4 text-sm font-medium text-white/60">
                Variants
              </h3>
              <div className="flex flex-wrap gap-3">
                <Button variant="primary">Primary</Button>
                <Button variant="secondary">Secondary</Button>
                <Button variant="ghost">Ghost</Button>
                <Button variant="danger">Danger</Button>
              </div>
            </div>

            {/* Sizes */}
            <div>
              <h3 className="mb-4 text-sm font-medium text-white/60">Sizes</h3>
              <div className="flex flex-wrap items-center gap-3">
                <Button size="sm">Small</Button>
                <Button size="md">Medium</Button>
                <Button size="lg">Large</Button>
              </div>
            </div>

            {/* With Icons */}
            <div>
              <h3 className="mb-4 text-sm font-medium text-white/60">
                With Icons
              </h3>
              <div className="flex flex-wrap gap-3">
                <Button leftIcon={<Star className="h-4 w-4" />}>
                  With Left Icon
                </Button>
                <Button rightIcon={<ArrowRight className="h-4 w-4" />}>
                  With Right Icon
                </Button>
                <Button
                  variant="secondary"
                  leftIcon={<Zap className="h-4 w-4" />}
                  rightIcon={<ArrowRight className="h-4 w-4" />}
                >
                  Both Icons
                </Button>
              </div>
            </div>

            {/* Loading */}
            <div>
              <h3 className="mb-4 text-sm font-medium text-white/60">
                Loading State
              </h3>
              <div className="flex flex-wrap gap-3">
                <Button isLoading>Loading...</Button>
                <Button variant="secondary" isLoading>
                  Processing
                </Button>
              </div>
            </div>

            {/* Disabled */}
            <div>
              <h3 className="mb-4 text-sm font-medium text-white/60">
                Disabled
              </h3>
              <div className="flex flex-wrap gap-3">
                <Button disabled>Disabled</Button>
                <Button variant="secondary" disabled>
                  Disabled
                </Button>
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* Card Showcase */}
      <section className="border-b border-white/10 px-6 py-16">
        <div className="mx-auto max-w-5xl">
          <h2 className="mb-8 text-2xl font-semibold">Cards</h2>

          <div className="grid gap-6 md:grid-cols-3">
            <Card variant="default">
              <CardHeader>
                <CardTitle>Default Card</CardTitle>
                <CardDescription>
                  Minimal borders and clean backgrounds
                </CardDescription>
              </CardHeader>
              <CardContent>
                <p className="text-sm text-white/60">
                  Perfect for content-heavy layouts where you want the content
                  to shine.
                </p>
              </CardContent>
            </Card>

            <Card variant="elevated">
              <CardHeader>
                <CardTitle>Elevated Card</CardTitle>
                <CardDescription>
                  Adds subtle shadow for emphasis
                </CardDescription>
              </CardHeader>
              <CardContent>
                <p className="text-sm text-white/60">
                  Use for important information that needs to stand out from
                  the page.
                </p>
              </CardContent>
            </Card>

            <Card variant="interactive">
              <CardHeader>
                <CardTitle>Interactive Card</CardTitle>
                <CardDescription>
                  Hover for smooth lift animation
                </CardDescription>
              </CardHeader>
              <CardContent>
                <p className="text-sm text-white/60">
                  Perfect for clickable cards with buttery smooth hover states.
                </p>
              </CardContent>
              <CardFooter>
                <Button variant="ghost" size="sm">
                  Learn More
                </Button>
              </CardFooter>
            </Card>
          </div>
        </div>
      </section>

      {/* Input Showcase */}
      <section className="border-b border-white/10 px-6 py-16">
        <div className="mx-auto max-w-5xl">
          <h2 className="mb-8 text-2xl font-semibold">Inputs</h2>

          <div className="grid gap-8 md:grid-cols-2">
            <div className="space-y-6">
              <Input label="Email" placeholder="you@example.com" type="email" />

              <Input
                label="Password"
                placeholder="Enter password"
                type="password"
                helperText="Must be at least 8 characters"
              />

              <Input
                label="Username"
                placeholder="johndoe"
                error="This username is already taken"
              />

              <Input
                label="Search"
                placeholder="Search projects..."
                leftIcon={<Zap className="h-4 w-4" />}
              />
            </div>

            <div className="space-y-6">
              <Textarea
                label="Description"
                placeholder="Tell us about your project..."
                rows={6}
              />

              <Textarea
                label="Feedback"
                placeholder="Share your thoughts..."
                rows={4}
                helperText="This will be visible to the project owner"
              />
            </div>
          </div>
        </div>
      </section>

      {/* Badge Showcase */}
      <section className="border-b border-white/10 px-6 py-16">
        <div className="mx-auto max-w-5xl">
          <h2 className="mb-8 text-2xl font-semibold">Badges</h2>

          <div className="space-y-8">
            {/* Variants */}
            <div>
              <h3 className="mb-4 text-sm font-medium text-white/60">
                Variants
              </h3>
              <div className="flex flex-wrap gap-2">
                <Badge variant="default">Default</Badge>
                <Badge variant="blue">Blue</Badge>
                <Badge variant="green">Green</Badge>
                <Badge variant="red">Red</Badge>
                <Badge variant="amber">Amber</Badge>
              </div>
            </div>

            {/* Sizes */}
            <div>
              <h3 className="mb-4 text-sm font-medium text-white/60">Sizes</h3>
              <div className="flex flex-wrap items-center gap-2">
                <Badge size="sm">Small</Badge>
                <Badge size="md">Medium</Badge>
              </div>
            </div>

            {/* With Dots */}
            <div>
              <h3 className="mb-4 text-sm font-medium text-white/60">
                With Status Dots
              </h3>
              <div className="flex flex-wrap gap-2">
                <Badge variant="green">
                  <Dot variant="green" />
                  <span>Active</span>
                </Badge>
                <Badge variant="amber">
                  <Dot variant="amber" />
                  <span>Pending</span>
                </Badge>
                <Badge variant="red">
                  <Dot variant="red" />
                  <span>Inactive</span>
                </Badge>
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* Animation Principles */}
      <section className="border-b border-white/10 px-6 py-16">
        <div className="mx-auto max-w-5xl">
          <h2 className="mb-8 text-2xl font-semibold">Animation Principles</h2>

          <div className="grid gap-6 md:grid-cols-2">
            <Card>
              <CardHeader>
                <CardTitle>Spring Physics</CardTitle>
              </CardHeader>
              <CardContent>
                <p className="mb-4 text-sm text-white/60">
                  Natural motion with stiffness: 200, damping: 30, mass: 0.8
                </p>
                <pre className="rounded-md bg-white/5 p-4 text-xs">
                  {`transition: {
  type: "spring",
  stiffness: 200,
  damping: 30,
  mass: 0.8
}`}
                </pre>
              </CardContent>
            </Card>

            <Card>
              <CardHeader>
                <CardTitle>Custom Easing</CardTitle>
              </CardHeader>
              <CardContent>
                <p className="mb-4 text-sm text-white/60">
                  OpenAI signature curve for smooth transitions
                </p>
                <pre className="rounded-md bg-white/5 p-4 text-xs">
                  {`ease: [0.16, 1, 0.3, 1]
// cubic-bezier curve
// for buttery smooth motion`}
                </pre>
              </CardContent>
            </Card>

            <Card>
              <CardHeader>
                <CardTitle>GPU-Accelerated</CardTitle>
              </CardHeader>
              <CardContent>
                <p className="mb-4 text-sm text-white/60">
                  Only animate transform and opacity for 60fps
                </p>
                <pre className="rounded-md bg-white/5 p-4 text-xs">
                  {`// Good ✓
transform: scale(1.02)
opacity: 1

// Avoid ✗
width, height, top, left`}
                </pre>
              </CardContent>
            </Card>

            <Card>
              <CardHeader>
                <CardTitle>Viewport-Aware</CardTitle>
              </CardHeader>
              <CardContent>
                <p className="mb-4 text-sm text-white/60">
                  Animations trigger when scrolled into view
                </p>
                <pre className="rounded-md bg-white/5 p-4 text-xs">
                  {`viewport: {
  once: true,
  margin: "-50px"
}`}
                </pre>
              </CardContent>
            </Card>
          </div>
        </div>
      </section>

      {/* Usage Guide */}
      <section className="px-6 py-16">
        <div className="mx-auto max-w-5xl">
          <h2 className="mb-8 text-2xl font-semibold">When to Use</h2>

          <div className="space-y-6">
            <Card variant="elevated">
              <CardHeader>
                <Badge variant="green" className="mb-2">
                  Unified Components
                </Badge>
                <CardTitle>Default Choice</CardTitle>
              </CardHeader>
              <CardContent>
                <CardDescription>
                  Use for 90% of your interface. Perfect balance of speed and
                  delight. Clean YC/SF aesthetics with OpenAI buttery smooth
                  interactions.
                </CardDescription>
              </CardContent>
            </Card>

            <Card variant="elevated">
              <CardHeader>
                <Badge variant="blue" className="mb-2">
                  Pure YC/SF
                </Badge>
                <CardTitle>Content-Heavy Pages</CardTitle>
              </CardHeader>
              <CardContent>
                <CardDescription>
                  Use when speed and clarity are paramount. Dense dashboards,
                  data tables, documentation. Minimal animations, maximum
                  readability.
                </CardDescription>
              </CardContent>
            </Card>

            <Card variant="elevated">
              <CardHeader>
                <Badge variant="amber" className="mb-2">
                  Pure OpenAI
                </Badge>
                <CardTitle>Key Interaction Points</CardTitle>
              </CardHeader>
              <CardContent>
                <CardDescription>
                  Use for hero sections, CTAs, onboarding flows. Where you want
                  to create delight and wow moments. Glass effects, magnetic
                  hover, premium feel.
                </CardDescription>
              </CardContent>
            </Card>
          </div>
        </div>
      </section>

      {/* Footer */}
      <footer className="border-t border-white/10 px-6 py-12">
        <div className="mx-auto max-w-5xl text-center">
          <p className="text-sm text-white/40">
            Built with YC/SF minimalism + OpenAI buttery smooth animations
          </p>
        </div>
      </footer>
    </div>
  );
}
