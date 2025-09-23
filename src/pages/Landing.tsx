/**
 * Buffalo Projects - Flawless Landing Page
 * Modern, conversion-optimized landing experience
 */

import React, { useState, useEffect } from 'react';
import { useNavigate } from 'react-router-dom';
import { motion, AnimatePresence, useScroll, useTransform } from 'framer-motion';
import { components, cn, keyframes } from '../design/system';
import { LoadingSpinner } from '../components/common/LoadingSpinner';

// ============= ICONS =============
const Icons = {
  logo: (
    <svg className="w-8 h-8" viewBox="0 0 32 32" fill="none">
      <rect width="32" height="32" rx="8" fill="url(#logo-gradient)" />
      <path d="M10 22V10H16.5C18.5 10 20 11.5 20 13.5C20 14.5 19.5 15.5 18.5 16C20 16.5 21 17.5 21 19C21 21 19.5 22 17.5 22H10Z" fill="white" />
      <defs>
        <linearGradient id="logo-gradient" x1="0" y1="0" x2="32" y2="32">
          <stop stopColor="#3b82f6" />
          <stop offset="1" stopColor="#a855f7" />
        </linearGradient>
      </defs>
    </svg>
  ),

  arrow: (
    <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
      <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M13 7l5 5m0 0l-5 5m5-5H6" />
    </svg>
  ),

  check: (
    <svg className="w-4 h-4" fill="currentColor" viewBox="0 0 20 20">
      <path fillRule="evenodd" d="M16.707 5.293a1 1 0 010 1.414l-8 8a1 1 0 01-1.414 0l-4-4a1 1 0 011.414-1.414L8 12.586l7.293-7.293a1 1 0 011.414 0z" clipRule="evenodd" />
    </svg>
  ),

  sparkle: (
    <svg className="w-5 h-5" fill="currentColor" viewBox="0 0 24 24">
      <path d="M12 2L14.09 8.26L20 9L15.45 13.97L16.91 20L12 16.9L7.09 20L8.55 13.97L4 9L9.91 8.26L12 2Z" />
    </svg>
  ),

  menu: (
    <svg className="w-6 h-6" fill="none" stroke="currentColor" viewBox="0 0 24 24">
      <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M4 6h16M4 12h16M4 18h16" />
    </svg>
  ),

  close: (
    <svg className="w-6 h-6" fill="none" stroke="currentColor" viewBox="0 0 24 24">
      <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M6 18L18 6M6 6l12 12" />
    </svg>
  ),
};

// ============= COMPONENTS =============

