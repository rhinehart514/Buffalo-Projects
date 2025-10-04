import React, { useState } from 'react';
import { useNavigate } from 'react-router-dom';

// Fixed Landing Page with proper styles
const LandingFixed: React.FC = () => {
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const navigate = useNavigate();

  return (
    <div
      className="min-h-screen bg-black text-white"
      style={{
        minHeight: '100vh',
        backgroundColor: '#000000',
        color: '#ffffff',
        fontFamily: "'Inter', -apple-system, BlinkMacSystemFont, 'Segoe UI', sans-serif"
      }}
    >
      {/* Navigation */}
      <nav
        className="fixed top-0 left-0 right-0 bg-black/90 backdrop-blur-md border-b border-white/10 z-50"
        style={{
          position: 'fixed',
          top: 0,
          left: 0,
          right: 0,
          backgroundColor: 'rgba(0, 0, 0, 0.9)',
          backdropFilter: 'blur(12px)',
          borderBottom: '1px solid rgba(255, 255, 255, 0.1)',
          zIndex: 50
        }}
      >
        <div
          className="max-w-6xl mx-auto px-6 h-16 flex items-center justify-between"
          style={{
            maxWidth: '72rem',
            margin: '0 auto',
            padding: '0 1.5rem',
            height: '4rem',
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'space-between'
          }}
        >
          {/* Logo */}
          <div
            onClick={() => navigate('/')}
            className="flex items-center gap-3 cursor-pointer"
          >
            <div className="w-10 h-10 bg-blue-500 rounded-lg flex items-center justify-center text-xl font-bold">
              B
            </div>
            <span className="text-lg font-semibold">Buffalo Projects</span>
          </div>

          {/* Desktop Navigation - Web First */}
          <div className="hidden md:flex items-center gap-8">
            <nav className="flex items-center gap-6">
              <button
                onClick={() => navigate('/projects')}
                className="text-white/80 hover:text-white text-sm font-medium transition-colors"
              >
                Projects
              </button>
              <button
                onClick={() => navigate('/resources')}
                className="text-white/80 hover:text-white text-sm font-medium transition-colors"
              >
                Resources
              </button>
              <button
                onClick={() => navigate('/about')}
                className="text-white/80 hover:text-white text-sm font-medium transition-colors"
              >
                About
              </button>
            </nav>
            <div className="flex items-center gap-3">
              <button
                onClick={() => navigate('/signin')}
                className="px-4 py-2 text-white/80 hover:text-white text-sm font-medium transition-colors"
              >
                Sign In
              </button>
              <button
                onClick={() => navigate('/create')}
                className="px-4 py-2 bg-blue-500 hover:bg-blue-600 text-white text-sm font-medium rounded-lg transition-colors"
              >
                Start Free
              </button>
            </div>
          </div>

          {/* Mobile Menu Button */}
          <button
            onClick={() => setMobileMenuOpen(!mobileMenuOpen)}
            className="md:hidden p-2 text-white"
            aria-label="Toggle menu"
          >
            <svg width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
              {mobileMenuOpen ? (
                <path d="M6 18L18 6M6 6l12 12" />
              ) : (
                <path d="M3 12h18M3 6h18M3 18h18" />
              )}
            </svg>
          </button>
        </div>

        {/* Mobile Menu - Complete Navigation */}
        {mobileMenuOpen && (
          <div className="bg-black/95 border-t border-white/10 p-6 md:hidden">
            <div className="space-y-4">
              <button
                onClick={() => { navigate('/projects'); setMobileMenuOpen(false); }}
                className="block w-full text-left px-4 py-2 text-white/80 hover:text-white text-sm font-medium transition-colors"
              >
                Projects
              </button>
              <button
                onClick={() => { navigate('/resources'); setMobileMenuOpen(false); }}
                className="block w-full text-left px-4 py-2 text-white/80 hover:text-white text-sm font-medium transition-colors"
              >
                Resources
              </button>
              <button
                onClick={() => { navigate('/about'); setMobileMenuOpen(false); }}
                className="block w-full text-left px-4 py-2 text-white/80 hover:text-white text-sm font-medium transition-colors"
              >
                About
              </button>
              <button
                onClick={() => { navigate('/signin'); setMobileMenuOpen(false); }}
                className="block w-full text-left px-4 py-2 text-white/80 hover:text-white text-sm font-medium transition-colors"
              >
                Sign In
              </button>
              <button
                onClick={() => { navigate('/create'); setMobileMenuOpen(false); }}
                className="w-full px-4 py-3 bg-blue-500 hover:bg-blue-600 text-white text-sm font-medium rounded-lg transition-colors mt-4"
              >
                Start Free
              </button>
            </div>
          </div>
        )}
      </nav>

      {/* Hero Section - Buffalo-Themed Design */}
      <section className="relative pt-24 md:pt-32 pb-16 md:pb-20 px-6 overflow-hidden">
        {/* Background Elements */}
        <div className="absolute inset-0">
          {/* Animated Buffalo Silhouette Background */}
          <div className="absolute top-20 right-0 w-96 h-96 opacity-5">
            <svg viewBox="0 0 400 400" className="w-full h-full">
              <path
                d="M100 200 Q150 150 250 180 Q300 160 350 200 Q320 250 250 240 Q180 260 100 200 Z"
                fill="currentColor"
                className="text-blue-500"
              />
              <circle cx="180" cy="180" r="8" fill="currentColor" className="text-orange-500" />
              <path
                d="M160 170 Q170 160 180 170"
                stroke="currentColor"
                strokeWidth="3"
                fill="none"
                className="text-orange-500"
              />
            </svg>
          </div>

          {/* Gradient Orbs */}
          <div className="absolute top-32 left-20 w-64 h-64 bg-gradient-to-br from-blue-500/20 to-cyan-500/20 rounded-full blur-3xl animate-pulse"></div>
          <div className="absolute bottom-32 right-20 w-80 h-80 bg-gradient-to-br from-orange-500/20 to-red-500/20 rounded-full blur-3xl animate-pulse delay-1000"></div>
        </div>

        <div className="max-w-7xl mx-auto relative z-10">
          <div className="text-center max-w-5xl mx-auto">
            {/* Buffalo Badge */}
            <div className="inline-flex items-center gap-2 px-4 py-2 bg-gradient-to-r from-orange-500/20 to-red-500/20 rounded-full border border-orange-500/30 mb-6">
              <span className="text-2xl">🦬</span>
              <span className="text-sm font-medium text-orange-300">Built in Buffalo, NY</span>
            </div>

            {/* Headline with Buffalo Flair */}
            <h1 className="text-4xl md:text-6xl lg:text-7xl font-bold mb-6 leading-tight">
              Build Your{' '}
              <span className="bg-gradient-to-r from-orange-400 via-red-500 to-blue-500 bg-clip-text text-transparent">
                Buffalo Empire
              </span>
            </h1>

            {/* Subheadline with Personality */}
            <p className="text-lg md:text-xl lg:text-2xl text-gray-300 max-w-4xl mx-auto mb-8 leading-relaxed">
              Where <span className="text-orange-400 font-semibold">grit meets innovation</span>.
              The entrepreneurial platform built by Buffalo founders, for ambitious builders everywhere.
            </p>

            {/* Animated Features Grid */}
            <div className="hidden md:grid grid-cols-3 gap-6 max-w-2xl mx-auto mb-12">
              <div className="group p-4 rounded-xl bg-gradient-to-br from-blue-500/10 to-cyan-500/10 border border-blue-500/20 hover:border-blue-400/40 transition-all duration-300">
                <div className="text-2xl mb-2">⚡</div>
                <div className="text-sm font-medium text-blue-300">Lightning Fast</div>
                <div className="text-xs text-gray-400">Build at Buffalo speed</div>
              </div>
              <div className="group p-4 rounded-xl bg-gradient-to-br from-orange-500/10 to-red-500/10 border border-orange-500/20 hover:border-orange-400/40 transition-all duration-300">
                <div className="text-2xl mb-2">🧠</div>
                <div className="text-sm font-medium text-orange-300">Never Forget</div>
                <div className="text-xs text-gray-400">Persistent memory</div>
              </div>
              <div className="group p-4 rounded-xl bg-gradient-to-br from-purple-500/10 to-pink-500/10 border border-purple-500/20 hover:border-purple-400/40 transition-all duration-300">
                <div className="text-2xl mb-2">🤝</div>
                <div className="text-sm font-medium text-purple-300">Buffalo Strong</div>
                <div className="text-xs text-gray-400">Community-driven</div>
              </div>
            </div>
          </div>

          {/* CTA Section - Web Optimized */}
          <div className="flex flex-col sm:flex-row justify-center items-center gap-4 max-w-lg mx-auto">
            <button
              onClick={() => navigate('/create')}
              className="w-full sm:w-auto px-8 py-4 bg-blue-500 hover:bg-blue-600 text-white text-lg font-semibold rounded-xl transition-colors inline-flex items-center justify-center gap-3"
            >
              Start Building Free
              <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
                <path d="M5 12h14M12 5l7 7-7 7" />
              </svg>
            </button>
            <button
              onClick={() => navigate('/projects')}
              className="w-full sm:w-auto px-8 py-4 border border-white/20 hover:border-white/40 text-white hover:bg-white/5 text-lg font-medium rounded-xl transition-all inline-flex items-center justify-center gap-3"
            >
              View Projects
              <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
                <path d="M1 12s4-8 11-8 11 8 11 8-4 8-11 8-11-8-11-8z"></path>
                <circle cx="12" cy="12" r="3"></circle>
              </svg>
            </button>
          </div>

          {/* Trust Indicators */}
          <div style={{
            display: 'flex',
            flexWrap: 'wrap',
            gap: '24px',
            justifyContent: 'center',
            marginTop: '48px',
            fontSize: '14px',
            color: '#6b7280'
          }}>
          </div>
        </div>
      </section>

      {/* Features Section - Minimalist */}
      <section className="py-20 px-6">
        <div className="max-w-4xl mx-auto">
          <h2 className="text-4xl md:text-5xl font-bold text-center mb-4">
            Everything You Need
          </h2>
          <p className="text-lg text-gray-400 text-center mb-16">
            Professional tools for Buffalo entrepreneurs
          </p>

          <div className="grid md:grid-cols-3 gap-8">
            {[
              { title: 'Business Canvas', desc: 'Visualize your business model' },
              { title: 'AI Advisor', desc: 'Get personalized insights' },
              { title: 'Progress Tracking', desc: 'Monitor your journey' }
            ].map((feature, idx) => (
              <div key={idx} className="text-center">
                <h3 className="text-xl font-semibold mb-3">{feature.title}</h3>
                <p className="text-gray-400">{feature.desc}</p>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* Buffalo Story Section */}
      <section className="py-20 px-6 relative overflow-hidden">
        {/* Background Pattern */}
        <div className="absolute inset-0 opacity-5">
          <div className="absolute inset-0" style={{
            backgroundImage: 'radial-gradient(circle at 1px 1px, rgba(255,255,255,0.3) 1px, transparent 0)',
            backgroundSize: '20px 20px'
          }}></div>
        </div>

        <div className="max-w-4xl mx-auto text-center relative z-10">
          <div className="inline-flex items-center gap-2 px-4 py-2 bg-gradient-to-r from-blue-500/20 to-cyan-500/20 rounded-full border border-blue-500/30 mb-8">
            <span className="text-xl">❄️</span>
            <span className="text-sm font-medium text-blue-300">Born in the Snow Belt</span>
          </div>

          <h2 className="text-3xl md:text-4xl font-bold mb-6">
            Built by Buffalo <span className="text-orange-400">Grit</span>
          </h2>

          <p className="text-lg text-gray-300 mb-8 leading-relaxed max-w-3xl mx-auto">
            We know what it's like to build something from nothing in a city that's been counted out.
            This platform was forged in Buffalo winters and summer hustle—made for founders who don't quit.
          </p>

          <div className="grid md:grid-cols-3 gap-6 max-w-2xl mx-auto">
            <div className="text-center p-6 rounded-xl bg-gradient-to-br from-orange-500/10 to-red-500/10 border border-orange-500/20">
              <div className="text-3xl mb-3">🏗️</div>
              <h3 className="font-semibold text-orange-300 mb-2">Always Building</h3>
              <p className="text-sm text-gray-400">Like our city, we're always under construction and getting better.</p>
            </div>

            <div className="text-center p-6 rounded-xl bg-gradient-to-br from-blue-500/10 to-cyan-500/10 border border-blue-500/20">
              <div className="text-3xl mb-3">❄️</div>
              <h3 className="font-semibold text-blue-300 mb-2">Winter Tested</h3>
              <p className="text-sm text-gray-400">If it works in Buffalo, it works anywhere in the world.</p>
            </div>

            <div className="text-center p-6 rounded-xl bg-gradient-to-br from-purple-500/10 to-pink-500/10 border border-purple-500/20">
              <div className="text-3xl mb-3">🤝</div>
              <h3 className="font-semibold text-purple-300 mb-2">Genuine Support</h3>
              <p className="text-sm text-gray-400">No fake networking. Real people building real businesses.</p>
            </div>
          </div>
        </div>
      </section>

      {/* Social Proof Section */}
      <section className="py-16 px-6 bg-gradient-to-r from-gray-900/50 to-black/50">
        <div className="max-w-6xl mx-auto">
          <div className="text-center mb-12">
            <h2 className="text-2xl md:text-3xl font-bold mb-4">
              Join Buffalo's <span className="text-orange-400">Rising Tide</span>
            </h2>
            <p className="text-gray-400">Local founders building the future</p>
          </div>

          <div className="grid md:grid-cols-3 gap-8 text-center">
            <div className="p-6">
              <div className="text-3xl font-bold text-blue-400 mb-2">500+</div>
              <div className="text-gray-300 font-medium mb-1">Business Models</div>
              <div className="text-sm text-gray-500">Created and refined</div>
            </div>

            <div className="p-6">
              <div className="text-3xl font-bold text-orange-400 mb-2">50+</div>
              <div className="text-gray-300 font-medium mb-1">Local Founders</div>
              <div className="text-sm text-gray-500">Building their dreams</div>
            </div>

            <div className="p-6">
              <div className="text-3xl font-bold text-purple-400 mb-2">∞</div>
              <div className="text-gray-300 font-medium mb-1">Buffalo Spirit</div>
              <div className="text-sm text-gray-500">Unlimited potential</div>
            </div>
          </div>
        </div>
      </section>

      {/* Final CTA Section */}
      <section className="py-20 px-6 relative overflow-hidden">
        {/* Animated Background */}
        <div className="absolute inset-0">
          <div className="absolute top-10 left-10 w-32 h-32 bg-gradient-to-br from-orange-500/20 to-red-500/20 rounded-full blur-2xl animate-pulse"></div>
          <div className="absolute bottom-10 right-10 w-40 h-40 bg-gradient-to-br from-blue-500/20 to-cyan-500/20 rounded-full blur-2xl animate-pulse delay-1000"></div>
        </div>

        <div className="max-w-4xl mx-auto text-center relative z-10">
          <h2 className="text-4xl md:text-5xl font-bold mb-6 leading-tight">
            Ready to Build Your
            <br />
            <span className="bg-gradient-to-r from-orange-400 via-red-500 to-blue-500 bg-clip-text text-transparent">
              Buffalo Legacy?
            </span>
          </h2>

          <p className="text-xl text-gray-300 mb-10 max-w-2xl mx-auto">
            Join the movement. Start building something that matters.
            No meetings, no barriers—just you and your vision.
          </p>

          <div className="flex flex-col sm:flex-row justify-center items-center gap-4 max-w-md mx-auto">
            <button
              onClick={() => navigate('/create')}
              className="w-full sm:w-auto px-10 py-4 bg-gradient-to-r from-orange-500 to-red-500 hover:from-orange-600 hover:to-red-600 text-white text-lg font-bold rounded-xl transition-all duration-300 transform hover:scale-105 shadow-xl hover:shadow-orange-500/25"
            >
              Start Building Free 🦬
            </button>
          </div>

          {/* Trust Badge */}
          <div className="mt-12 flex justify-center">
            <div className="inline-flex items-center gap-3 px-6 py-3 bg-gray-900/60 border border-gray-700/50 rounded-full">
              <div className="w-2 h-2 bg-green-400 rounded-full animate-pulse"></div>
              <span className="text-sm text-gray-400">
                Free forever • No credit card • Made in Buffalo
              </span>
            </div>
          </div>
        </div>
      </section>

      {/* Footer */}
      <footer className="border-t border-gray-800 py-12 px-6">
        <div className="max-w-6xl mx-auto">
          <div className="grid md:grid-cols-4 gap-8 mb-8">
            {/* Brand */}
            <div className="md:col-span-2">
              <div className="flex items-center gap-3 mb-4">
                <div className="w-10 h-10 bg-blue-500 rounded-lg flex items-center justify-center text-xl font-bold">
                  B
                </div>
                <span className="text-lg font-semibold">Buffalo Projects</span>
              </div>
              <p className="text-gray-400 mb-4 max-w-md">
                The entrepreneurial platform built by Buffalo founders, for ambitious builders everywhere.
              </p>
              <div className="text-sm text-gray-500">
                Made with ❤️ in Buffalo, NY
              </div>
            </div>

            {/* Links */}
            <div>
              <h4 className="font-semibold mb-4">Platform</h4>
              <div className="space-y-2 text-gray-400">
                <button onClick={() => navigate('/projects')} className="block hover:text-white transition-colors">Projects</button>
                <button onClick={() => navigate('/resources')} className="block hover:text-white transition-colors">Resources</button>
                <button onClick={() => navigate('/about')} className="block hover:text-white transition-colors">About</button>
              </div>
            </div>

            <div>
              <h4 className="font-semibold mb-4">Community</h4>
              <div className="space-y-2 text-gray-400">
                <a href="#" className="block hover:text-white transition-colors">Buffalo Startup Scene</a>
                <a href="#" className="block hover:text-white transition-colors">Local Events</a>
                <a href="#" className="block hover:text-white transition-colors">Success Stories</a>
              </div>
            </div>
          </div>

          <div className="border-t border-gray-800 pt-8 flex flex-col md:flex-row justify-between items-center">
            <div className="text-gray-500 text-sm mb-4 md:mb-0">
              © 2024 Buffalo Projects. Built for the 716.
            </div>
            <div className="flex items-center gap-4 text-gray-500 text-sm">
              <span className="flex items-center gap-1">
                <span className="text-orange-400">🦬</span>
                Buffalo Strong
              </span>
            </div>
          </div>
        </div>
      </footer>
    </div>
  );
};

export default LandingFixed;