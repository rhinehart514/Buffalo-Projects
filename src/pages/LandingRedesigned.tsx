/**
 * Buffalo Projects - Enterprise SaaS Landing Page
 * Desktop-first professional design with zero redundancy
 */

import React, { useState, useEffect } from 'react';
import { useNavigate } from 'react-router-dom';
import { ProjectService } from '../services/projectService';
// import type { Workspace } from '../types';

// ====================
// Interactive Demo Component
// ====================
const InteractiveDemo: React.FC = () => {
  const [activeCell, setActiveCell] = useState<string | null>(null);
  const [demoData, setDemoData] = useState<Record<string, string>>({});

  const canvasStructure = [
    { id: 'partners', label: 'Key Partners', row: 0, col: 0, color: 'blue' },
    { id: 'activities', label: 'Key Activities', row: 0, col: 1, color: 'purple' },
    { id: 'value', label: 'Value Propositions', row: 0, col: 2, color: 'green' },
    { id: 'relations', label: 'Customer Relations', row: 0, col: 3, color: 'yellow' },
    { id: 'segments', label: 'Customer Segments', row: 0, col: 4, color: 'orange' },
    { id: 'resources', label: 'Key Resources', row: 1, col: 0, color: 'pink' },
    { id: 'channels', label: 'Channels', row: 1, col: 2, color: 'cyan' },
    { id: 'costs', label: 'Cost Structure', row: 2, col: 0, colspan: 2, color: 'red' },
    { id: 'revenue', label: 'Revenue Streams', row: 2, col: 3, colspan: 2, color: 'emerald' }
  ];

  const sampleData = {
    partners: 'Local suppliers, Tech providers',
    activities: 'Platform development, Marketing',
    value: 'Fast delivery, Local focus',
    relations: 'Personal assistance, Community',
    segments: 'Buffalo residents, Students',
    resources: 'Tech team, Local knowledge',
    channels: 'Mobile app, Website',
    costs: 'Development, Operations, Marketing',
    revenue: 'Delivery fees, Subscriptions'
  };

  useEffect(() => {
    // Animate filling in the canvas
    const cells = Object.keys(sampleData);
    let index = 0;

    const fillInterval = setInterval(() => {
      if (index < cells.length) {
        const key = cells[index];
        setDemoData(prev => ({
          ...prev,
          [key]: sampleData[key as keyof typeof sampleData]
        }));
        setActiveCell(key);
        index++;
      } else {
        clearInterval(fillInterval);
        setActiveCell(null);
      }
    }, 800);

    return () => clearInterval(fillInterval);
  }, []);

  return (
    <div className="relative bg-black rounded-2xl border border-gray-800 p-8">
      <div className="flex items-center justify-between mb-6">
        <h3 className="text-lg font-semibold text-white">Business Model Canvas</h3>
        <div className="flex items-center gap-2">
          <span className="text-xs text-gray-500">AI-Powered</span>
          <div className="w-2 h-2 bg-green-500 rounded-full animate-pulse" />
        </div>
      </div>

      <div className="grid grid-cols-5 grid-rows-3 gap-3 h-96">
        {canvasStructure.map((cell) => (
          <div
            key={cell.id}
            className={`
              col-span-${cell.colspan || 1}
              row-span-1
              bg-gray-900 rounded-lg p-4
              border-2 transition-all duration-500
              ${activeCell === cell.id
                ? `border-${cell.color}-500 bg-${cell.color}-500/10 scale-105`
                : 'border-gray-800 hover:border-gray-700'}
              cursor-pointer
            `}
            style={{
              gridColumn: cell.colspan ? `span ${cell.colspan}` : undefined,
              gridRow: cell.row + 1,
              gridColumnStart: cell.col + 1
            }}
            onMouseEnter={() => setActiveCell(cell.id)}
            onMouseLeave={() => setActiveCell(null)}
          >
            <div className="text-xs font-medium text-gray-400 mb-2">{cell.label}</div>
            <div className="text-sm text-white">
              {demoData[cell.id] ? (
                <span className="animate-fadeIn">{demoData[cell.id]}</span>
              ) : (
                <span className="text-gray-600">Click to add...</span>
              )}
            </div>
          </div>
        ))}
      </div>
    </div>
  );
};