// Navigation Bar
const Navigation: React.FC = () => {
  const [scrolled, setScrolled] = useState(false);
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const navigate = useNavigate();

  useEffect(() => {
    const handleScroll = () => setScrolled(window.scrollY > 20);
    window.addEventListener('scroll', handleScroll);
    return () => window.removeEventListener('scroll', handleScroll);
  }, []);

  return (
    <motion.nav
      initial={{ y: -100 }}
      animate={{ y: 0 }}
      className={cn(
        'fixed top-0 w-full z-50 transition-all duration-300',
        scrolled
          ? 'bg-black/80 backdrop-blur-xl border-b border-neutral-900'
          : 'bg-transparent'
      )}
    >
      <div className={cn(components.container.base, components.container.max)}>
        <div className="flex items-center justify-between h-16">
          {/* Logo */}
          <motion.div
            className="flex items-center gap-3 cursor-pointer"
            whileHover={{ scale: 1.05 }}
            whileTap={{ scale: 0.95 }}
            onClick={() => navigate('/')}
          >
            {Icons.logo}
            <span className="font-semibold text-lg text-white">Buffalo Projects</span>
          </motion.div>

          {/* Desktop Navigation */}
          <div className="hidden lg:flex items-center gap-8">
            <a href="#features" className="text-neutral-400 hover:text-white transition-colors">Features</a>
            <a href="#demo" className="text-neutral-400 hover:text-white transition-colors">Demo</a>
            <a href="#testimonials" className="text-neutral-400 hover:text-white transition-colors">Success Stories</a>
            <a href="#cta" className="text-neutral-400 hover:text-white transition-colors">Pricing</a>
          </div>

          {/* CTA Buttons */}
          <div className="hidden lg:flex items-center gap-4">
            <motion.button
              whileHover={{ scale: 1.05 }}
              whileTap={{ scale: 0.95 }}
              onClick={() => navigate('/signin')}
              className={cn(components.button.base, components.button.variant.ghost, components.button.size.md)}
            >
              Sign In
            </motion.button>
            <motion.button
              whileHover={{ scale: 1.05 }}
              whileTap={{ scale: 0.95 }}
              onClick={() => navigate('/create')}
              className={cn(components.button.base, components.button.variant.primary, components.button.size.md)}
            >
              Start Free
            </motion.button>
          </div>

          {/* Mobile Menu Button */}
          <button
            className="lg:hidden text-white p-2"
            onClick={() => setMobileMenuOpen(!mobileMenuOpen)}
          >
            {mobileMenuOpen ? Icons.close : Icons.menu}
          </button>
        </div>
      </div>

      {/* Mobile Menu */}
      <AnimatePresence>
        {mobileMenuOpen && (
          <motion.div
            initial={{ opacity: 0, height: 0 }}
            animate={{ opacity: 1, height: 'auto' }}
            exit={{ opacity: 0, height: 0 }}
            className="lg:hidden bg-black/95 backdrop-blur-xl border-b border-neutral-900"
          >
            <div className="px-4 py-4 space-y-3">
              <a href="#features" className="block text-neutral-400 hover:text-white transition-colors">Features</a>
              <a href="#demo" className="block text-neutral-400 hover:text-white transition-colors">Demo</a>
              <a href="#testimonials" className="block text-neutral-400 hover:text-white transition-colors">Success Stories</a>
              <a href="#cta" className="block text-neutral-400 hover:text-white transition-colors">Pricing</a>
              <div className="pt-4 space-y-2 border-t border-neutral-800">
                <button
                  onClick={() => navigate('/signin')}
                  className={cn(components.button.base, components.button.variant.outline, components.button.size.md, 'w-full')}>
                  Sign In
                </button>
                <button
                  onClick={() => navigate('/create')}
                  className={cn(components.button.base, components.button.variant.primary, components.button.size.md, 'w-full')}
                >
                  Start Free
                </button>
              </div>
            </div>
          </motion.div>
        )}
      </AnimatePresence>
    </motion.nav>
  );
};

