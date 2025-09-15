import React, { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { generateWorkspaceCode, isValidWorkspaceCode } from '../utils/codeGenerator';
import { workspaceExists } from '../services/workspaceService';
import { useWorkspaceStore } from '../stores/workspaceStore';
import { 
  HeroTextReveal, 
  CardEntrance, 
  FadeInSection, 
  HoverLift,
  StaggerChildren,
  TextScramble,
  CounterAnimation,
  ImageParallax
} from '../components/animations/GSAPVercel';

export const VercelHome: React.FC = () => {
  const [code, setCode] = useState('');
  const [error, setError] = useState('');
  const navigate = useNavigate();
  const { createNewWorkspace } = useWorkspaceStore();

  const handleCreateNew = () => {
    const newCode = generateWorkspaceCode();
    createNewWorkspace(newCode);
    navigate(`/workspace/${newCode}`);
  };

  const handleCodeSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    setError('');
    
    const upperCode = code.toUpperCase();
    
    if (!isValidWorkspaceCode(upperCode)) {
      setError('Invalid code format');
      return;
    }
    
    if (!workspaceExists(upperCode)) {
      setError('Workspace not found');
      return;
    }
    
    navigate(`/workspace/${upperCode}`);
  };

  return (
    <div className="min-h-screen bg-black text-white">
      {/* Simple dot pattern background */}
      <div 
        className="absolute inset-0 opacity-[0.02]"
        style={{
          backgroundImage: 'radial-gradient(circle at 1px 1px, white 1px, transparent 1px)',
          backgroundSize: '40px 40px'
        }}
      />
      
      {/* Parallax Hero Image - Buffalo Skyline */}
      <div className="absolute inset-0 overflow-hidden">
        <ImageParallax
          src="https://images.unsplash.com/photo-1574482620811-1aa16ffe3c82?q=80&w=2940"
          alt="Buffalo Skyline"
          className="absolute inset-0 opacity-[0.15]"
          speed={0.3}
        />
      </div>
      
      {/* Main Content */}
      <div className="relative z-10">
        {/* Header */}
        <header className="border-b border-gray-800">
          <div className="container mx-auto px-6 py-4">
            <nav className="flex items-center justify-between">
              <div className="text-xl font-semibold">Buffalo Projects</div>
              <div className="flex items-center gap-8">
                <a href="/resources" className="text-yellow-500 hover:text-yellow-400 transition-colors font-semibold">
                  🔥 Buffalo Resources
                </a>
                <a href="/projects" className="text-gray-400 hover:text-white transition-colors">
                  Gallery
                </a>
                <a href="/about" className="text-gray-400 hover:text-white transition-colors">
                  About
                </a>
              </div>
            </nav>
          </div>
        </header>

        {/* Hero Section */}
        <section className="container mx-auto px-6 py-20">
          <div className="max-w-5xl mx-auto">
            <HeroTextReveal>
              <h1 className="text-6xl md:text-7xl font-bold mb-6 tracking-tight">
                <span className="hero-line block">Build your startup,</span>
                <span className="hero-line block text-gray-400">one pivot at a time.</span>
              </h1>
            </HeroTextReveal>
            
            <FadeInSection direction="up">
              <p className="text-xl text-gray-400 mb-12 max-w-2xl">
                A persistent workspace for <TextScramble text="Buffalo entrepreneurs" className="text-blue-500 font-semibold" />. 
                Track your business model, document pivots, and launch with confidence.
              </p>
            </FadeInSection>

            <StaggerChildren className="flex flex-col sm:flex-row gap-4" trigger={false}>
              <button
                onClick={handleCreateNew}
                className="px-8 py-3 bg-white text-black font-medium rounded-md hover:bg-gray-200 transition-all transform hover:scale-105"
              >
                Start New Project
              </button>
              <button
                onClick={() => navigate('/projects')}
                className="px-8 py-3 border border-gray-700 text-white font-medium rounded-md hover:bg-gray-900 transition-all transform hover:scale-105"
              >
                Browse Gallery
              </button>
            </StaggerChildren>
          </div>
        </section>

        {/* Access Section */}
        <section className="container mx-auto px-6 py-16">
          <div className="max-w-5xl mx-auto grid md:grid-cols-2 gap-8">
            {/* Continue Project */}
            <HoverLift>
              <CardEntrance delay={0.2} trigger={true}>
                <div className="border border-gray-800 rounded-lg p-8 hover:border-gray-700 transition-colors h-full">
              <h3 className="text-2xl font-semibold mb-4">Continue Project</h3>
              <p className="text-gray-400 mb-6">
                Enter your workspace code to resume where you left off.
              </p>
              
              <form onSubmit={handleCodeSubmit} className="space-y-4">
                <input
                  type="text"
                  value={code}
                  onChange={(e) => setCode(e.target.value)}
                  placeholder="BUF-XXXX"
                  className="w-full px-4 py-3 bg-gray-900 border border-gray-800 rounded-md text-center font-mono uppercase tracking-wider focus:outline-none focus:border-blue-500 transition-colors"
                  maxLength={8}
                />
                
                {error && (
                  <p className="text-red-500 text-sm">{error}</p>
                )}
                
                <button
                  type="submit"
                  className="w-full py-3 border border-gray-700 rounded-md hover:bg-gray-900 transition-colors font-medium"
                >
                  Enter Workspace
                </button>
              </form>
                </div>
              </CardEntrance>
            </HoverLift>

            {/* New Project */}
            <HoverLift>
              <CardEntrance delay={0.3} trigger={true}>
                <div className="border border-gray-800 rounded-lg p-8 hover:border-gray-700 transition-colors h-full">
              <h3 className="text-2xl font-semibold mb-4">New Workspace</h3>
              <p className="text-gray-400 mb-6">
                Start fresh with a comprehensive toolkit for your startup.
              </p>
              
              <div className="space-y-3 mb-6">
                <div className="flex items-center gap-3">
                  <div className="w-5 h-5 rounded-full bg-blue-500/20 flex items-center justify-center">
                    <div className="w-2 h-2 rounded-full bg-blue-500"></div>
                  </div>
                  <span className="text-gray-400">Business Model Canvas</span>
                </div>
                <div className="flex items-center gap-3">
                  <div className="w-5 h-5 rounded-full bg-blue-500/20 flex items-center justify-center">
                    <div className="w-2 h-2 rounded-full bg-blue-500"></div>
                  </div>
                  <span className="text-gray-400">AI-Powered Insights</span>
                </div>
                <div className="flex items-center gap-3">
                  <div className="w-5 h-5 rounded-full bg-blue-500/20 flex items-center justify-center">
                    <div className="w-2 h-2 rounded-full bg-blue-500"></div>
                  </div>
                  <span className="text-gray-400">Pivot Tracking</span>
                </div>
                <div className="flex items-center gap-3">
                  <div className="w-5 h-5 rounded-full bg-blue-500/20 flex items-center justify-center">
                    <div className="w-2 h-2 rounded-full bg-blue-500"></div>
                  </div>
                  <span className="text-gray-400">No Account Required</span>
                </div>
              </div>
              
              <button
                onClick={handleCreateNew}
                className="w-full py-3 bg-gray-900 border border-gray-800 rounded-md hover:bg-gray-800 transition-colors font-medium"
              >
                Create Workspace
              </button>
                </div>
              </CardEntrance>
            </HoverLift>
          </div>
        </section>

        {/* Parallax Break - Innovation Image */}
        <section className="relative h-[400px] overflow-hidden">
          <ImageParallax
            src="https://images.unsplash.com/photo-1451187580459-43490279c0fa?q=80&w=2940"
            alt="Innovation"
            className="absolute inset-0"
            speed={0.5}
          />
          <div className="absolute inset-0 bg-gradient-to-b from-black via-transparent to-black"></div>
          <div className="relative z-10 h-full flex items-center justify-center">
            <FadeInSection>
              <div className="text-center">
                <h2 className="text-4xl md:text-5xl font-bold mb-4">
                  Where Ideas Take Flight
                </h2>
                <p className="text-xl text-gray-400">
                  Buffalo's entrepreneurial spirit meets cutting-edge innovation
                </p>
              </div>
            </FadeInSection>
          </div>
        </section>

        {/* Buffalo Resources Highlight */}
        <section className="container mx-auto px-6 py-16">
          <div className="max-w-5xl mx-auto">
            <FadeInSection direction="up">
              <div className="bg-gradient-to-r from-yellow-500/10 to-orange-500/10 border border-yellow-500/20 rounded-lg p-8 mb-16">
              <div className="flex items-start gap-4">
                <span className="text-4xl">🦬</span>
                <div className="flex-1">
                  <h2 className="text-2xl font-bold mb-3">New: Buffalo Startup Resources Hub</h2>
                  <p className="text-gray-300 mb-6">
                    Access the complete guide to Buffalo's entrepreneurial ecosystem. 
                    From 43North's $5M competition to UB's Blackstone LaunchPad, find everything you need to succeed.
                  </p>
                  <div className="grid md:grid-cols-3 gap-4 mb-6">
                    <div className="flex items-center gap-2">
                      <span className="text-green-500">✓</span>
                      <span className="text-sm">20+ Programs & Accelerators</span>
                    </div>
                    <div className="flex items-center gap-2">
                      <span className="text-green-500">✓</span>
                      <span className="text-sm">$5M+ in Annual Prizes</span>
                    </div>
                    <div className="flex items-center gap-2">
                      <span className="text-green-500">✓</span>
                      <span className="text-sm">4 University Programs</span>
                    </div>
                    <div className="flex items-center gap-2">
                      <span className="text-green-500">✓</span>
                      <span className="text-sm">Angel & VC Networks</span>
                    </div>
                    <div className="flex items-center gap-2">
                      <span className="text-green-500">✓</span>
                      <span className="text-sm">Free Mentorship</span>
                    </div>
                    <div className="flex items-center gap-2">
                      <span className="text-green-500">✓</span>
                      <span className="text-sm">100+ Events/Year</span>
                    </div>
                  </div>
                  <a 
                    href="/resources"
                    className="inline-block px-6 py-3 bg-yellow-500 text-black font-semibold rounded-md hover:bg-yellow-400 transition-colors"
                  >
                    Explore Buffalo Resources →
                  </a>
                </div>
              </div>
              </div>
            </FadeInSection>
          </div>
        </section>

        {/* Parallax Break - Tech Image */}
        <section className="relative h-[500px] overflow-hidden my-20">
          <ImageParallax
            src="https://images.unsplash.com/photo-1518770660439-4636190af475?q=80&w=2940"
            alt="Technology"
            className="absolute inset-0"
            speed={0.7}
          />
          <div className="absolute inset-0 bg-gradient-to-r from-black via-black/70 to-black"></div>
          <div className="relative z-10 h-full flex items-center">
            <div className="container mx-auto px-6">
              <FadeInSection direction="right">
                <div className="max-w-2xl">
                  <h2 className="text-5xl font-bold mb-4">
                    Build the Future
                  </h2>
                  <p className="text-xl text-gray-400 mb-6">
                    From AI-powered insights to real-time collaboration, we provide the tools you need to transform your ideas into reality.
                  </p>
                  <div className="flex gap-8">
                    <div>
                      <CounterAnimation value={500} suffix="+" className="text-3xl font-bold text-blue-500" />
                      <p className="text-sm text-gray-400">Projects Created</p>
                    </div>
                    <div>
                      <CounterAnimation value={89} suffix="%" className="text-3xl font-bold text-green-500" />
                      <p className="text-sm text-gray-400">Success Rate</p>
                    </div>
                  </div>
                </div>
              </FadeInSection>
            </div>
          </div>
        </section>

        {/* Features Section */}
        <section className="container mx-auto px-6 pb-16">
          <div className="max-w-5xl mx-auto">
            <FadeInSection>
              <h2 className="text-3xl font-bold mb-12">Why Buffalo Projects?</h2>
            </FadeInSection>
            
            <StaggerChildren className="grid md:grid-cols-3 gap-8">
              <div>
                <div className="mb-4">
                  <div className="w-10 h-10 rounded-lg bg-gray-900 flex items-center justify-center text-2xl">
                    🎯
                  </div>
                </div>
                <h3 className="text-xl font-semibold mb-2">Persistent Context</h3>
                <p className="text-gray-400">
                  Your project lives here. Return anytime and pick up exactly where you left off.
                </p>
              </div>

              <div>
                <div className="mb-4">
                  <div className="w-10 h-10 rounded-lg bg-gray-900 flex items-center justify-center text-2xl">
                    📈
                  </div>
                </div>
                <h3 className="text-xl font-semibold mb-2">Track Evolution</h3>
                <p className="text-gray-400">
                  Document your pivots and understand how your idea evolves over time.
                </p>
              </div>

              <div>
                <div className="mb-4">
                  <div className="w-10 h-10 rounded-lg bg-gray-900 flex items-center justify-center text-2xl">
                    🤖
                  </div>
                </div>
                <h3 className="text-xl font-semibold mb-2">AI Guidance</h3>
                <p className="text-gray-400">
                  Get intelligent feedback and strategic insights powered by AI.
                </p>
              </div>
            </StaggerChildren>
          </div>
        </section>

        {/* Parallax Break - Community Image */}
        <section className="relative h-[600px] overflow-hidden">
          <ImageParallax
            src="https://images.unsplash.com/photo-1522071820081-009f0129c71c?q=80&w=2940"
            alt="Community"
            className="absolute inset-0"
            speed={0.4}
          />
          <div className="absolute inset-0 bg-gradient-to-t from-black via-black/50 to-transparent"></div>
          <div className="relative z-10 h-full flex items-end pb-20">
            <div className="container mx-auto px-6">
              <FadeInSection>
                <div className="text-center max-w-3xl mx-auto">
                  <h2 className="text-5xl md:text-6xl font-bold mb-4">
                    Join the Movement
                  </h2>
                  <p className="text-xl text-gray-300">
                    Be part of Buffalo's thriving startup ecosystem. Connect, collaborate, and create.
                  </p>
                </div>
              </FadeInSection>
            </div>
          </div>
        </section>

        {/* CTA Section */}
        <section className="container mx-auto px-6 py-20 text-center">
          <FadeInSection className="max-w-3xl mx-auto">
            <h2 className="text-4xl font-bold mb-6">
              Ready to build something amazing?
            </h2>
            <p className="text-xl text-gray-400 mb-8">
              Join Buffalo's entrepreneurial community and turn your idea into reality.
            </p>
            <button
              onClick={handleCreateNew}
              className="px-10 py-4 bg-white text-black font-medium rounded-md hover:bg-gray-200 transition-colors text-lg transform hover:scale-105"
            >
              Get Started Free
            </button>
          </FadeInSection>
        </section>

        {/* Footer */}
        <footer className="border-t border-gray-900">
          <div className="container mx-auto px-6 py-8">
            <div className="flex items-center justify-between">
              <p className="text-gray-400">
                © 2024 Buffalo Projects. Built for Buffalo entrepreneurs.
              </p>
              <div className="flex items-center gap-6">
                <a href="/privacy" className="text-gray-400 hover:text-white transition-colors text-sm">
                  Privacy
                </a>
                <a href="/terms" className="text-gray-400 hover:text-white transition-colors text-sm">
                  Terms
                </a>
              </div>
            </div>
          </div>
        </footer>
      </div>
    </div>
  );
};