/**
 * Design System Test Page
 * Showcases all Buffalo Projects design system components
 */
import React from 'react';
import {
  BuffaloHero,
  BuffaloNavigation,
  BuffaloSection,
  BuffaloCard,
  Button,
  IconButton,
  Badge,
  Input,
  Label,
  Textarea,
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
  Separator,
} from '@/components/design-system';

const DesignSystemTest: React.FC = () => {
  return (
    <div className="min-h-screen bg-black text-white">
      {/* Navigation */}
      <BuffaloNavigation
        primaryCTA={{
          text: 'Get Started',
          onClick: () => alert('Primary CTA clicked'),
        }}
        secondaryCTA={{
          text: 'Sign In',
          onClick: () => alert('Secondary CTA clicked'),
        }}
      />

      {/* Hero Section */}
      <BuffaloHero
        badge={{
          icon: <span className="text-2xl">🦬</span>,
          text: 'Built in Buffalo, NY',
        }}
        title="Buffalo Projects"
        subtitle="Design System"
        description="A comprehensive design system built on shadcn/ui and Tailwind CSS, implementing Buffalo Projects branding and UX standards."
        primaryCTA={{
          text: 'Explore Components',
          onClick: () => window.scrollTo({ top: 600, behavior: 'smooth' }),
        }}
        secondaryCTA={{
          text: 'View Docs',
          onClick: () => alert('View docs'),
        }}
      />

      {/* Buttons Section */}
      <BuffaloSection variant="dark" padding="lg">
        <h2 className="text-4xl font-bold mb-8 text-center">Buttons</h2>

        <div className="grid md:grid-cols-2 gap-8 mb-12">
          {/* Primary Buttons */}
          <BuffaloCard padding="lg">
            <h3 className="text-xl font-semibold mb-4">Primary Variants</h3>
            <div className="space-y-4">
              <Button variant="primary" size="default">Primary Button</Button>
              <Button variant="secondary" size="default">Secondary Button</Button>
              <Button variant="outline" size="default">Outline Button</Button>
              <Button variant="ghost" size="default">Ghost Button</Button>
              <Button variant="success" size="default">Success Button</Button>
              <Button variant="destructive" size="default">Destructive Button</Button>
            </div>
          </BuffaloCard>

          {/* Button Sizes */}
          <BuffaloCard padding="lg">
            <h3 className="text-xl font-semibold mb-4">Sizes</h3>
            <div className="space-y-4">
              <Button variant="primary" size="sm">Small Button</Button>
              <Button variant="primary" size="default">Default Button</Button>
              <Button variant="primary" size="lg">Large Button</Button>
              <Button variant="primary" size="xl">Extra Large Button</Button>
            </div>
          </BuffaloCard>

          {/* Button States */}
          <BuffaloCard padding="lg">
            <h3 className="text-xl font-semibold mb-4">States</h3>
            <div className="space-y-4">
              <Button variant="primary" loading>Loading Button</Button>
              <Button variant="primary" disabled>Disabled Button</Button>
              <Button variant="primary" leftIcon={<span>👈</span>}>Left Icon</Button>
              <Button variant="primary" rightIcon={<span>👉</span>}>Right Icon</Button>
            </div>
          </BuffaloCard>

          {/* Icon Buttons */}
          <BuffaloCard padding="lg">
            <h3 className="text-xl font-semibold mb-4">Icon Buttons</h3>
            <div className="flex flex-wrap gap-4">
              <IconButton icon={<span>🏠</span>} variant="primary" />
              <IconButton icon={<span>⚙️</span>} variant="secondary" />
              <IconButton icon={<span>🔍</span>} variant="outline" />
              <IconButton icon={<span>❤️</span>} variant="ghost" />
            </div>
          </BuffaloCard>
        </div>
      </BuffaloSection>

      {/* Cards Section */}
      <BuffaloSection variant="default" padding="lg">
        <h2 className="text-4xl font-bold mb-8 text-center">Cards</h2>

        <div className="grid md:grid-cols-3 gap-6">
          <BuffaloCard variant="default" padding="lg" hover>
            <h3 className="text-xl font-semibold mb-2">Default Card</h3>
            <p className="text-gray-400">Standard card with border and background</p>
          </BuffaloCard>

          <BuffaloCard variant="elevated" padding="lg" hover>
            <h3 className="text-xl font-semibold mb-2">Elevated Card</h3>
            <p className="text-gray-400">Card with shadow for elevation</p>
          </BuffaloCard>

          <BuffaloCard variant="glass" padding="lg" hover>
            <h3 className="text-xl font-semibold mb-2">Glass Card</h3>
            <p className="text-gray-400">Glassmorphism effect card</p>
          </BuffaloCard>
        </div>
      </BuffaloSection>

      {/* Form Elements Section */}
      <BuffaloSection variant="gradient" padding="lg">
        <h2 className="text-4xl font-bold mb-8 text-center">Form Elements</h2>

        <div className="max-w-2xl mx-auto">
          <BuffaloCard padding="xl">
            <div className="space-y-6">
              {/* Input */}
              <div>
                <Label htmlFor="email">Email</Label>
                <Input
                  id="email"
                  type="email"
                  placeholder="you@example.com"
                  className="mt-2"
                />
              </div>

              {/* Textarea */}
              <div>
                <Label htmlFor="message">Message</Label>
                <Textarea
                  id="message"
                  placeholder="Tell us about your project..."
                  className="mt-2"
                  rows={4}
                />
              </div>

              {/* Select */}
              <div>
                <Label htmlFor="role">Role</Label>
                <Select>
                  <SelectTrigger className="mt-2">
                    <SelectValue placeholder="Select a role" />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="founder">Founder</SelectItem>
                    <SelectItem value="student">Student</SelectItem>
                    <SelectItem value="educator">Educator</SelectItem>
                    <SelectItem value="investor">Investor</SelectItem>
                  </SelectContent>
                </Select>
              </div>

              <Separator />

              {/* Submit Button */}
              <Button variant="primary" size="lg" className="w-full">
                Submit Form
              </Button>
            </div>
          </BuffaloCard>
        </div>
      </BuffaloSection>

      {/* Badges Section */}
      <BuffaloSection variant="dark" padding="lg">
        <h2 className="text-4xl font-bold mb-8 text-center">Badges</h2>

        <div className="flex flex-wrap justify-center gap-4">
          <Badge variant="default">Default</Badge>
          <Badge variant="secondary">Secondary</Badge>
          <Badge variant="destructive">Destructive</Badge>
          <Badge variant="outline">Outline</Badge>
        </div>
      </BuffaloSection>

      {/* Typography Section */}
      <BuffaloSection variant="default" padding="lg">
        <h2 className="text-4xl font-bold mb-8 text-center">Typography</h2>

        <BuffaloCard padding="xl">
          <div className="space-y-6">
            <div>
              <h1 className="text-display font-bold mb-2">Display</h1>
              <p className="text-gray-400 text-sm">text-display</p>
            </div>
            <Separator />
            <div>
              <h2 className="text-title font-bold mb-2">Title</h2>
              <p className="text-gray-400 text-sm">text-title</p>
            </div>
            <Separator />
            <div>
              <h3 className="text-heading font-semibold mb-2">Heading</h3>
              <p className="text-gray-400 text-sm">text-heading</p>
            </div>
            <Separator />
            <div>
              <h4 className="text-subheading font-semibold mb-2">Subheading</h4>
              <p className="text-gray-400 text-sm">text-subheading</p>
            </div>
            <Separator />
            <div>
              <p className="text-body mb-2">Body text - Lorem ipsum dolor sit amet, consectetur adipiscing elit. Nullam in dui mauris.</p>
              <p className="text-gray-400 text-sm">text-body</p>
            </div>
            <Separator />
            <div>
              <p className="text-caption mb-2">Caption text - Supporting text and labels</p>
              <p className="text-gray-400 text-sm">text-caption</p>
            </div>
          </div>
        </BuffaloCard>
      </BuffaloSection>

      {/* Footer */}
      <BuffaloSection variant="dark" padding="md">
        <div className="text-center text-gray-500">
          <p>Buffalo Projects Design System • Built with shadcn/ui & Tailwind CSS</p>
        </div>
      </BuffaloSection>
    </div>
  );
};

export default DesignSystemTest;