// Hero Section
const HeroSection: React.FC = () => {
  const navigate = useNavigate();
  const { scrollY } = useScroll();
  const y = useTransform(scrollY, [0, 500], [0, 150]);
  const opacity = useTransform(scrollY, [0, 300], [1, 0]);

  return (
    <section className="relative min-h-screen flex items-center justify-center overflow-hidden">
      {/* Background Effects */}
      <motion.div style={{ y }} className="absolute inset-0 z-0">
        <div className="absolute inset-0 bg-gradient-to-br from-blue-500/20 via-transparent to-purple-500/20" />
        <div
          className="absolute inset-0 opacity-30"
          style={{
            backgroundImage: `radial-gradient(circle at 1px 1px, rgba(255,255,255,0.05) 1px, transparent 1px)`,
            backgroundSize: '40px 40px'
          }}
        />
      </motion.div>

      {/* Floating Elements */}
      <motion.div
        className="absolute top-20 right-20 w-64 h-64 rounded-full blur-3xl"
        style={{ backgroundColor: 'rgba(59, 130, 246, 0.3)' }}
        animate={{
          x: [0, 50, 0],
          y: [0, -30, 0],
        }}
        transition={{
          duration: 10,
          repeat: Infinity,
          ease: "easeInOut",
        }}
      />
      <motion.div
        className="absolute bottom-20 left-20 w-96 h-96 rounded-full blur-3xl"
        style={{ backgroundColor: 'rgba(168, 85, 247, 0.2)' }}
        animate={{
          x: [0, -30, 0],
          y: [0, 50, 0],
        }}
        transition={{
          duration: 15,
          repeat: Infinity,
          ease: "easeInOut",
        }}
      />

      {/* Content */}
      <motion.div
        style={{ opacity }}
        className={cn(components.container.base, components.container.max, 'relative z-10 pt-32 pb-20')}
      >
        <div className="text-center max-w-5xl mx-auto">
          {/* Badge */}
          <motion.div
            initial={{ opacity: 0, y: 20 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.6 }}
            className="inline-flex items-center gap-2 px-4 py-2 rounded-full mb-8"
            style={{ backgroundColor: 'rgba(59, 130, 246, 0.1)', borderColor: 'rgba(59, 130, 246, 0.2)', border: '1px solid' }}
          >
            <span className="relative flex h-2 w-2">
              <span className="animate-ping absolute inline-flex h-full w-full rounded-full opacity-75" style={{ backgroundColor: '#60a5fa' }}></span>
              <span className="relative inline-flex rounded-full h-2 w-2" style={{ backgroundColor: '#3b82f6' }}></span>
            </span>
            <span className="text-sm font-medium" style={{ color: '#60a5fa' }}>Trusted by 500+ Buffalo Entrepreneurs</span>
          </motion.div>

          {/* Headline */}
          <motion.h1
            initial={{ opacity: 0, y: 20 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.8, delay: 0.2 }}
            className="text-5xl sm:text-6xl lg:text-7xl xl:text-8xl font-bold text-white mb-8"
          >
            Build Your{' '}
            <span className="block mt-2 bg-gradient-to-r bg-clip-text text-transparent animate-gradient" style={{ backgroundImage: 'linear-gradient(to right, #60a5fa, #c084fc, #60a5fa)' }}>
              Startup Empire
            </span>
          </motion.h1>

          {/* Subheadline */}
          <motion.p
            initial={{ opacity: 0, y: 20 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.8, delay: 0.4 }}
            className="text-xl lg:text-2xl mb-12 max-w-3xl mx-auto leading-relaxed"
            style={{ color: '#a1a1aa' }}
          >
            The complete entrepreneurial platform designed for Buffalo.
            Transform your ideas into thriving businesses with AI-powered tools and local connections.
          </motion.p>

          {/* CTA Buttons */}
          <motion.div
            initial={{ opacity: 0, y: 20 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.8, delay: 0.6 }}
            className="flex flex-col sm:flex-row items-center justify-center gap-4"
          >
            <motion.button
              whileHover={{ scale: 1.05 }}
              whileTap={{ scale: 0.95 }}
              onClick={() => navigate('/create')}
              className={cn(
                components.button.base,
                components.button.size.xl,
                'text-white px-8 py-4 text-lg font-semibold shadow-2xl group bg-gradient-to-r'
              )}
              style={{ backgroundImage: 'linear-gradient(to right, #3b82f6, #a855f7)', boxShadow: '0 25px 50px -12px rgba(59, 130, 246, 0.25)' }}
            >
              Start Building Free
              <span className="ml-2 inline-block transition-transform group-hover:translate-x-1">
                {Icons.arrow}
              </span>
            </motion.button>
            <motion.button
              whileHover={{ scale: 1.05 }}
              whileTap={{ scale: 0.95 }}
              onClick={() => {
                const demoSection = document.getElementById('demo');
                if (demoSection) {
                  demoSection.scrollIntoView({ behavior: 'smooth' });
                }
              }}
              className={cn(
                components.button.base,
                components.button.variant.outline,
                components.button.size.xl,
                'px-8 py-4'
              )}
            >
              Watch Demo
            </motion.button>
          </motion.div>

          {/* Trust Indicators */}
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            transition={{ duration: 0.8, delay: 0.8 }}
            className="flex items-center justify-center gap-8 mt-12 text-sm"
            style={{ color: '#71717a' }}
          >
            <span className="flex items-center gap-2">
              {Icons.check}
              No credit card required
            </span>
            <span className="flex items-center gap-2">
              {Icons.check}
              Free forever
            </span>
            <span className="flex items-center gap-2">
              {Icons.check}
              30-second setup
            </span>
          </motion.div>
        </div>
      </motion.div>

      <style>{`
        @keyframes gradient {
          0%, 100% { background-position: 0% 50%; }
          50% { background-position: 100% 50%; }
        }
        .animate-gradient {
          background-size: 200% 200%;
          animation: gradient 3s ease infinite;
        }
      `}</style>
    </section>
  );
};

// Feature Card
const FeatureCard: React.FC<{
  icon: React.ReactNode;
  title: string;
  description: string;
  delay?: number;
}> = ({ icon, title, description, delay = 0 }) => {
  return (
    <motion.div
      initial={{ opacity: 0, y: 20 }}
      whileInView={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.5, delay }}
      whileHover={{ y: -5, transition: { duration: 0.2 } }}
      className={cn(components.card.base, components.card.hover, 'p-6')}
    >
      <div className="text-3xl mb-4">{icon}</div>
      <h3 className="text-xl font-semibold text-white mb-2">{title}</h3>
      <p className="text-neutral-400">{description}</p>
    </motion.div>
  );
};

