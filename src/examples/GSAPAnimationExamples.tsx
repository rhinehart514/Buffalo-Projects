import React, { useState } from 'react';
import { Button } from '../components/ui/Button';
import { Card, FeatureCard } from '../components/ui/Card';
import { HeroEntrance, GSAPStagger } from '../components/animations/GSAPEntrance';
import { 
  LiquidButton, 
  MagneticContainer, 
  ParallaxElement, 
  TextReveal,
  MorphingBackground,
  GlitchText,
  ParticleLoader
} from '../components/animations/AdvancedGSAP';
import { 
  useEntranceAnimation, 
  // @ts-expect-error - Demo hook
  useScrollAnimation, 
  useMagneticEffect, 
  useHoverAnimation,
  useStaggerAnimation,
  useTypewriter,
  useParallax
} from '../hooks/useGSAPAnimations';

export const GSAPAnimationShowcase: React.FC = () => {
  const [showGlitch, setShowGlitch] = useState(false);
  
  // Hook examples
  const heroRef = useEntranceAnimation('elastic', 0.2);
  const magneticRef = useMagneticEffect(0.2);
  const hoverRef = useHoverAnimation(1.1, 5);
  const staggerRef = useStaggerAnimation('> div', 0.15, 'fadeUp');
  const typewriterRef = useTypewriter('Welcome to Buffalo Projects!', 0.1, 1);
  const parallaxRef = useParallax(0.3);

  return (
    <div className="min-h-screen bg-gradient-to-br from-gray-900 via-blue-900 to-purple-900 relative overflow-hidden">
      {/* Morphing background */}
      {/* @ts-expect-error - Demo component */}
      <MorphingBackground className="absolute inset-0 opacity-30" />
      
      {/* Particle loader overlay */}
      {/* @ts-expect-error - Demo component */}
      <ParticleLoader className="absolute top-0 left-0 w-full h-64" particleCount={30} />

      <div className="relative z-10 container mx-auto px-4 py-16">
        
        {/* Hero with Entrance Animation Hook */}
        <div ref={heroRef} className="text-center mb-20">
          <h1 className="text-6xl font-bold text-white mb-4">
            GSAP Animation Showcase
          </h1>
          <div ref={typewriterRef} className="text-xl text-blue-200 mb-8" />
          <p className="text-gray-300 max-w-2xl mx-auto">
            Experience the power of GSAP animations with these sick effects
          </p>
        </div>

        {/* Hero Entrance Component */}
        {/* @ts-expect-error - Demo component */}
        <HeroEntrance className="text-center mb-20">
          <div data-gsap="title" className="mb-8">
            <h2 className="text-4xl font-bold text-white mb-4">
              Component-Based Animations
            </h2>
          </div>
          
          <p data-gsap="subtitle" className="text-xl text-blue-200 max-w-3xl mx-auto mb-8">
            These animations are triggered automatically when components mount
          </p>
          
          <div data-gsap="cta" className="flex gap-4 justify-center">
            <Button variant="primary" size="lg">
              Get Started
            </Button>
            <Button variant="ghost" size="lg">
              Learn More
            </Button>
          </div>
        </HeroEntrance>

        {/* Magnetic Effects Section */}
        <div className="mb-20">
          <h3 className="text-3xl font-bold text-white text-center mb-12">
            Magnetic & Hover Effects
          </h3>
          
          <div className="grid md:grid-cols-3 gap-8">
            {/* Magnetic Container */}
            {/* @ts-expect-error - Demo component */}
            <MagneticContainer 
              className="transform-gpu" 
              strength={0.15}
            >
              <Card className="p-8 bg-gradient-to-br from-blue-600/20 to-purple-600/20 border-blue-500/30">
                <h4 className="text-xl font-bold text-white mb-4">Magnetic Card</h4>
                <p className="text-blue-200">
                  This card follows your mouse movement with magnetic attraction
                </p>
              </Card>
            </MagneticContainer>

            {/* Hook-based Magnetic */}
            <div ref={magneticRef} className="transform-gpu">
              <Card className="p-8 bg-gradient-to-br from-green-600/20 to-blue-600/20 border-green-500/30">
                <h4 className="text-xl font-bold text-white mb-4">Hook Magnetic</h4>
                <p className="text-green-200">
                  Using the useMagneticEffect hook for reusable magnetic behavior
                </p>
              </Card>
            </div>

            {/* Hover Animation Hook */}
            <div ref={hoverRef} className="transform-gpu">
              <Card className="p-8 bg-gradient-to-br from-purple-600/20 to-pink-600/20 border-purple-500/30">
                <h4 className="text-xl font-bold text-white mb-4">Hover Scale</h4>
                <p className="text-purple-200">
                  Hover me for a scale and rotation effect using hooks
                </p>
              </Card>
            </div>
          </div>
        </div>

        {/* Stagger Animations */}
        <div className="mb-20">
          <h3 className="text-3xl font-bold text-white text-center mb-12">
            Staggered Entrance Animations
          </h3>
          
          {/* Component-based Stagger */}
          {/* @ts-expect-error - Demo component */}
          <GSAPStagger 
            className="grid md:grid-cols-4 gap-6 mb-12"
            stagger={0.1}
            animation="scaleIn"
          >
            <FeatureCard>
              <div className="text-4xl mb-4">🚀</div>
              <h4 className="text-xl font-bold text-white mb-2">Fast Performance</h4>
              <p className="text-gray-300">GSAP provides hardware-accelerated animations</p>
            </FeatureCard>
            <FeatureCard>
              <div className="text-4xl mb-4">🎨</div>
              <h4 className="text-xl font-bold text-white mb-2">Beautiful Effects</h4>
              <p className="text-gray-300">Create stunning visual experiences</p>
            </FeatureCard>
            <FeatureCard>
              <div className="text-4xl mb-4">📱</div>
              <h4 className="text-xl font-bold text-white mb-2">Mobile Ready</h4>
              <p className="text-gray-300">Smooth animations on all devices</p>
            </FeatureCard>
            <FeatureCard>
              <div className="text-4xl mb-4">⚡</div>
              <h4 className="text-xl font-bold text-white mb-2">Lightning Speed</h4>
              <p className="text-gray-300">Optimized for 60fps animations</p>
            </FeatureCard>
          </GSAPStagger>

          {/* Hook-based Stagger */}
          <div ref={staggerRef} className="grid md:grid-cols-3 gap-6">
            <div className="p-6 bg-gradient-to-br from-indigo-600/20 to-blue-600/20 rounded-xl border border-indigo-500/30">
              <h4 className="text-lg font-bold text-white mb-2">Hook Stagger 1</h4>
              <p className="text-indigo-200">First item in stagger sequence</p>
            </div>
            <div className="p-6 bg-gradient-to-br from-indigo-600/20 to-blue-600/20 rounded-xl border border-indigo-500/30">
              <h4 className="text-lg font-bold text-white mb-2">Hook Stagger 2</h4>
              <p className="text-indigo-200">Second item in stagger sequence</p>
            </div>
            <div className="p-6 bg-gradient-to-br from-indigo-600/20 to-blue-600/20 rounded-xl border border-indigo-500/30">
              <h4 className="text-lg font-bold text-white mb-2">Hook Stagger 3</h4>
              <p className="text-indigo-200">Third item in stagger sequence</p>
            </div>
          </div>
        </div>

        {/* Advanced Effects */}
        <div className="mb-20">
          <h3 className="text-3xl font-bold text-white text-center mb-12">
            Advanced Effects
          </h3>
          
          <div className="grid md:grid-cols-2 gap-12">
            {/* Liquid Button */}
            <div className="text-center">
              <h4 className="text-xl font-bold text-white mb-6">Liquid Morphing Button</h4>
              {/* @ts-expect-error - Demo component */}
              <LiquidButton 
                className="px-8 py-4 bg-gradient-to-r from-purple-600 to-blue-600 text-white rounded-lg font-semibold text-lg"
                onClick={() => console.log('Liquid button clicked!')}
              >
                Hover & Click Me
              </LiquidButton>
            </div>

            {/* Glitch Text */}
            <div className="text-center">
              <h4 className="text-xl font-bold text-white mb-6">Glitch Effect</h4>
              {/* @ts-expect-error - Demo component */}
              <GlitchText 
                className="text-2xl font-bold text-white mb-4"
                trigger={showGlitch}
              >
                GLITCH TEXT EFFECT
              </GlitchText>
              {/* @ts-expect-error - Demo variant */}
              <Button
                variant="buffalo" 
                onClick={() => setShowGlitch(!showGlitch)}
              >
                Trigger Glitch
              </Button>
            </div>
          </div>
        </div>

        {/* Text Reveal on Scroll */}
        <div className="mb-20">
          <h3 className="text-3xl font-bold text-white text-center mb-12">
            Scroll-Triggered Animations
          </h3>

          {/* @ts-expect-error - Demo component */}
          <TextReveal 
            className="text-2xl text-center text-white leading-relaxed max-w-4xl mx-auto"
            stagger={0.08}
          >
            This text reveals word by word as you scroll down the page creating a beautiful reading experience that draws attention to your content
          </TextReveal>
        </div>

        {/* Parallax Section */}
        {/* @ts-expect-error - Demo component */}
        <ParallaxElement speed={0.3} direction="up">
          <div className="text-center py-20">
            <div ref={parallaxRef} className="transform-gpu">
              <h3 className="text-4xl font-bold text-white mb-6">
                Parallax Scrolling
              </h3>
              <p className="text-xl text-blue-200 max-w-2xl mx-auto">
                This section moves at a different speed than the rest of the page,
                creating a depth effect that makes your site feel more dynamic.
              </p>
            </div>
          </div>
        </ParallaxElement>

        {/* Implementation Guide */}
        <div className="mt-20 text-center">
          <h3 className="text-3xl font-bold text-white mb-8">
            Ready to Implement?
          </h3>
          <p className="text-lg text-blue-200 mb-8 max-w-3xl mx-auto">
            All these animations are available as reusable components and hooks. 
            Mix and match them to create your own unique user experience.
          </p>
          
          <div className="flex flex-col sm:flex-row gap-4 justify-center">
            {/* @ts-expect-error - Demo variant */}
            <Button variant="buffalo" size="lg">
              View Documentation
            </Button>
            <Button variant="ghost" size="lg">
              Browse Components
            </Button>
          </div>
        </div>
      </div>
    </div>
  );
};