// ====================
// Main Landing Page Component
// ====================
const LandingRedesigned: React.FC = () => {
  const navigate = useNavigate();
  const [hasExistingCode, setHasExistingCode] = useState(false);
  const [projectCode, setProjectCode] = useState('');
  const [scrolled, setScrolled] = useState(false);

  useEffect(() => {
    const handleScroll = () => {
      setScrolled(window.scrollY > 20);
    };
    window.addEventListener('scroll', handleScroll);
    return () => window.removeEventListener('scroll', handleScroll);
  }, []);

  const handleCodeSubmit = (e: React.KeyboardEvent) => {
    if (e.key === 'Enter' && projectCode.length === 8) {
      if (ProjectService.validateProjectCode(projectCode)) {
        navigate(`/workspace/${projectCode}`);
      }
    }
  };

  const features = [
    {
      title: 'Business Model Canvas',
      description: 'Structure your entire business model in one visual workspace',
      icon: '🎯',
      stats: '9 key sections'
    },
    {
      title: 'AI Business Advisor',
      description: 'Get personalized insights based on Buffalo market data',
      icon: '🤖',
      stats: 'Real-time analysis'
    },
    {
      title: 'MVP Planner',
      description: 'Plan, validate, and launch your minimum viable product',
      icon: '🚀',
      stats: '30-day roadmap'
    },
    {
      title: 'Progress Tracking',
      description: 'Monitor milestones and detect pivots automatically',
      icon: '📈',
      stats: 'Weekly reports'
    },
    {
      title: 'Buffalo Network',
      description: 'Connect with local mentors, investors, and resources',
      icon: '🤝',
      stats: '500+ connections'
    },
    {
      title: 'Project Journal',
      description: 'Document your journey with timestamped entries',
      icon: '📝',
      stats: 'Unlimited entries'
    }
  ];

  const testimonials = [
    {
      name: 'Sarah Chen',
      role: 'Founder, TechBridge',
      content: 'The best workspace for Buffalo entrepreneurs. Period.',
      avatar: '👩‍💼'
    },
    {
      name: 'Mike Williams',
      role: 'CEO, LocalEats',
      content: 'Helped us pivot 3 times and find product-market fit.',
      avatar: '👨‍💼'
    },
    {
      name: 'Alex Rivera',
      role: 'Student, UB',
      content: 'Perfect for class projects and real startup ideas.',
      avatar: '👨‍🎓'
    }
  ];

  return (
    <div className="min-h-screen bg-black">

      {/* Navigation - Fixed and Clean */}
      <nav className={`fixed top-0 w-full z-50 transition-all duration-300 ${
        scrolled ? 'bg-black/95 backdrop-blur-xl border-b border-gray-800' : 'bg-transparent'
      }`}>
        <div className="max-w-7xl mx-auto px-6">
          <div className="h-16 flex items-center justify-between">

            {/* Logo */}
            <div className="flex items-center gap-3">
              <div className="w-8 h-8 bg-gradient-to-br from-blue-500 to-purple-600 rounded-lg" />
              <span className="text-lg font-semibold text-white">Buffalo Projects</span>
            </div>

            {/* Desktop Navigation */}
            <div className="hidden lg:flex items-center gap-8">
              <a href="#demo" className="text-gray-400 hover:text-white transition text-sm">Demo</a>
              <a href="#features" className="text-gray-400 hover:text-white transition text-sm">Features</a>
              <a href="#testimonials" className="text-gray-400 hover:text-white transition text-sm">Stories</a>
              <a href="/about" className="text-gray-400 hover:text-white transition text-sm">About</a>
            </div>

            {/* Actions */}
            <div className="flex items-center gap-4">
              {!hasExistingCode ? (
                <>
                  <button
                    onClick={() => setHasExistingCode(true)}
                    className="hidden sm:block text-sm text-gray-400 hover:text-white transition"
                  >
                    Have a code?
                  </button>
                  <button
                    onClick={() => navigate('/workspace/new')}
                    className="px-4 py-2 bg-white text-black text-sm font-medium rounded-lg hover:bg-gray-100 transition"
                  >
                    Start Free
                  </button>
                </>
              ) : (
                <div className="flex items-center gap-2">
                  <input
                    type="text"
                    value={projectCode}
                    onChange={(e) => setProjectCode(e.target.value.toUpperCase())}
                    onKeyDown={handleCodeSubmit}
                    placeholder="BUF-XXXX"
                    className="w-28 px-3 py-2 bg-gray-900 border border-gray-700 rounded-lg text-sm text-white font-mono focus:outline-none focus:border-blue-500"
                    autoFocus
                  />
                  <button
                    onClick={() => {
                      setHasExistingCode(false);
                      setProjectCode('');
                    }}
                    className="text-gray-400 hover:text-white"
                  >
                    ✕
                  </button>
                </div>
              )}
            </div>
          </div>
        </div>
      </nav>

      {/* Hero Section - Clean and Focused */}
      <section className="relative pt-32 pb-20 px-6 overflow-hidden">
        {/* Background Gradient */}
        <div className="absolute inset-0 bg-gradient-to-b from-blue-500/5 via-transparent to-transparent" />

        <div className="max-w-7xl mx-auto relative">
          <div className="text-center max-w-4xl mx-auto mb-16">
            {/* Badge */}
            <div className="inline-flex items-center gap-2 px-3 py-1.5 bg-blue-500/10 border border-blue-500/20 rounded-full mb-8">
              <div className="w-2 h-2 bg-blue-500 rounded-full animate-pulse" />
              <span className="text-xs text-blue-400 font-medium">Trusted by 150+ Buffalo Startups</span>
            </div>

            {/* Headline */}
            <h1 className="text-5xl lg:text-7xl font-bold text-white mb-6 tracking-tight">
              Build Your Startup
              <span className="block text-transparent bg-clip-text bg-gradient-to-r from-blue-400 to-purple-400 mt-2">
                in Buffalo
              </span>
            </h1>

            {/* Subheadline */}
            <p className="text-xl text-gray-400 mb-10 leading-relaxed max-w-2xl mx-auto">
              The complete workspace platform for Buffalo entrepreneurs.
              Map your business model, track progress, and connect with the local ecosystem.
            </p>

            {/* Primary CTA */}
            <div className="flex flex-col sm:flex-row items-center justify-center gap-4">
              <button
                onClick={() => navigate('/workspace/new')}
                className="group px-8 py-4 bg-white text-black font-semibold rounded-xl hover:bg-gray-100 transition flex items-center gap-2"
              >
                Create Your Workspace
                <span className="group-hover:translate-x-1 transition">→</span>
              </button>
              <a
                href="#demo"
                className="px-8 py-4 text-white font-medium hover:text-gray-300 transition"
              >
                See How It Works
              </a>
            </div>

            {/* Trust Indicators */}
            <div className="flex items-center justify-center gap-8 mt-8 text-sm text-gray-500">
              <span className="flex items-center gap-1">
                ✓ <span>No credit card</span>
              </span>
              <span className="flex items-center gap-1">
                ✓ <span>30-second setup</span>
              </span>
              <span className="flex items-center gap-1">
                ✓ <span>Free forever</span>
              </span>
            </div>
          </div>
        </div>
      </section>

      {/* Interactive Demo Section */}
      <section id="demo" className="py-20 px-6 border-t border-gray-800">
        <div className="max-w-7xl mx-auto">
          <div className="text-center mb-12">
            <h2 className="text-3xl font-bold text-white mb-4">
              Watch Your Ideas Take Shape
            </h2>
            <p className="text-lg text-gray-400">
              Our AI-powered canvas helps structure your business model in real-time
            </p>
          </div>

          <InteractiveDemo />

          <div className="text-center mt-8">
            <button
              onClick={() => navigate('/workspace/new')}
              className="text-blue-400 hover:text-blue-300 font-medium transition"
            >
              Try it yourself →
            </button>
          </div>
        </div>
      </section>

      {/* Features Grid - No Redundancy */}
      <section id="features" className="py-20 px-6 bg-gray-950">
        <div className="max-w-7xl mx-auto">
          <div className="text-center mb-12">
            <h2 className="text-3xl font-bold text-white mb-4">
              Everything You Need to Succeed
            </h2>
            <p className="text-lg text-gray-400">
              Professional tools designed for serious entrepreneurs
            </p>
          </div>

          <div className="grid md:grid-cols-2 lg:grid-cols-3 gap-6">
            {features.map((feature, idx) => (
              <div
                key={idx}
                className="group p-6 bg-black border border-gray-800 rounded-xl hover:border-gray-700 transition"
              >
                <div className="text-3xl mb-4">{feature.icon}</div>
                <h3 className="text-lg font-semibold text-white mb-2">{feature.title}</h3>
                <p className="text-sm text-gray-400 mb-3">{feature.description}</p>
                <div className="text-xs text-blue-400 font-medium">{feature.stats}</div>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* Testimonials - Social Proof */}
      <section id="testimonials" className="py-20 px-6 border-t border-gray-800">
        <div className="max-w-7xl mx-auto">
          <div className="text-center mb-12">
            <h2 className="text-3xl font-bold text-white mb-4">
              Buffalo Success Stories
            </h2>
            <p className="text-lg text-gray-400">
              Join entrepreneurs already building with us
            </p>
          </div>

          <div className="grid md:grid-cols-3 gap-6">
            {testimonials.map((testimonial, idx) => (
              <div
                key={idx}
                className="p-6 bg-gray-900 rounded-xl"
              >
                <div className="flex items-center gap-3 mb-4">
                  <div className="text-2xl">{testimonial.avatar}</div>
                  <div>
                    <div className="text-sm font-semibold text-white">{testimonial.name}</div>
                    <div className="text-xs text-gray-400">{testimonial.role}</div>
                  </div>
                </div>
                <p className="text-sm text-gray-300 italic">"{testimonial.content}"</p>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* Final CTA - Single Clear Action */}
      <section className="py-20 px-6 bg-gradient-to-b from-gray-950 to-black">
        <div className="max-w-4xl mx-auto text-center">
          <h2 className="text-3xl font-bold text-white mb-4">
            Ready to Build Your Business?
          </h2>
          <p className="text-lg text-gray-400 mb-8">
            Join Buffalo's entrepreneurial community today
          </p>
          <button
            onClick={() => navigate('/workspace/new')}
            className="px-8 py-4 bg-blue-600 hover:bg-blue-500 text-white font-semibold rounded-xl transition"
          >
            Get Started Free
          </button>
        </div>
      </section>

      {/* Footer - Minimal */}
      <footer className="py-8 px-6 border-t border-gray-800">
        <div className="max-w-7xl mx-auto flex items-center justify-between text-sm text-gray-400">
          <span>© 2024 Buffalo Projects</span>
          <div className="flex items-center gap-6">
            <a href="/privacy" className="hover:text-white transition">Privacy</a>
            <a href="/terms" className="hover:text-white transition">Terms</a>
          </div>
        </div>
      </footer>

      <style>{`
        @keyframes fadeIn {
          from { opacity: 0; transform: translateY(10px); }
          to { opacity: 1; transform: translateY(0); }
        }
        .animate-fadeIn {
          animation: fadeIn 0.5s ease-out;
        }
      `}</style>
    </div>
  );
};

export default LandingRedesigned;