// Features Section
const FeaturesSection: React.FC = () => {
  const features = [
    {
      icon: '🚀',
      title: 'Business Model Canvas',
      description: 'Visualize and validate your entire business model with our AI-powered canvas tool.',
    },
    {
      icon: '🤖',
      title: 'AI Business Advisor',
      description: 'Get personalized insights and recommendations based on Buffalo market data.',
    },
    {
      icon: '📊',
      title: 'Progress Tracking',
      description: 'Monitor your startup journey with automated milestone tracking and pivot detection.',
    },
    {
      icon: '🤝',
      title: 'Buffalo Network',
      description: 'Connect with local mentors, investors, and fellow entrepreneurs in the ecosystem.',
    },
    {
      icon: '📈',
      title: 'MVP Planning',
      description: 'Build and launch your minimum viable product with our guided workflow system.',
    },
    {
      icon: '📝',
      title: 'Project Journal',
      description: 'Document your entrepreneurial journey with timestamped entries and insights.',
    },
  ];

  return (
    <section id="features" className={cn('py-20 lg:py-32', components.gradient.dark)}>
      <div className={cn(components.container.base, components.container.max)}>
        <motion.div
          initial={{ opacity: 0, y: 20 }}
          whileInView={{ opacity: 1, y: 0 }}
          className="text-center mb-16"
        >
          <h2 className="text-4xl lg:text-5xl font-bold text-white mb-4">
            Everything You Need to Succeed
          </h2>
          <p className="text-xl text-neutral-400 max-w-2xl mx-auto">
            Professional tools designed specifically for Buffalo entrepreneurs
          </p>
        </motion.div>

        <div className="grid md:grid-cols-2 lg:grid-cols-3 gap-6">
          {features.map((feature, index) => (
            <FeatureCard
              key={index}
              {...feature}
              delay={index * 0.1}
            />
          ))}
        </div>
      </div>
    </section>
  );
};

// Demo Section
const DemoSection: React.FC = () => {
  const [activeTab, setActiveTab] = useState<'canvas' | 'pivot' | 'journal'>('canvas');
  const [isLoading, setIsLoading] = useState(false);

  return (
    <section id="demo" className="py-32 px-6 relative">
      <div className="max-w-7xl mx-auto">
        <motion.div
          initial={{ opacity: 0, y: 20 }}
          whileInView={{ opacity: 1, y: 0 }}
          className="text-center mb-16"
        >
          <h2 className="text-5xl font-bold mb-6 bg-gradient-to-r from-blue-400 to-purple-400 bg-clip-text text-transparent">
            See It In Action
          </h2>
          <p className="text-xl text-gray-400 max-w-3xl mx-auto">
            Experience the power of our workspace tools. Watch how entrepreneurs transform ideas into reality.
          </p>
        </motion.div>

        <div className="flex justify-center mb-12">
          <div className="inline-flex bg-gray-900/50 backdrop-blur-sm border border-gray-800 rounded-full p-1">
            {[
              { id: 'canvas', label: 'Business Canvas', icon: '📊' },
              { id: 'pivot', label: 'Pivot Tracking', icon: '🔄' },
              { id: 'journal', label: 'Project Journal', icon: '📝' }
            ].map((tab) => (
              <button
                key={tab.id}
                onClick={() => {
                  setIsLoading(true);
                  setActiveTab(tab.id as any);
                  setTimeout(() => setIsLoading(false), 300);
                }}
                className={cn(
                  'px-6 py-3 rounded-full transition-all duration-300',
                  activeTab === tab.id
                    ? 'bg-gradient-to-r from-blue-500 to-purple-500 text-white'
                    : 'text-gray-400 hover:text-white'
                )}
              >
                <span className="mr-2">{tab.icon}</span>
                {tab.label}
              </button>
            ))}
          </div>
        </div>

        <motion.div
          initial={{ opacity: 0, scale: 0.95 }}
          whileInView={{ opacity: 1, scale: 1 }}
          transition={{ duration: 0.5 }}
          className="relative"
        >
          <div className="bg-gray-900/80 backdrop-blur-xl border border-gray-800 rounded-2xl overflow-hidden">
            <div className="bg-gray-900 border-b border-gray-800 px-4 py-3 flex items-center gap-2">
              <div className="flex gap-2">
                <div className="w-3 h-3 rounded-full bg-red-500"></div>
                <div className="w-3 h-3 rounded-full bg-yellow-500"></div>
                <div className="w-3 h-3 rounded-full bg-green-500"></div>
              </div>
              <div className="flex-1 flex justify-center">
                <div className="bg-gray-800 rounded-lg px-4 py-1 text-sm text-gray-400">
                  workspace.buffaloprojects.com
                </div>
              </div>
            </div>

            <div className="p-8 min-h-[500px] bg-gradient-to-br from-gray-900 via-gray-900 to-purple-900/20">
              <AnimatePresence mode="wait">
                {isLoading ? (
                  <motion.div
                    initial={{ opacity: 0 }}
                    animate={{ opacity: 1 }}
                    exit={{ opacity: 0 }}
                    className="flex items-center justify-center min-h-[400px]"
                  >
                    <LoadingSpinner size="lg" message="Loading demo..." />
                  </motion.div>
                ) : (
                  <>
                    {activeTab === 'canvas' && <CanvasDemo key="canvas" />}
                    {activeTab === 'pivot' && <PivotDemo key="pivot" />}
                    {activeTab === 'journal' && <JournalDemo key="journal" />}
                  </>
                )}
              </AnimatePresence>
            </div>
          </div>

          <div className="absolute -top-20 -right-20 w-96 h-96 bg-purple-500/10 rounded-full blur-3xl"></div>
          <div className="absolute -bottom-20 -left-20 w-96 h-96 bg-blue-500/10 rounded-full blur-3xl"></div>
        </motion.div>
      </div>
    </section>
  );
};

