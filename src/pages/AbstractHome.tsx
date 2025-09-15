import React, { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { motion } from 'framer-motion';
import { generateWorkspaceCode, isValidWorkspaceCode } from '../utils/codeGenerator';
import { workspaceExists } from '../services/workspaceService';
import { useWorkspaceStore } from '../stores/workspaceStore';
import { 
  GeometricShapes, 
  AbstractGrid, 
  AbstractTypography, 
  AsymmetricCard,
  AbstractButton,
  AbstractAnimations
} from '../components/visual/AbstractGeometry';
import { HeroEntrance, GSAPStagger } from '../components/animations/GSAPEntrance';

export const AbstractHome: React.FC = () => {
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
      setError('Invalid code format. Please enter a valid workspace code.');
      return;
    }
    
    if (!workspaceExists(upperCode)) {
      setError('Workspace not found. Please check your code or create a new project.');
      return;
    }
    
    navigate(`/workspace/${upperCode}`);
  };

  return (
    <>
      <AbstractAnimations />
      <div className="min-h-screen relative overflow-hidden" style={{ background: 'var(--color-bg-primary)' }}>
        {/* Abstract Background Layers */}
        <GeometricShapes variant="primary" />
        <AbstractGrid />
        
        {/* Main Content with Asymmetric Layout */}
        <div className="relative z-10 min-h-screen">
          
          {/* Hero Section - Diagonal Split Layout */}
          <div className="relative h-screen flex items-center">
            <div className="container mx-auto px-6">
              <div className="grid grid-cols-12 gap-8 items-center min-h-[80vh]">
                
                {/* Left Side - Typography & CTA */}
                <div className="col-span-12 lg:col-span-7 xl:col-span-6">
                  <HeroEntrance>
                    <div data-gsap="title" className="mb-12">
                      <AbstractTypography variant="hero" className="mb-8">
                        Buffalo Projects
                      </AbstractTypography>
                      
                      {/* Abstract accent line */}
                      <div className="relative mb-8">
                        <div 
                          className="h-2 w-40 bg-gradient-primary rounded-full glow-blue"
                          style={{
                            clipPath: 'polygon(0 0, 85% 0, 100% 100%, 15% 100%)'
                          }}
                        />
                      </div>
                      
                      <p 
                        data-gsap="subtitle" 
                        className="text-xl md:text-2xl font-heading leading-relaxed mb-12 max-w-2xl"
                        style={{ color: 'var(--color-text-secondary)' }}
                      >
                        Where Buffalo entrepreneurs turn <span className="text-electric font-bold">ideas</span> into 
                        <span className="text-gradient-accent font-bold"> reality</span>. 
                        Your persistent startup workspace.
                      </p>
                    </div>
                    
                    <motion.div 
                      data-gsap="cta"
                      className="flex flex-col sm:flex-row gap-6"
                    >
                      <AbstractButton 
                        variant="primary" 
                        onClick={handleCreateNew}
                        className="text-lg px-10 py-5"
                      >
                        Start Building →
                      </AbstractButton>
                      
                      <AbstractButton 
                        variant="secondary" 
                        onClick={() => navigate('/projects')}
                        className="text-lg px-8 py-5"
                      >
                        Explore Gallery
                      </AbstractButton>
                    </motion.div>
                  </HeroEntrance>
                </div>
                
                {/* Right Side - Abstract Workspace Cards */}
                <div className="col-span-12 lg:col-span-5 xl:col-span-6">
                  <GSAPStagger 
                    className="space-y-8"
                    stagger={0.3}
                    trigger={true}
                  >
                    {/* Continue Project Card */}
                    <AsymmetricCard variant="cut" accent="blue" className="relative">
                      <div className="flex items-start gap-4 mb-6">
                        <div className="w-14 h-14 bg-gradient-primary rounded-2xl flex items-center justify-center glow-blue transform rotate-12">
                          <span className="text-white text-2xl transform -rotate-12">🔑</span>
                        </div>
                        <div>
                          <h3 className="text-2xl font-heading font-bold text-white mb-2">
                            Continue Project
                          </h3>
                          <p style={{ color: 'var(--color-text-tertiary)' }} className="text-sm">
                            Enter your code to resume
                          </p>
                        </div>
                      </div>
                      
                      <form onSubmit={handleCodeSubmit} className="space-y-4">
                        <div className="relative">
                          <input
                            type="text"
                            value={code}
                            onChange={(e) => setCode(e.target.value)}
                            placeholder="BUF-XXXX"
                            className="w-full px-6 py-4 text-center text-xl font-mono uppercase tracking-widest rounded-2xl transition-all duration-300 border-2 focus:scale-105"
                            style={{
                              background: 'var(--color-bg-tertiary)',
                              borderColor: 'var(--color-border-primary)',
                              color: 'var(--color-text-primary)',
                              clipPath: 'polygon(0 0, calc(100% - 10px) 0, 100% 10px, 100% 100%, 10px 100%, 0 calc(100% - 10px))'
                            }}
                            maxLength={8}
                          />
                        </div>
                        
                        {error && (
                          <motion.p 
                            className="text-red-400 text-sm p-3 rounded-lg"
                            style={{ background: 'var(--color-bg-tertiary)' }}
                            initial={{ opacity: 0, y: -10 }}
                            animate={{ opacity: 1, y: 0 }}
                          >
                            {error}
                          </motion.p>
                        )}
                        
                        <AbstractButton 
                          variant="accent"
                          className="w-full"
                        >
                          Enter Workspace
                        </AbstractButton>
                      </form>
                    </AsymmetricCard>
                    
                    {/* Create New Card */}
                    <AsymmetricCard variant="skewed" accent="green" className="relative">
                      <div className="flex items-start gap-4 mb-6">
                        <div className="w-14 h-14 bg-gradient-accent rounded-2xl flex items-center justify-center glow-green transform -rotate-6">
                          <span className="text-white text-2xl transform rotate-6">✨</span>
                        </div>
                        <div>
                          <h3 className="text-2xl font-heading font-bold text-white mb-2">
                            New Venture
                          </h3>
                          <p style={{ color: 'var(--color-text-tertiary)' }} className="text-sm">
                            Start fresh with AI guidance
                          </p>
                        </div>
                      </div>
                      
                      <div className="space-y-6">
                        <div className="grid grid-cols-2 gap-3 text-sm">
                          <div className="flex items-center gap-2">
                            <div className="w-2 h-2 bg-neon-green rounded-full glow-green"></div>
                            <span style={{ color: 'var(--color-text-secondary)' }}>Business Canvas</span>
                          </div>
                          <div className="flex items-center gap-2">
                            <div className="w-2 h-2 bg-electric-blue rounded-full glow-blue"></div>
                            <span style={{ color: 'var(--color-text-secondary)' }}>AI Analysis</span>
                          </div>
                          <div className="flex items-center gap-2">
                            <div className="w-2 h-2 bg-cyber-purple rounded-full glow-purple"></div>
                            <span style={{ color: 'var(--color-text-secondary)' }}>Pivot Tracking</span>
                          </div>
                          <div className="flex items-center gap-2">
                            <div className="w-2 h-2 bg-hot-pink rounded-full glow-pink"></div>
                            <span style={{ color: 'var(--color-text-secondary)' }}>No Signup</span>
                          </div>
                        </div>
                        
                        <AbstractButton 
                          variant="primary"
                          onClick={handleCreateNew}
                          className="w-full"
                        >
                          Create Workspace
                        </AbstractButton>
                      </div>
                    </AsymmetricCard>
                  </GSAPStagger>
                </div>
              </div>
            </div>
            
            {/* Diagonal divider */}
            <div 
              className="absolute inset-0 pointer-events-none opacity-5"
              style={{
                background: 'linear-gradient(135deg, transparent 45%, var(--color-electric-blue) 50%, transparent 55%)'
              }}
            />
          </div>
          
          {/* Features Section - Asymmetric Grid */}
          <div className="py-32 relative">
            <GeometricShapes variant="secondary" />
            
            <div className="container mx-auto px-6">
              <GSAPStagger 
                className="mb-20"
                stagger={0.2}
                trigger={true}
              >
                <div className="text-center mb-16">
                  <AbstractTypography variant="heading" className="mb-6">
                    Why Buffalo?
                  </AbstractTypography>
                  <p 
                    className="text-xl max-w-3xl mx-auto leading-relaxed"
                    style={{ color: 'var(--color-text-secondary)' }}
                  >
                    Where innovation meets execution in Western New York's thriving startup ecosystem
                  </p>
                </div>
                
                {/* Asymmetric Feature Grid */}
                <div className="grid grid-cols-12 gap-8">
                  {/* Large feature */}
                  <div className="col-span-12 lg:col-span-8">
                    <AsymmetricCard variant="tilted" accent="purple" className="h-full">
                      <div className="flex items-start gap-6">
                        <div className="w-20 h-20 bg-gradient-secondary rounded-3xl flex items-center justify-center glow-purple transform rotate-6">
                          <span className="text-white text-3xl transform -rotate-6">🎯</span>
                        </div>
                        <div>
                          <h3 className="text-3xl font-heading font-bold text-white mb-4">
                            Persistent Context
                          </h3>
                          <p className="text-lg leading-relaxed" style={{ color: 'var(--color-text-secondary)' }}>
                            Your project remembers everything. Come back after weeks and pick up exactly 
                            where you left off. Every insight, every pivot, every breakthrough - preserved and ready.
                          </p>
                        </div>
                      </div>
                    </AsymmetricCard>
                  </div>
                  
                  {/* Small features */}
                  <div className="col-span-12 lg:col-span-4 space-y-8">
                    <AsymmetricCard variant="cut" accent="blue" className="h-full">
                      <div className="text-center">
                        <div className="w-16 h-16 bg-gradient-primary rounded-2xl flex items-center justify-center glow-blue mx-auto mb-4 transform -rotate-12">
                          <span className="text-white text-2xl transform rotate-12">📈</span>
                        </div>
                        <h4 className="text-xl font-heading font-bold text-white mb-3">
                          AI-Powered
                        </h4>
                        <p className="text-sm" style={{ color: 'var(--color-text-tertiary)' }}>
                          Smart insights and strategic guidance
                        </p>
                      </div>
                    </AsymmetricCard>
                    
                    <AsymmetricCard variant="skewed" accent="green" className="h-full">
                      <div className="text-center">
                        <div className="w-16 h-16 bg-gradient-accent rounded-2xl flex items-center justify-center glow-green mx-auto mb-4 transform rotate-12">
                          <span className="text-white text-2xl transform -rotate-12">🚀</span>
                        </div>
                        <h4 className="text-xl font-heading font-bold text-white mb-3">
                          Launch Ready
                        </h4>
                        <p className="text-sm" style={{ color: 'var(--color-text-tertiary)' }}>
                          From idea to market validation
                        </p>
                      </div>
                    </AsymmetricCard>
                  </div>
                </div>
              </GSAPStagger>
            </div>
          </div>
          
          {/* CTA Section - Full width diagonal */}
          <div className="relative py-32">
            <div 
              className="absolute inset-0"
              style={{
                background: 'linear-gradient(135deg, var(--color-bg-secondary) 0%, var(--color-bg-tertiary) 100%)',
                clipPath: 'polygon(0 20%, 100% 0%, 100% 80%, 0% 100%)'
              }}
            />
            
            <div className="relative z-10 container mx-auto px-6 text-center">
              <AbstractTypography variant="heading" className="mb-8">
                Ready to Build?
              </AbstractTypography>
              
              <p 
                className="text-xl mb-12 max-w-2xl mx-auto"
                style={{ color: 'var(--color-text-secondary)' }}
              >
                Join Buffalo's next generation of entrepreneurs. 
                <span className="text-electric font-bold"> Start building today.</span>
              </p>
              
              <div className="flex flex-col sm:flex-row gap-8 justify-center">
                <AbstractButton 
                  variant="primary" 
                  onClick={handleCreateNew}
                  className="text-xl px-12 py-6"
                >
                  Create Your Workspace
                </AbstractButton>
                
                <AbstractButton 
                  variant="accent" 
                  onClick={() => navigate('/projects')}
                  className="text-xl px-12 py-6"
                >
                  Explore Success Stories
                </AbstractButton>
              </div>
            </div>
          </div>
        </div>
      </div>
    </>
  );
};