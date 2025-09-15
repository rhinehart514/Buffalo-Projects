import React, { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { motion } from 'framer-motion';
import { generateWorkspaceCode, isValidWorkspaceCode } from '../utils/codeGenerator';
import { workspaceExists } from '../services/workspaceService';
import { useWorkspaceStore } from '../stores/workspaceStore';
import { Button } from '../components/ui/Button';
import { Card, FeatureCard } from '../components/ui/Card';
import { HeroEntrance, GSAPStagger } from '../components/animations/GSAPEntrance';

export const SimpleHome: React.FC = () => {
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
      setError('Invalid code format. Please enter a valid workspace code (BUF-XXXX).');
      return;
    }
    
    if (!workspaceExists(upperCode)) {
      setError('Workspace not found. Please check your code or create a new project.');
      return;
    }
    
    navigate(`/workspace/${upperCode}`);
  };

  return (
    <div className="min-h-screen relative overflow-hidden" style={{ background: 'var(--color-bg-primary)' }}>
      {/* Enhanced Background System */}
      <div className="absolute inset-0 mesh-bg" />
      <div className="absolute inset-0 grid-bg opacity-20" />
      
      {/* Main content */}
      <div className="relative z-10">
        <div className="container mx-auto px-4 py-16">
          {/* Hero Section with GSAP entrance */}
          <HeroEntrance className="text-center mb-20">
            <div data-gsap="title" className="mb-8">
              <h1 className="text-6xl md:text-8xl font-display font-bold text-gradient-primary mb-6 tracking-tight">
                Buffalo Projects
              </h1>
              <div className="w-32 h-1 bg-gradient-primary mx-auto rounded-full glow-blue" />
            </div>
            
            <p data-gsap="subtitle" className="text-xl md:text-2xl font-heading max-w-3xl mx-auto mb-12 leading-relaxed" style={{ color: 'var(--color-text-secondary)' }}>
              Your persistent startup workspace. Build your idea, track your pivots, and launch with confidence.
            </p>
            
            <motion.div 
              data-gsap="cta"
              className="flex flex-col sm:flex-row gap-4 justify-center items-center"
            >
              <Button
                variant="buffalo"
                size="lg"
                onClick={handleCreateNew}
                className="px-8 py-4 text-lg font-semibold"
              >
                Start Building →
              </Button>
              <Button
                variant="ghost"
                size="lg"
                onClick={() => navigate('/projects')}
                className="px-6 py-4 text-lg"
              >
                Explore Projects
              </Button>
            </motion.div>
          </HeroEntrance>

          {/* Access Section */}
          <GSAPStagger 
            className="max-w-5xl mx-auto grid md:grid-cols-2 gap-8 mb-20"
            stagger={0.2}
            trigger={true}
          >
            {/* Existing Workspace */}
            <div className="glass-card p-8 h-full rounded-xl glow-blue">
              <div className="flex items-center gap-3 mb-6">
                <div className="w-12 h-12 bg-gradient-primary rounded-xl flex items-center justify-center glow-blue">
                  <span className="text-white text-xl">🔑</span>
                </div>
                <h2 className="text-2xl font-heading font-semibold text-white">
                  Continue Your Project
                </h2>
              </div>
              
              <p className="mb-8 leading-relaxed" style={{ color: 'var(--color-text-secondary)' }}>
                Enter your workspace code to pick up where you left off. All your progress is safely stored.
              </p>
              
              <form onSubmit={handleCodeSubmit} className="space-y-4">
                <div className="relative">
                  <input
                    type="text"
                    value={code}
                    onChange={(e) => setCode(e.target.value)}
                    placeholder="BUF-XXXX"
                    className="w-full px-4 py-3 text-center text-lg font-mono uppercase tracking-wider rounded-lg transition-all duration-300 glow-border focus:glow-blue"
                    style={{
                      background: 'var(--color-bg-tertiary)',
                      border: '1px solid var(--color-border-primary)',
                      color: 'var(--color-text-primary)'
                    }}
                    maxLength={8}
                  />
                </div>
                
                {error && (
                  <motion.p 
                    className="text-red-400 text-sm bg-red-500/10 p-3 rounded-md border border-red-500/20"
                    initial={{ opacity: 0, y: -10 }}
                    animate={{ opacity: 1, y: 0 }}
                  >
                    {error}
                  </motion.p>
                )}
                
                <Button
                  type="submit"
                  variant="buffalo"
                  size="lg"
                  className="w-full"
                >
                  Enter Workspace
                </Button>
              </form>
            </div>

            {/* New Workspace */}
            <div className="glass-card p-8 h-full rounded-xl glow-green">
              <div className="flex items-center gap-3 mb-6">
                <div className="w-12 h-12 bg-gradient-accent rounded-xl flex items-center justify-center glow-green">
                  <span className="text-white text-xl">✨</span>
                </div>
                <h2 className="text-2xl font-heading font-semibold text-white">
                  Start Something New
                </h2>
              </div>
              
              <p className="text-zinc-400 mb-6 leading-relaxed">
                Create a new workspace for your startup idea. Everything you need to validate and build.
              </p>
              
              <div className="space-y-6">
                <div className="p-4 rounded-lg" style={{ background: 'var(--color-buffalo-500)', opacity: 0.05, border: '1px solid var(--color-buffalo-500)' }}>
                  <h3 className="font-semibold mb-3" style={{ color: 'var(--color-buffalo-400)' }}>What you'll get:</h3>
                  <div className="grid grid-cols-1 gap-2 text-sm" style={{ color: 'var(--color-text-tertiary)' }}>
                    <div className="flex items-center gap-2">
                      <span style={{ color: 'var(--color-neon-green)' }}>✓</span>
                      Interactive Business Model Canvas
                    </div>
                    <div className="flex items-center gap-2">
                      <span style={{ color: 'var(--color-neon-green)' }}>✓</span>
                      AI-powered guidance & analysis
                    </div>
                    <div className="flex items-center gap-2">
                      <span style={{ color: 'var(--color-neon-green)' }}>✓</span>
                      Automatic pivot tracking
                    </div>
                    <div className="flex items-center gap-2">
                      <span style={{ color: 'var(--color-neon-green)' }}>✓</span>
                      Project journal & insights
                    </div>
                    <div className="flex items-center gap-2">
                      <span style={{ color: 'var(--color-neon-green)' }}>✓</span>
                      No account required
                    </div>
                  </div>
                </div>
                
                <Button
                  onClick={handleCreateNew}
                  variant="primary"
                  size="lg"
                  className="w-full"
                >
                  Create New Workspace
                </Button>
              </div>
            </div>
          </GSAPStagger>

          {/* Features Section */}
          <GSAPStagger
            className="max-w-6xl mx-auto mb-20"
            stagger={0.15}
            trigger={true}
          >
            <div className="text-center mb-12">
              <h2 className="text-4xl font-bold text-white mb-4">
                Why Buffalo Projects?
              </h2>
              <p className="text-xl text-zinc-400 max-w-2xl mx-auto">
                Built specifically for Buffalo entrepreneurs who want to turn ideas into reality
              </p>
            </div>

            <div className="grid md:grid-cols-3 gap-8">
              <FeatureCard
                icon="🎯"
                title="Persistent Context"
                description="Your project lives here. Come back weeks later and pick up exactly where you left off with all your insights intact."
                status="active"
              />
              <FeatureCard
                icon="📈"
                title="Pivot Tracking"
                description="See how your idea evolves over time. Learn from each iteration and understand your entrepreneurial journey."
                status="active"
              />
              <FeatureCard
                icon="🤖"
                title="AI Guidance"
                description="Get intelligent feedback on your business model and strategic advice powered by advanced AI when you need it most."
                status="beta"
              />
            </div>
          </GSAPStagger>

          {/* CTA Section */}
          <div className="text-center">
            <Card className="p-12 max-w-3xl mx-auto bg-buffalo-600/5 border-buffalo-500/20">
              <h3 className="text-3xl font-bold text-white mb-4">
                Ready to build something amazing?
              </h3>
              <p className="text-lg text-zinc-400 mb-8 leading-relaxed">
                Join Buffalo's entrepreneurial community and turn your startup idea into reality
              </p>
              <div className="flex flex-col sm:flex-row gap-4 justify-center">
                <Button
                  variant="buffalo"
                  size="lg"
                  onClick={handleCreateNew}
                  className="px-8 py-4 text-lg font-semibold"
                >
                  Start Your Journey
                </Button>
                <Button
                  variant="ghost"
                  size="lg"
                  onClick={() => navigate('/projects')}
                  className="px-6 py-4 text-lg"
                >
                  View Success Stories
                </Button>
              </div>
            </Card>
          </div>
        </div>
      </div>
    </div>
  );
};