// Canvas Demo Component
const CanvasDemo: React.FC = () => {
  const blocks = [
    { id: 'value', label: 'Value Propositions', content: 'AI-powered workspace tools' },
    { id: 'segments', label: 'Customer Segments', content: 'Buffalo entrepreneurs' },
    { id: 'channels', label: 'Channels', content: 'Direct online platform' },
    { id: 'relationships', label: 'Customer Relationships', content: 'Community-driven support' }
  ];

  return (
    <motion.div
      initial={{ opacity: 0 }}
      animate={{ opacity: 1 }}
      exit={{ opacity: 0 }}
      className="grid grid-cols-2 gap-4"
    >
      {blocks.map((block, index) => (
        <motion.div
          key={block.id}
          initial={{ opacity: 0, y: 20 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ delay: index * 0.1 }}
          className="bg-gray-800/50 backdrop-blur-sm border border-gray-700 rounded-xl p-6 hover:border-purple-500/50 transition-all duration-300"
        >
          <h4 className="text-sm font-semibold text-purple-400 mb-2">{block.label}</h4>
          <p className="text-gray-300">{block.content}</p>
        </motion.div>
      ))}
    </motion.div>
  );
};

// Pivot Demo Component
const PivotDemo: React.FC = () => {
  const pivots = [
    { date: 'Nov 2024', from: 'B2C Platform', to: 'B2B SaaS', change: 'major' },
    { date: 'Dec 2024', from: 'Subscription Model', to: 'Freemium Model', change: 'moderate' },
    { date: 'Jan 2025', from: 'Global Market', to: 'Buffalo Focus', change: 'strategic' }
  ];

  return (
    <motion.div
      initial={{ opacity: 0 }}
      animate={{ opacity: 1 }}
      exit={{ opacity: 0 }}
      className="space-y-6"
    >
      <div className="flex items-center justify-between mb-8">
        <h3 className="text-2xl font-bold text-white">Pivot Timeline</h3>
        <span className="text-sm text-gray-400">3 pivots tracked</span>
      </div>
      {pivots.map((pivot, index) => (
        <motion.div
          key={index}
          initial={{ opacity: 0, x: -20 }}
          animate={{ opacity: 1, x: 0 }}
          transition={{ delay: index * 0.15 }}
          className="flex items-center gap-6"
        >
          <div className="text-sm text-gray-500 w-20">{pivot.date}</div>
          <div className="flex-1 flex items-center gap-4">
            <div className="bg-gray-800 rounded-lg px-4 py-2 text-gray-300">{pivot.from}</div>
            {Icons.arrow}
            <div className="bg-gradient-to-r from-blue-500/20 to-purple-500/20 border border-purple-500/30 rounded-lg px-4 py-2 text-white">
              {pivot.to}
            </div>
            <span className={cn(
              'px-3 py-1 rounded-full text-xs',
              pivot.change === 'major' ? 'bg-red-500/20 text-red-400' :
              pivot.change === 'moderate' ? 'bg-yellow-500/20 text-yellow-400' :
              'bg-green-500/20 text-green-400'
            )}>
              {pivot.change}
            </span>
          </div>
        </motion.div>
      ))}
    </motion.div>
  );
};

