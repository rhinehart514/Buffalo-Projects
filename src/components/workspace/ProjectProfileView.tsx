import { useState, useEffect } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import { Workspace } from '../../types';
import { Button } from '../ui/Button';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '../ui/Card';

interface ProjectProfileViewProps {
  workspace: Workspace;
  onModeChange: (mode: 'building' | 'showcase' | 'portfolio') => void;
  onToolSelect?: (toolId: string) => void;
}

type ProjectMode = 'building' | 'showcase' | 'portfolio';

const ProjectProfileView = ({ workspace, onModeChange, onToolSelect }: ProjectProfileViewProps) => {
  const [currentMode, setCurrentMode] = useState<ProjectMode>('building');
  const [projectStatus, setProjectStatus] = useState<'idea' | 'prototype' | 'mvp' | 'launched' | 'complete'>('idea');
  const [externalLinks, setExternalLinks] = useState({
    github: '',
    live: '',
    demo: '',
    video: ''
  });

  // Determine project status based on workspace data
  useEffect(() => {
    const hasCanvas = Object.values(workspace.bmcData || {}).some(v => v?.trim?.()?.length > 0);
    const hasInterviews = (workspace.interviews?.length || 0) > 0;
    const hasMVP = (workspace.mvpPlan?.features?.length || 0) > 0;
    const hasPublicLink = workspace.publicLink;

    if (hasPublicLink || externalLinks.live) {
      setProjectStatus('launched');
    } else if (hasMVP) {
      setProjectStatus('mvp');
    } else if (hasInterviews) {
      setProjectStatus('prototype');
    } else if (hasCanvas) {
      setProjectStatus('idea');
    } else {
      setProjectStatus('idea');
    }
  }, [workspace, externalLinks]);

  const handleModeChange = (mode: ProjectMode) => {
    setCurrentMode(mode);
    onModeChange(mode);
  };

  const getStatusIcon = (status: typeof projectStatus) => {
    const icons = {
      'idea': '💡',
      'prototype': '🔬',
      'mvp': '🚀',
      'launched': '🌟',
      'complete': '✅'
    };
    return icons[status];
  };

  const getStatusColor = (status: typeof projectStatus) => {
    const colors = {
      'idea': 'text-[#f59e0b]',
      'prototype': 'text-[#8b5cf6]',
      'mvp': 'text-[#0070f3]',
      'launched': 'text-[#10b981]',
      'complete': 'text-[#06b6d4]'
    };
    return colors[status];
  };

  return (
    <div className="space-y-6">
      {/* Mode Selector */}
      <div className="flex justify-center mb-8">
        <div className="inline-flex rounded-lg bg-[#111111] border border-[#262626] p-1">
          {(['building', 'showcase', 'portfolio'] as ProjectMode[]).map((mode) => (
            <button
              key={mode}
              onClick={() => handleModeChange(mode)}
              className={`px-6 py-2 rounded-md transition-all capitalize ${
                currentMode === mode 
                  ? 'bg-[#0070f3] text-white' 
                  : 'text-[#737373] hover:text-white'
              }`}
            >
              {mode === 'building' && '🔨 Building'}
              {mode === 'showcase' && '🎯 Showcase'}
              {mode === 'portfolio' && '📁 Portfolio'}
            </button>
          ))}
        </div>
      </div>

      <AnimatePresence mode="wait">
        {/* Building Mode - Tool-focused workflow */}
        {currentMode === 'building' && (
          <motion.div
            key="building"
            initial={{ opacity: 0, y: 20 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: -20 }}
            className="space-y-6"
          >
            {/* Project Header */}
            <Card variant="default">
              <CardHeader>
                <div className="flex items-center justify-between">
                  <div>
                    <CardTitle className="flex items-center space-x-3">
                      <span className="text-3xl">{getStatusIcon(projectStatus)}</span>
                      <span>{workspace.projectName}</span>
                    </CardTitle>
                    <CardDescription className="mt-2">
                      Status: <span className={`font-medium ${getStatusColor(projectStatus)}`}>
                        {projectStatus.charAt(0).toUpperCase() + projectStatus.slice(1)}
                      </span>
                    </CardDescription>
                  </div>
                  <Button variant="outline" onClick={() => handleModeChange('showcase')}>
                    Switch to Showcase
                  </Button>
                </div>
              </CardHeader>
              <CardContent>
                <div className="grid grid-cols-2 md:grid-cols-4 gap-4 mb-6">
                  <div className="text-center p-3 bg-[#111111] rounded-lg">
                    <div className="text-2xl mb-1">📊</div>
                    <div className="text-xs text-[#737373]">Canvas</div>
                    <div className="text-sm font-medium text-white">
                      {Math.round((Object.values(workspace.bmcData || {}).filter((v: any) => v?.trim?.()?.length > 0).length / 9) * 100)}%
                    </div>
                  </div>
                  <div className="text-center p-3 bg-[#111111] rounded-lg">
                    <div className="text-2xl mb-1">🎤</div>
                    <div className="text-xs text-[#737373]">Interviews</div>
                    <div className="text-sm font-medium text-white">
                      {workspace.interviews?.length || 0}
                    </div>
                  </div>
                  <div className="text-center p-3 bg-[#111111] rounded-lg">
                    <div className="text-2xl mb-1">✨</div>
                    <div className="text-xs text-[#737373]">Features</div>
                    <div className="text-sm font-medium text-white">
                      {workspace.mvpPlan?.features?.length || 0}
                    </div>
                  </div>
                  <div className="text-center p-3 bg-[#111111] rounded-lg">
                    <div className="text-2xl mb-1">📖</div>
                    <div className="text-xs text-[#737373]">Journal</div>
                    <div className="text-sm font-medium text-white">
                      {workspace.journal?.length || 0}
                    </div>
                  </div>
                </div>

                {/* Quick Actions */}
                <div className="space-y-2">
                  <h4 className="text-sm font-medium text-white mb-2">Quick Actions</h4>
                  <div className="grid grid-cols-2 gap-2">
                    <Button
                      variant="outline"
                      size="sm"
                      onClick={() => onToolSelect?.('canvas')}
                    >
                      Open Business Canvas
                    </Button>
                    <Button
                      variant="outline"
                      size="sm"
                      onClick={() => onToolSelect?.('mvp-planner')}
                    >
                      Plan MVP
                    </Button>
                    <Button
                      variant="outline"
                      size="sm"
                      onClick={() => onToolSelect?.('interview-guide')}
                    >
                      Customer Research
                    </Button>
                    <Button
                      variant="outline"
                      size="sm"
                      onClick={() => onToolSelect?.('journal')}
                    >
                      Write Journal Entry
                    </Button>
                  </div>
                </div>
              </CardContent>
            </Card>
          </motion.div>
        )}

        {/* Showcase Mode - Display finished project */}
        {currentMode === 'showcase' && (
          <motion.div
            key="showcase"
            initial={{ opacity: 0, y: 20 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: -20 }}
            className="space-y-6"
          >
            {/* Hero Section */}
            <Card variant="default" className="overflow-hidden">
              <div className="relative h-48 bg-gradient-to-br from-[#0070f3]/20 to-[#00d4ff]/20 flex items-center justify-center">
                <span className="text-6xl">{getStatusIcon(projectStatus)}</span>
              </div>
              <CardContent className="p-6">
                <h2 className="text-2xl font-bold text-white mb-2">{workspace.projectName}</h2>
                <p className="text-[#a3a3a3] mb-6">{workspace.description || 'No description provided'}</p>
                
                {/* External Links */}
                <div className="space-y-4">
                  <h3 className="text-sm font-medium text-white">Project Links</h3>
                  <div className="grid grid-cols-2 gap-3">
                    <input
                      type="url"
                      placeholder="GitHub Repository"
                      value={externalLinks.github}
                      onChange={(e) => setExternalLinks({ ...externalLinks, github: e.target.value })}
                      className="px-3 py-2 bg-[#111111] border border-[#262626] text-white rounded-lg focus:border-[#0070f3] focus:outline-none transition-colors text-sm"
                    />
                    <input
                      type="url"
                      placeholder="Live Demo URL"
                      value={externalLinks.live}
                      onChange={(e) => setExternalLinks({ ...externalLinks, live: e.target.value })}
                      className="px-3 py-2 bg-[#111111] border border-[#262626] text-white rounded-lg focus:border-[#0070f3] focus:outline-none transition-colors text-sm"
                    />
                    <input
                      type="url"
                      placeholder="Demo Video"
                      value={externalLinks.demo}
                      onChange={(e) => setExternalLinks({ ...externalLinks, demo: e.target.value })}
                      className="px-3 py-2 bg-[#111111] border border-[#262626] text-white rounded-lg focus:border-[#0070f3] focus:outline-none transition-colors text-sm"
                    />
                    <input
                      type="url"
                      placeholder="Pitch Video"
                      value={externalLinks.video}
                      onChange={(e) => setExternalLinks({ ...externalLinks, video: e.target.value })}
                      className="px-3 py-2 bg-[#111111] border border-[#262626] text-white rounded-lg focus:border-[#0070f3] focus:outline-none transition-colors text-sm"
                    />
                  </div>
                </div>

                {/* View Links */}
                <div className="flex space-x-3 mt-6">
                  {externalLinks.github && (
                    <a
                      href={externalLinks.github}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="flex items-center space-x-2 px-4 py-2 bg-[#111111] rounded-lg hover:bg-[#262626] transition-colors"
                    >
                      <svg className="w-5 h-5" fill="currentColor" viewBox="0 0 24 24">
                        <path d="M12 0c-6.626 0-12 5.373-12 12 0 5.302 3.438 9.8 8.207 11.387.599.111.793-.261.793-.577v-2.234c-3.338.726-4.033-1.416-4.033-1.416-.546-1.387-1.333-1.756-1.333-1.756-1.089-.745.083-.729.083-.729 1.205.084 1.839 1.237 1.839 1.237 1.07 1.834 2.807 1.304 3.492.997.107-.775.418-1.305.762-1.604-2.665-.305-5.467-1.334-5.467-5.931 0-1.311.469-2.381 1.236-3.221-.124-.303-.535-1.524.117-3.176 0 0 1.008-.322 3.301 1.23.957-.266 1.983-.399 3.003-.404 1.02.005 2.047.138 3.006.404 2.291-1.552 3.297-1.23 3.297-1.23.653 1.653.242 2.874.118 3.176.77.84 1.235 1.911 1.235 3.221 0 4.609-2.807 5.624-5.479 5.921.43.372.823 1.102.823 2.222v3.293c0 .319.192.694.801.576 4.765-1.589 8.199-6.086 8.199-11.386 0-6.627-5.373-12-12-12z"/>
                      </svg>
                      <span>View Code</span>
                    </a>
                  )}
                  {externalLinks.live && (
                    <a
                      href={externalLinks.live}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="flex items-center space-x-2 px-4 py-2 bg-[#0070f3] text-white rounded-lg hover:bg-[#0070f3]/80 transition-colors"
                    >
                      <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                        <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M10 6H6a2 2 0 00-2 2v10a2 2 0 002 2h10a2 2 0 002-2v-4M14 4h6m0 0v6m0-6L10 14" />
                      </svg>
                      <span>Live Demo</span>
                    </a>
                  )}
                </div>
              </CardContent>
            </Card>

            {/* Apply Business Tools Retroactively */}
            <Card variant="default">
              <CardHeader>
                <CardTitle>Apply Business Frameworks</CardTitle>
                <CardDescription>
                  Now that your project is built, apply business tools to understand and improve it
                </CardDescription>
              </CardHeader>
              <CardContent>
                <div className="grid grid-cols-2 gap-3">
                  <Button variant="outline" onClick={() => onToolSelect?.('canvas')}>
                    Map Business Model
                  </Button>
                  <Button variant="outline" onClick={() => onToolSelect?.('lean-canvas')}>
                    Identify Problem-Solution Fit
                  </Button>
                  <Button variant="outline" onClick={() => onToolSelect?.('interview-guide')}>
                    Validate with Customers
                  </Button>
                  <Button variant="outline" onClick={() => onToolSelect?.('mvp-planner')}>
                    Plan Next Features
                  </Button>
                </div>
              </CardContent>
            </Card>
          </motion.div>
        )}

        {/* Portfolio Mode - Public collection view */}
        {currentMode === 'portfolio' && (
          <motion.div
            key="portfolio"
            initial={{ opacity: 0, y: 20 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: -20 }}
            className="space-y-6"
          >
            <Card variant="default">
              <CardHeader>
                <CardTitle>Portfolio View</CardTitle>
                <CardDescription>
                  Create a public portfolio of your projects
                </CardDescription>
              </CardHeader>
              <CardContent>
                <div className="space-y-6">
                  {/* Portfolio Header */}
                  <div className="text-center py-8 border-b border-[#262626]">
                    <h2 className="text-2xl font-bold text-white mb-2">{workspace.projectName}</h2>
                    <p className="text-[#a3a3a3] max-w-2xl mx-auto">
                      {workspace.description}
                    </p>
                    <div className="flex justify-center space-x-6 mt-4">
                      <span className={`text-sm ${getStatusColor(projectStatus)}`}>
                        {getStatusIcon(projectStatus)} {projectStatus}
                      </span>
                      <span className="text-sm text-[#737373]">
                        Created {new Date(workspace.createdAt).toLocaleDateString()}
                      </span>
                    </div>
                  </div>

                  {/* Key Highlights */}
                  <div>
                    <h3 className="text-sm font-medium text-white mb-4">Key Highlights</h3>
                    <div className="grid grid-cols-2 md:grid-cols-3 gap-4">
                      {workspace.mvpPlan?.features?.slice(0, 3).map((feature, idx) => (
                        <div key={idx} className="p-3 bg-[#111111] rounded-lg">
                          <div className="text-[#0070f3] mb-1">✓</div>
                          <div className="text-sm text-white">{feature.name}</div>
                        </div>
                      ))}
                    </div>
                  </div>

                  {/* Journey Timeline */}
                  {workspace.journal?.length > 0 && (
                    <div>
                      <h3 className="text-sm font-medium text-white mb-4">Project Journey</h3>
                      <div className="space-y-2">
                        {workspace.journal.slice(-3).reverse().map((entry) => (
                          <div key={entry.id} className="flex space-x-3 text-sm">
                            <span className="text-[#737373]">
                              {new Date(entry.timestamp).toLocaleDateString()}
                            </span>
                            <span className="text-[#a3a3a3] flex-1 truncate">
                              {entry.content.slice(0, 100)}...
                            </span>
                          </div>
                        ))}
                      </div>
                    </div>
                  )}

                  {/* Share Options */}
                  <div className="pt-6 border-t border-[#262626]">
                    <Button variant="primary" className="w-full">
                      Make Project Public
                    </Button>
                  </div>
                </div>
              </CardContent>
            </Card>
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
};

export default ProjectProfileView;