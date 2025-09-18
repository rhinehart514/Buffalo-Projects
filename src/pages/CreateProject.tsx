import React, { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { motion } from 'framer-motion';
import { ProjectService } from '../services/projectService';
import { ClassService } from '../services/classService';
import { useWorkspaceStore } from '../stores/workspaceStore';
import { useAuthStore } from '../stores/authStore';
import { useAppStore } from '../stores/appStore';
import { Button } from '../components/ui/Button';
import { Card } from '../components/ui/Card';
import { logger } from '../utils/logger';

const CreateProject = () => {
  const navigate = useNavigate();
  const { setWorkspace } = useWorkspaceStore();
  const { isAuthenticated, user, addProjectCode } = useAuthStore();
  const { setError, clearError } = useAppStore();
  
  const [projectName, setProjectName] = useState('');
  const [projectDescription, setProjectDescription] = useState('');
  const [classCode, setClassCode] = useState('');
  const [projectType, setProjectType] = useState<'personal' | 'class' | 'startup'>('personal');
  const [isCreating, setIsCreating] = useState(false);

  const handleCreate = async (e: React.FormEvent) => {
    e.preventDefault();
    
    if (!projectName.trim()) {
      setError('Project name is required');
      return;
    }

    setIsCreating(true);
    clearError();

    try {
      // Create the workspace
      const newWorkspace = ProjectService.createWorkspace(
        projectName.trim(),
        projectDescription.trim(),
        classCode || undefined
      );

      // Save it immediately to ensure persistence
      ProjectService.saveWorkspace(newWorkspace);
      
      // Set it in the store
      setWorkspace(newWorkspace);
      
      // Track for authenticated users
      if (isAuthenticated && user) {
        addProjectCode(newWorkspace.code);
      }

      // Associate with class if provided
      if (classCode) {
        ClassService.associateProjectWithClass(newWorkspace.code, classCode);
      }

      // Navigate to the workspace
      navigate(`/workspace/${newWorkspace.code}`, { 
        replace: true,
        state: { fromCreate: true } 
      });
      
    } catch (err) {
      // This will be removed in production builds
      if (process.env.NODE_ENV === 'development') {
        logger.error('Error creating project:', err);
      }
      setError('Failed to create project. Please try again.');
      setIsCreating(false);
    }
  };

  const suggestedNames = [
    "My Startup Idea",
    "Business Venture 2024",
    "Innovation Project",
    "Market Disruption Plan",
    "Buffalo Tech Initiative"
  ];

  return (
    <div className="min-h-screen bg-black text-white">
      {/* Header */}
      <header className="fixed top-0 w-full z-50 bg-black/80 backdrop-blur-md border-b border-zinc-800">
        <div className="max-w-6xl mx-auto px-6 h-16 flex items-center justify-between">
          <div className="flex items-center gap-4">
            <button
              onClick={() => navigate('/')}
              className="text-gray-400 hover:text-white transition-colors"
            >
              ← Back
            </button>
            <h1 className="text-xl font-semibold">Create New Project</h1>
          </div>
          {isAuthenticated && (
            <span className="text-sm text-gray-400">
              Creating as {user?.name}
            </span>
          )}
        </div>
      </header>

      {/* Main Content */}
      <main className="pt-24 px-6 max-w-2xl mx-auto">
        <motion.div
          initial={{ opacity: 0, y: 20 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.6 }}
        >
          <Card className="p-8">
            <form onSubmit={handleCreate} className="space-y-6">
              {/* Project Type Selection */}
              <div>
                <label className="block text-sm font-medium mb-3">
                  What type of project is this?
                </label>
                <div className="grid grid-cols-3 gap-3">
                  {[
                    { value: 'personal', label: 'Personal', icon: '👤', color: 'blue' },
                    { value: 'class', label: 'Class Assignment', icon: '🎓', color: 'purple' },
                    { value: 'startup', label: 'Startup', icon: '🚀', color: 'green' }
                  ].map((type) => (
                    <button
                      key={type.value}
                      type="button"
                      onClick={() => setProjectType(type.value as any)}
                      className={`p-4 rounded-lg border transition-all ${
                        projectType === type.value
                          ? `border-${type.color}-500 bg-${type.color}-500/10`
                          : 'border-zinc-700 hover:border-zinc-600'
                      }`}
                    >
                      <div className="text-2xl mb-1">{type.icon}</div>
                      <div className="text-sm">{type.label}</div>
                    </button>
                  ))}
                </div>
              </div>

              {/* Project Name */}
              <div>
                <label className="block text-sm font-medium mb-2">
                  Project Name *
                </label>
                <input
                  type="text"
                  value={projectName}
                  onChange={(e) => setProjectName(e.target.value)}
                  placeholder="Enter your project name..."
                  className="w-full px-4 py-3 bg-zinc-800 border border-zinc-700 rounded-lg focus:border-blue-500 focus:outline-none transition-colors"
                  autoFocus
                  required
                />
                {projectName.length === 0 && (
                  <div className="mt-2 flex flex-wrap gap-2">
                    {suggestedNames.slice(0, 3).map((name) => (
                      <button
                        key={name}
                        type="button"
                        onClick={() => setProjectName(name)}
                        className="text-xs px-2 py-1 bg-zinc-800 hover:bg-zinc-700 rounded transition-colors"
                      >
                        {name}
                      </button>
                    ))}
                  </div>
                )}
              </div>

              {/* Project Description */}
              <div>
                <label className="block text-sm font-medium mb-2">
                  Description
                </label>
                <textarea
                  value={projectDescription}
                  onChange={(e) => setProjectDescription(e.target.value)}
                  placeholder="What problem are you solving? Who is your target customer?"
                  rows={4}
                  className="w-full px-4 py-3 bg-zinc-800 border border-zinc-700 rounded-lg focus:border-blue-500 focus:outline-none resize-none transition-colors"
                />
                <p className="text-xs text-gray-500 mt-1">
                  This helps our AI provide better suggestions
                </p>
              </div>

              {/* Class Code (conditional) */}
              {projectType === 'class' && (
                <div>
                  <label className="block text-sm font-medium mb-2">
                    Class Code (Optional)
                  </label>
                  <input
                    type="text"
                    value={classCode}
                    onChange={(e) => setClassCode(e.target.value.toUpperCase())}
                    placeholder="ENT-101"
                    pattern="[A-Z]{3,4}-\d{3}"
                    className="w-full px-4 py-3 bg-zinc-800 border border-zinc-700 rounded-lg focus:border-purple-500 focus:outline-none font-mono transition-colors"
                  />
                  <p className="text-xs text-gray-500 mt-1">
                    If provided by your instructor
                  </p>
                </div>
              )}

              {/* Value Prop Section */}
              <div className="bg-zinc-900 rounded-lg p-4">
                <h3 className="text-sm font-medium mb-2 flex items-center gap-2">
                  🎯 Your Entrepreneurial Memory System
                </h3>
                <ul className="text-xs text-gray-400 space-y-1">
                  <li>• Your unique code preserves your exact thinking context</li>
                  <li>• Come back to this project months later and pick up where you left off</li>
                  <li>• All your insights, pivots, and decisions are permanently saved</li>
                  {projectType === 'class' && (
                    <li>• Transform coursework into real portfolio documentation</li>
                  )}
                  {projectType === 'startup' && (
                    <li>• Share your journey with the Buffalo entrepreneurial community</li>
                  )}
                </ul>
              </div>

              {/* Action Buttons */}
              <div className="flex gap-4 pt-4">
                <Button
                  type="submit"
                  variant="primary"
                  className="flex-1"
                  disabled={isCreating || !projectName.trim()}
                >
                  {isCreating ? (
                    <span className="flex items-center justify-center gap-2">
                      <span className="animate-spin rounded-full h-4 w-4 border-b-2 border-white"></span>
                      Creating...
                    </span>
                  ) : (
                    'Create Project'
                  )}
                </Button>
                <Button
                  type="button"
                  onClick={() => navigate('/')}
                  variant="secondary"
                  className="flex-1"
                  disabled={isCreating}
                >
                  Cancel
                </Button>
              </div>
            </form>
          </Card>

          {/* Additional Options */}
          <div className="mt-8 text-center">
            <p className="text-sm text-gray-500 mb-2">
              Have a project code already?
            </p>
            <button
              onClick={() => navigate('/')}
              className="text-blue-500 hover:text-blue-400 text-sm transition-colors"
            >
              Enter existing code →
            </button>
          </div>
        </motion.div>
      </main>
    </div>
  );
};

export default CreateProject;