// Journal Demo Component
const JournalDemo: React.FC = () => {
  const entries = [
    { date: 'Today', content: 'Met with potential co-founder. Exciting discussion about tech stack.' },
    { date: 'Yesterday', content: 'Validated problem with 10 customer interviews. Clear pain point identified.' },
    { date: '3 days ago', content: 'Completed market research. Buffalo has untapped potential in this space.' }
  ];

  return (
    <motion.div
      initial={{ opacity: 0 }}
      animate={{ opacity: 1 }}
      exit={{ opacity: 0 }}
      className="space-y-4"
    >
      <div className="mb-6">
        <h3 className="text-2xl font-bold text-white mb-2">Project Journal</h3>
        <p className="text-gray-400">Track your entrepreneurial journey</p>
      </div>
      {entries.map((entry, index) => (
        <motion.div
          key={index}
          initial={{ opacity: 0, y: 10 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ delay: index * 0.1 }}
          className="bg-gray-800/50 backdrop-blur-sm border border-gray-700 rounded-xl p-4 hover:border-blue-500/50 transition-all duration-300"
        >
          <div className="text-xs text-blue-400 mb-2">{entry.date}</div>
          <p className="text-gray-300">{entry.content}</p>
        </motion.div>
      ))}
    </motion.div>
  );
};

// Testimonials Section
const TestimonialsSection: React.FC = () => {
  const testimonials = [
    {
      name: 'Sarah Chen',
      role: 'Founder, TechBuffalo',
      content: 'The pivot tracking feature helped me understand when to change direction. Saved months of wasted effort.',
      image: '👩‍💼'
    },
    {
      name: 'Marcus Williams',
      role: 'Student Entrepreneur',
      content: 'Perfect for my entrepreneurship class. The code system means I can work from any computer on campus.',
      image: '👨‍🎓'
    },
    {
      name: 'Emily Rodriguez',
      role: 'Startup Advisor',
      content: 'Finally, a tool that captures the messy reality of building startups. The journal is invaluable.',
      image: '👩‍💻'
    }
  ];

  return (
    <section id="testimonials" className="py-32 px-6 bg-gradient-to-b from-black via-gray-900/50 to-black">
      <div className="max-w-7xl mx-auto">
        <motion.div
          initial={{ opacity: 0, y: 20 }}
          whileInView={{ opacity: 1, y: 0 }}
          className="text-center mb-16"
        >
          <h2 className="text-5xl font-bold mb-6">Trusted By Buffalo's Best</h2>
          <p className="text-xl text-gray-400">Join entrepreneurs who are building the future of Buffalo</p>
        </motion.div>

        <div className="grid md:grid-cols-3 gap-8">
          {testimonials.map((testimonial, index) => (
            <motion.div
              key={index}
              initial={{ opacity: 0, y: 20 }}
              whileInView={{ opacity: 1, y: 0 }}
              transition={{ delay: index * 0.1 }}
              whileHover={{ scale: 1.05 }}
              className="bg-gradient-to-br from-gray-900 to-gray-900/50 border border-gray-800 rounded-2xl p-8 hover:border-purple-500/30 transition-all duration-300"
            >
              <div className="flex items-center gap-4 mb-6">
                <div className="text-4xl">{testimonial.image}</div>
                <div>
                  <div className="font-semibold text-white">{testimonial.name}</div>
                  <div className="text-sm text-gray-400">{testimonial.role}</div>
                </div>
              </div>
              <p className="text-gray-300 italic">"{testimonial.content}"</p>
              <div className="mt-6 flex text-yellow-400">
                {'★★★★★'.split('').map((star, i) => (
                  <span key={i}>{star}</span>
                ))}
              </div>
            </motion.div>
          ))}
        </div>
      </div>
    </section>
  );
};

