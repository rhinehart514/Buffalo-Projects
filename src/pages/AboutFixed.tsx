import React, { useState } from 'react';
import { useNavigate } from 'react-router-dom';

// About Page with Buffalo personality and consistent design
const AboutFixed: React.FC = () => {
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
      {/* Navigation - Consistent with Landing */}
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

          {/* Desktop Navigation */}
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
                className="text-white text-sm font-medium border-b border-orange-400"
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

        {/* Mobile Menu */}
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
                className="block w-full text-left px-4 py-2 text-white text-sm font-medium border-l-2 border-orange-400"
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

      {/* Hero Section */}
      <section className="relative pt-24 md:pt-32 pb-20 px-6 overflow-hidden">
        {/* Background Elements */}
        <div className="absolute inset-0">
          <div className="absolute top-20 right-10 w-80 h-80 bg-gradient-to-br from-orange-500/20 to-red-500/20 rounded-full blur-3xl animate-pulse"></div>
          <div className="absolute bottom-20 left-10 w-64 h-64 bg-gradient-to-br from-blue-500/20 to-cyan-500/20 rounded-full blur-3xl animate-pulse delay-1000"></div>
        </div>

        <div className="max-w-4xl mx-auto text-center relative z-10">
          {/* Buffalo Badge */}
          <div className="inline-flex items-center gap-2 px-4 py-2 bg-gradient-to-r from-orange-500/20 to-red-500/20 rounded-full border border-orange-500/30 mb-8">
            <span className="text-2xl">🦬</span>
            <span className="text-sm font-medium text-orange-300">Our Story</span>
          </div>

          <h1 className="text-4xl md:text-6xl font-bold mb-6 leading-tight">
            Built by <span className="bg-gradient-to-r from-orange-400 via-red-500 to-blue-500 bg-clip-text text-transparent">Buffalo Founders</span>
          </h1>

          <p className="text-xl text-gray-300 max-w-3xl mx-auto leading-relaxed">
            We're not another Silicon Valley startup. We're Buffalo entrepreneurs who believe great businesses
            can be built anywhere—especially in cities that know what real grit looks like.
          </p>
        </div>
      </section>

      {/* Story Section */}
      <section className="py-20 px-6">
        <div className="max-w-6xl mx-auto">
          <div className="grid lg:grid-cols-2 gap-16 items-center">
            {/* Text Content */}
            <div>
              <h2 className="text-3xl md:text-4xl font-bold mb-6">
                Why <span className="text-orange-400">Buffalo?</span>
              </h2>

              <div className="space-y-6 text-lg text-gray-300 leading-relaxed">
                <p>
                  Buffalo is a city of builders. From the Erie Canal to the steel mills,
                  we've always been about getting things done. But for too long, our entrepreneurs
                  have had to look elsewhere for the tools and community they need.
                </p>

                <p>
                  That ends now. Buffalo Projects is built by local founders who understand
                  the unique challenges of building a business outside the typical startup hubs.
                  We know what it's like to bootstrap, to grind through harsh winters,
                  and to prove that innovation doesn't require a Silicon Valley address.
                </p>

                <p>
                  Every feature we build is tested by real Buffalo entrepreneurs working on
                  real businesses. This isn't theoretical—it's practical tools for people
                  who mean business.
                </p>
              </div>

              <div className="mt-8 p-6 bg-gradient-to-r from-orange-500/10 to-red-500/10 border border-orange-500/20 rounded-xl">
                <div className="flex items-center gap-3 mb-3">
                  <span className="text-2xl">💪</span>
                  <h3 className="text-xl font-semibold text-orange-300">The Buffalo Way</h3>
                </div>
                <p className="text-gray-300">
                  No fluff, no fake networking, no pretending failure isn't real.
                  Just honest tools for honest entrepreneurs building something that matters.
                </p>
              </div>
            </div>

            {/* Visual Element */}
            <div className="relative">
              <div className="bg-gradient-to-br from-gray-900 to-black rounded-2xl p-8 border border-gray-700/50">
                <div className="text-center mb-8">
                  <div className="w-20 h-20 bg-gradient-to-br from-orange-500 to-red-500 rounded-full mx-auto mb-4 flex items-center justify-center text-3xl">
                    🏙️
                  </div>
                  <h3 className="text-2xl font-bold text-white mb-2">Buffalo, NY</h3>
                  <p className="text-gray-400">The 716</p>
                </div>

                <div className="grid grid-cols-2 gap-4 text-center">
                  <div className="p-4 bg-blue-500/10 rounded-lg border border-blue-500/20">
                    <div className="text-xl font-bold text-blue-400">-20°F</div>
                    <div className="text-sm text-gray-400">Winter tested</div>
                  </div>
                  <div className="p-4 bg-orange-500/10 rounded-lg border border-orange-500/20">
                    <div className="text-xl font-bold text-orange-400">100%</div>
                    <div className="text-sm text-gray-400">No quit attitude</div>
                  </div>
                  <div className="p-4 bg-purple-500/10 rounded-lg border border-purple-500/20">
                    <div className="text-xl font-bold text-purple-400">1901</div>
                    <div className="text-sm text-gray-400">Pan-Am legacy</div>
                  </div>
                  <div className="p-4 bg-green-500/10 rounded-lg border border-green-500/20">
                    <div className="text-xl font-bold text-green-400">∞</div>
                    <div className="text-sm text-gray-400">Buffalo spirit</div>
                  </div>
                </div>
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* Team Section */}
      <section className="py-20 px-6 bg-gradient-to-r from-gray-900/30 to-black/30">
        <div className="max-w-4xl mx-auto text-center">
          <h2 className="text-3xl md:text-4xl font-bold mb-4">
            Meet the <span className="text-blue-400">Founders</span>
          </h2>
          <p className="text-lg text-gray-400 mb-12">
            Buffalo entrepreneurs building for Buffalo entrepreneurs
          </p>

          <div className="bg-gradient-to-br from-gray-900 to-black rounded-2xl p-8 border border-gray-700/50">
            <div className="flex flex-col md:flex-row items-center gap-8">
              <div className="w-24 h-24 bg-gradient-to-br from-blue-500 to-cyan-500 rounded-full flex items-center justify-center text-2xl font-bold">
                JR
              </div>

              <div className="text-center md:text-left flex-1">
                <h3 className="text-2xl font-bold text-white mb-2">Jacob Rhinehart</h3>
                <p className="text-blue-400 font-medium mb-4">Founder & Lead Developer</p>
                <p className="text-gray-300 leading-relaxed">
                  Buffalo native who's been building businesses since high school.
                  Former Wall Street, current Main Street. Believes the next great American
                  companies will come from cities like Buffalo—places where people know
                  how to work hard and build things that last.
                </p>
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* Values Section */}
      <section className="py-20 px-6">
        <div className="max-w-6xl mx-auto">
          <div className="text-center mb-16">
            <h2 className="text-3xl md:text-4xl font-bold mb-4">
              Our <span className="text-orange-400">Values</span>
            </h2>
            <p className="text-lg text-gray-400">
              What we stand for, Buffalo style
            </p>
          </div>

          <div className="grid md:grid-cols-3 gap-8">
            <div className="text-center p-8 bg-gradient-to-br from-blue-500/10 to-cyan-500/10 border border-blue-500/20 rounded-xl">
              <div className="text-4xl mb-4">🔨</div>
              <h3 className="text-xl font-semibold text-blue-300 mb-3">Build First, Talk Later</h3>
              <p className="text-gray-400">
                We're builders, not talkers. Every feature exists because it solves a real problem
                for real entrepreneurs.
              </p>
            </div>

            <div className="text-center p-8 bg-gradient-to-br from-orange-500/10 to-red-500/10 border border-orange-500/20 rounded-xl">
              <div className="text-4xl mb-4">🤝</div>
              <h3 className="text-xl font-semibold text-orange-300 mb-3">Genuine Community</h3>
              <p className="text-gray-400">
                No fake networking or forced connections. Real people supporting real businesses
                in real ways.
              </p>
            </div>

            <div className="text-center p-8 bg-gradient-to-br from-purple-500/10 to-pink-500/10 border border-purple-500/20 rounded-xl">
              <div className="text-4xl mb-4">💪</div>
              <h3 className="text-xl font-semibold text-purple-300 mb-3">Buffalo Grit</h3>
              <p className="text-gray-400">
                When things get tough, we get tougher. Built to last through any storm,
                literal or metaphorical.
              </p>
            </div>
          </div>
        </div>
      </section>

      {/* CTA Section */}
      <section className="py-20 px-6 relative overflow-hidden">
        {/* Background */}
        <div className="absolute inset-0">
          <div className="absolute top-10 left-10 w-32 h-32 bg-gradient-to-br from-orange-500/20 to-red-500/20 rounded-full blur-2xl animate-pulse"></div>
          <div className="absolute bottom-10 right-10 w-40 h-40 bg-gradient-to-br from-blue-500/20 to-cyan-500/20 rounded-full blur-2xl animate-pulse delay-1000"></div>
        </div>

        <div className="max-w-4xl mx-auto text-center relative z-10">
          <h2 className="text-4xl md:text-5xl font-bold mb-6">
            Ready to Join the <span className="text-orange-400">Movement?</span>
          </h2>

          <p className="text-xl text-gray-300 mb-10 max-w-2xl mx-auto">
            Start building your business with tools made by people who understand the hustle.
          </p>

          <button
            onClick={() => navigate('/create')}
            className="px-10 py-4 bg-gradient-to-r from-orange-500 to-red-500 hover:from-orange-600 hover:to-red-600 text-white text-lg font-bold rounded-xl transition-all duration-300 transform hover:scale-105 shadow-xl hover:shadow-orange-500/25"
          >
            Start Building Free 🦬
          </button>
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

export default AboutFixed;