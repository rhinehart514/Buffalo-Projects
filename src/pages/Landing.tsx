/**
 * Buffalo Projects - Landing Page
 * Clean, minimal landing page using the design system
 */
import React from 'react';
import { useNavigate } from 'react-router-dom';
import {
  BuffaloNavigation,
  BuffaloHero,
  BuffaloSection,
  BuffaloCard,
} from '@/components/design-system';

const Landing: React.FC = () => {
  const navigate = useNavigate();

  return (
    <div className="min-h-screen bg-black text-white">
      {/* Navigation */}
      <BuffaloNavigation
        primaryCTA={{
          text: 'Start Free',
          onClick: () => navigate('/create'),
        }}
        secondaryCTA={{
          text: 'Sign In',
          onClick: () => navigate('/signin'),
        }}
      />

      {/* Hero Section */}
      <BuffaloHero
        badge={{
          icon: <span className="text-2xl">🦬</span>,
          text: 'Born in the Snow Belt',
        }}
        title="Where grit meets innovation."
        subtitle=""
        description="The entrepreneurial platform built by Buffalo founders, for ambitious builders everywhere."
        primaryCTA={{
          text: 'Start Building Free',
          onClick: () => navigate('/create'),
        }}
        secondaryCTA={{
          text: 'View Projects',
          onClick: () => navigate('/projects'),
        }}
      />

      {/* Features Section */}
      <BuffaloSection variant="dark" padding="lg">
        <div className="text-center mb-16">
          <h2 className="text-4xl md:text-5xl font-bold mb-4">
            Everything You Need
          </h2>
          <p className="text-xl text-gray-400 max-w-3xl mx-auto">
            Professional tools for Buffalo entrepreneurs
          </p>
        </div>

        <div className="grid md:grid-cols-3 gap-8">
          <BuffaloCard variant="elevated" padding="lg" hover>
            <div className="text-center">
              <div className="text-5xl mb-4">📊</div>
              <h3 className="text-2xl font-semibold mb-3">Business Canvas</h3>
              <p className="text-gray-400">
                Visualize your business model with our interactive canvas tool
              </p>
            </div>
          </BuffaloCard>

          <BuffaloCard variant="elevated" padding="lg" hover>
            <div className="text-center">
              <div className="text-5xl mb-4">🤖</div>
              <h3 className="text-2xl font-semibold mb-3">AI Advisor</h3>
              <p className="text-gray-400">
                Get personalized insights and feedback on your business strategy
              </p>
            </div>
          </BuffaloCard>

          <BuffaloCard variant="elevated" padding="lg" hover>
            <div className="text-center">
              <div className="text-5xl mb-4">📈</div>
              <h3 className="text-2xl font-semibold mb-3">Progress Tracking</h3>
              <p className="text-gray-400">
                Monitor your journey from idea to launch with version history
              </p>
            </div>
          </BuffaloCard>
        </div>
      </BuffaloSection>

      {/* Buffalo Connection Section */}
      <BuffaloSection variant="gradient" padding="lg">
        <div className="text-center max-w-4xl mx-auto">
          <div className="text-6xl mb-6">❄️</div>
          <h2 className="text-4xl md:text-5xl font-bold mb-6">
            Built by Buffalo Grit
          </h2>
          <p className="text-xl text-gray-300 leading-relaxed mb-8">
            We know what it's like to build something from nothing in a city that's been counted out.
            This platform was forged in Buffalo winters and summer humidity. Made for founders who don't quit.
          </p>
        </div>
      </BuffaloSection>

      {/* Always Building Section */}
      <BuffaloSection variant="dark" padding="lg">
        <div className="text-center max-w-4xl mx-auto">
          <div className="text-6xl mb-6">🏗️</div>
          <h2 className="text-4xl md:text-5xl font-bold mb-6">
            Always Building
          </h2>
          <p className="text-xl text-gray-300 leading-relaxed mb-8">
            Like our city, we're always under construction and getting better.
          </p>
        </div>
      </BuffaloSection>

      {/* CTA Section */}
      <BuffaloSection variant="default" padding="xl">
        <div className="text-center max-w-3xl mx-auto">
          <h2 className="text-4xl md:text-6xl font-bold mb-6">
            Ready to Build?
          </h2>
          <p className="text-xl text-gray-400 mb-8">
            Join Buffalo's entrepreneurial community and start developing your idea today.
          </p>
          <button
            onClick={() => navigate('/create')}
            className="px-12 py-5 bg-blue-500 hover:bg-blue-600 text-white text-lg font-semibold rounded-2xl transition-all shadow-2xl hover:shadow-blue-500/20 hover:scale-105"
          >
            Start Free →
          </button>
        </div>
      </BuffaloSection>

      {/* Footer */}
      <BuffaloSection variant="dark" padding="md">
        <div className="text-center text-gray-500 text-sm">
          <p>Buffalo Projects • Built with ❤️ in Buffalo, NY 🦬</p>
          <p className="mt-2">
            <button onClick={() => navigate('/about')} className="hover:text-white transition-colors">
              About
            </button>
            {' • '}
            <button onClick={() => navigate('/resources')} className="hover:text-white transition-colors">
              Resources
            </button>
            {' • '}
            <button onClick={() => navigate('/projects')} className="hover:text-white transition-colors">
              Projects
            </button>
          </p>
        </div>
      </BuffaloSection>
    </div>
  );
};

export default Landing;