// CTA Section
const CTASection: React.FC = () => {
  const navigate = useNavigate();

  return (
    <section id="cta" className="py-32 px-6 relative overflow-hidden">
      <div className="absolute inset-0 bg-gradient-to-r from-blue-600/20 via-purple-600/20 to-blue-600/20"></div>
      <div className="absolute top-0 left-1/2 -translate-x-1/2 w-full h-px bg-gradient-to-r from-transparent via-purple-500 to-transparent"></div>
      <div className="absolute bottom-0 left-1/2 -translate-x-1/2 w-full h-px bg-gradient-to-r from-transparent via-blue-500 to-transparent"></div>

      <motion.div
        initial={{ opacity: 0, y: 20 }}
        whileInView={{ opacity: 1, y: 0 }}
        className="max-w-4xl mx-auto text-center relative z-10"
      >
        <h2 className="text-6xl font-bold mb-6 bg-gradient-to-r from-blue-400 via-purple-400 to-blue-400 bg-clip-text text-transparent">
          Ready to Build Something Amazing?
        </h2>
        <p className="text-2xl text-gray-300 mb-12">
          Join Buffalo's entrepreneurial revolution. Your workspace is waiting.
        </p>

        <div className="flex flex-col sm:flex-row gap-6 justify-center">
          <motion.button
            whileHover={{ scale: 1.05 }}
            whileTap={{ scale: 0.95 }}
            onClick={() => navigate('/create')}
            className="group px-8 py-4 bg-gradient-to-r from-blue-500 to-purple-500 rounded-full text-white font-semibold text-lg hover:shadow-2xl hover:shadow-purple-500/25 transition-all duration-300"
          >
            <span className="flex items-center gap-2">
              Start Your Workspace
              {Icons.arrow}
            </span>
          </motion.button>

          <motion.button
            whileHover={{ scale: 1.05 }}
            whileTap={{ scale: 0.95 }}
            onClick={() => navigate('/create?type=student')}
            className="px-8 py-4 bg-gray-900 border border-gray-700 rounded-full text-white font-semibold text-lg hover:bg-gray-800 hover:border-gray-600 transition-all duration-300"
          >
            <span className="flex items-center gap-2">
              <span className="text-2xl">🎓</span>
              I'm a Student
            </span>
          </motion.button>
        </div>

        <div className="mt-12 flex items-center justify-center gap-8 text-gray-400">
          <div className="flex items-center gap-2">
            {Icons.check}
            No Account Required
          </div>
          <div className="flex items-center gap-2">
            {Icons.check}
            100% Free
          </div>
          <div className="flex items-center gap-2">
            {Icons.check}
            Works Offline
          </div>
        </div>
      </motion.div>
    </section>
  );
};

// Footer
const Footer: React.FC = () => {
  return (
    <footer className="py-16 px-6 border-t border-gray-900">
      <div className="max-w-7xl mx-auto">
        <div className="grid md:grid-cols-4 gap-8 mb-12">
          <div>
            <div className="flex items-center gap-3 mb-4">
              {Icons.logo}
              <span className="text-xl font-bold bg-gradient-to-r from-blue-400 to-purple-400 bg-clip-text text-transparent">
                Buffalo Projects
              </span>
            </div>
            <p className="text-gray-400 text-sm">
              Empowering Buffalo's next generation of entrepreneurs
            </p>
          </div>

          <div>
            <h4 className="font-semibold text-white mb-4">Product</h4>
            <ul className="space-y-2 text-gray-400 text-sm">
              <li><a href="#features" className="hover:text-white transition-colors">Features</a></li>
              <li><a href="#features" className="hover:text-white transition-colors">Features</a></li>
              <li><a href="#demo" className="hover:text-white transition-colors">Demo</a></li>
              <li><a href="#cta" className="hover:text-white transition-colors">Get Started</a></li>
            </ul>
          </div>

          <div>
            <h4 className="font-semibold text-white mb-4">Community</h4>
            <ul className="space-y-2 text-gray-400 text-sm">
              <li><a href="/projects" className="hover:text-white transition-colors">Success Stories</a></li>
              <li><a href="/resources" className="hover:text-white transition-colors">Resources</a></li>
              <li><a href="/about" className="hover:text-white transition-colors">About</a></li>
              <li><a href="#" className="hover:text-white transition-colors">Contact</a></li>
            </ul>
          </div>

          <div>
            <h4 className="font-semibold text-white mb-4">Support</h4>
            <ul className="space-y-2 text-gray-400 text-sm">
              <li><a href="#" className="hover:text-white transition-colors">Help Center</a></li>
              <li><a href="#" className="hover:text-white transition-colors">Contact</a></li>
              <li><a href="#" className="hover:text-white transition-colors">Privacy</a></li>
              <li><a href="#" className="hover:text-white transition-colors">Terms</a></li>
            </ul>
          </div>
        </div>

        <div className="pt-8 border-t border-gray-900 flex flex-col sm:flex-row justify-between items-center gap-4">
          <div className="text-gray-400 text-sm">
            © 2025 Buffalo Projects. Built with 💙 in Buffalo, NY
          </div>
          <div className="flex gap-6">
            <a href="#" className="text-gray-400 hover:text-white transition-colors">
              <svg className="w-5 h-5" fill="currentColor" viewBox="0 0 24 24">
                <path d="M24 12.073c0-6.627-5.373-12-12-12s-12 5.373-12 12c0 5.99 4.388 10.954 10.125 11.854v-8.385H7.078v-3.47h3.047V9.43c0-3.007 1.792-4.669 4.533-4.669 1.312 0 2.686.235 2.686.235v2.953H15.83c-1.491 0-1.956.925-1.956 1.874v2.25h3.328l-.532 3.47h-2.796v8.385C19.612 23.027 24 18.062 24 12.073z"/>
              </svg>
            </a>
            <a href="#" className="text-gray-400 hover:text-white transition-colors">
              <svg className="w-5 h-5" fill="currentColor" viewBox="0 0 24 24">
                <path d="M23.953 4.57a10 10 0 01-2.825.775 4.958 4.958 0 002.163-2.723c-.951.555-2.005.959-3.127 1.184a4.92 4.92 0 00-8.384 4.482C7.69 8.095 4.067 6.13 1.64 3.162a4.822 4.822 0 00-.666 2.475c0 1.71.87 3.213 2.188 4.096a4.904 4.904 0 01-2.228-.616v.06a4.923 4.923 0 003.946 4.827 4.996 4.996 0 01-2.212.085 4.936 4.936 0 004.604 3.417 9.867 9.867 0 01-6.102 2.105c-.39 0-.779-.023-1.17-.067a13.995 13.995 0 007.557 2.209c9.053 0 13.998-7.496 13.998-13.985 0-.21 0-.42-.015-.63A9.935 9.935 0 0024 4.59z"/>
              </svg>
            </a>
            <a href="#" className="text-gray-400 hover:text-white transition-colors">
              <svg className="w-5 h-5" fill="currentColor" viewBox="0 0 24 24">
                <path d="M12 2.163c3.204 0 3.584.012 4.85.07 3.252.148 4.771 1.691 4.919 4.919.058 1.265.069 1.645.069 4.849 0 3.205-.012 3.584-.069 4.849-.149 3.225-1.664 4.771-4.919 4.919-1.266.058-1.644.07-4.85.07-3.204 0-3.584-.012-4.849-.07-3.26-.149-4.771-1.699-4.919-4.92-.058-1.265-.07-1.644-.07-4.849 0-3.204.013-3.583.07-4.849.149-3.227 1.664-4.771 4.919-4.919 1.266-.057 1.645-.069 4.849-.069zm0-2.163c-3.259 0-3.667.014-4.947.072-4.358.2-6.78 2.618-6.98 6.98-.059 1.281-.073 1.689-.073 4.948 0 3.259.014 3.668.072 4.948.2 4.358 2.618 6.78 6.98 6.98 1.281.058 1.689.072 4.948.072 3.259 0 3.668-.014 4.948-.072 4.354-.2 6.782-2.618 6.979-6.98.059-1.28.073-1.689.073-4.948 0-3.259-.014-3.667-.072-4.947-.196-4.354-2.617-6.78-6.979-6.98-1.281-.059-1.69-.073-4.949-.073zM5.838 12a6.162 6.162 0 1112.324 0 6.162 6.162 0 01-12.324 0zM12 16a4 4 0 110-8 4 4 0 010 8zm4.965-10.405a1.44 1.44 0 112.881.001 1.44 1.44 0 01-2.881-.001z"/>
              </svg>
            </a>
          </div>
        </div>
      </div>
    </footer>
  );
};

// Main Landing Page Component
const Landing: React.FC = () => {
  return (
    <div className="min-h-screen bg-black text-white overflow-x-hidden">
      <style>{keyframes}</style>
      <Navigation />
      <HeroSection />
      <FeaturesSection />
      <DemoSection />
      <TestimonialsSection />
      <CTASection />
      <Footer />
    </div>
  );
};

export default Landing;