/**
 * Simplified Onboarding - 2-Step Maximum for Immediate Value
 * Replaces the 9-step conversion killer with instant workspace creation
 */

import React, { useState } from 'react';
import { motion } from 'framer-motion';
import { Button } from '../ui/Button';

interface SimplifiedOnboardingProps {
  onComplete: (projectData: {
    name: string;
    type: 'personal' | 'class' | 'startup';
    description?: string;
  }) => void;
  onSkip: () => void;
}

const PROJECT_TYPES = [
  {
    id: 'personal' as const,
    title: 'Personal Project',
    description: 'Side projects & experiments',
    icon: '👤',
    bgColor: 'bg-blue-600/10',
    borderColor: 'border-blue-600/20',
    hoverColor: 'hover:bg-blue-600/20'
  },
  {
    id: 'class' as const,
    title: 'Class Assignment',
    description: 'Academic coursework',
    icon: '🎓',
    bgColor: 'bg-green-600/10',
    borderColor: 'border-green-600/20',
    hoverColor: 'hover:bg-green-600/20'
  },
  {
    id: 'startup' as const,
    title: 'Startup',
    description: 'Real venture building',
    icon: '🚀',
    bgColor: 'bg-red-600/10',
    borderColor: 'border-red-600/20',
    hoverColor: 'hover:bg-red-600/20'
  }
];

const STARTUP_EXAMPLES = [
  'Buffalo Food Tech',
  'WNY Marketplace',
  'Great Lakes Solutions',
  'Queen City Delivery',
  'Elmwood Innovation'
];

export const SimplifiedOnboarding: React.FC<SimplifiedOnboardingProps> = ({
  onComplete,
  onSkip
}) => {
  const [step, setStep] = useState(1);
  const [selectedType, setSelectedType] = useState<'personal' | 'class' | 'startup' | null>(null);
  const [projectName, setProjectName] = useState('');
  const [error, setError] = useState('');

  const handleTypeSelect = (type: 'personal' | 'class' | 'startup') => {
    setSelectedType(type);
    setError('');
    // Auto-advance to step 2 for faster flow
    setTimeout(() => setStep(2), 150);
  };

  const selectExample = (name: string) => {
    setProjectName(name);
  };

  const handleComplete = () => {
    if (!selectedType) {
      setError('Please select a project type');
      setStep(1);
      return;
    }

    if (!projectName.trim()) {
      setError('Please enter a project name');
      return;
    }

    if (projectName.trim().length < 2) {
      setError('Project name must be at least 2 characters');
      return;
    }

    onComplete({
      name: projectName.trim(),
      type: selectedType,
      description: `${selectedType.charAt(0).toUpperCase() + selectedType.slice(1)} project created in Buffalo Projects`
    });
  };

  const getTypeMessage = () => {
    switch (selectedType) {
      case 'startup':
        return {
          title: 'Launch Your Buffalo Startup',
          subtitle: 'Join 150+ Buffalo entrepreneurs already building',
          placeholder: 'e.g., Buffalo Tech Solutions'
        };
      case 'class':
        return {
          title: 'Your Class Project Workspace',
          subtitle: 'Perfect for assignments and academic work',
          placeholder: 'e.g., Marketing Plan Assignment'
        };
      case 'personal':
        return {
          title: 'Your Personal Project',
          subtitle: 'Explore ideas at your own pace',
          placeholder: 'e.g., My Side Business Idea'
        };
      default:
        return {
          title: 'Name Your Project',
          subtitle: 'Choose something memorable',
          placeholder: 'e.g., My Project'
        };
    }
  };

  return (
    <div className="min-h-screen bg-black text-white flex items-center justify-center p-4">
      <div className="w-full max-w-2xl">
        {/* Header */}
        <div className="text-center mb-8">
          <h1 className="text-2xl md:text-3xl font-bold mb-2">
            Create New Project
          </h1>
          <div className="flex items-center justify-center gap-2 text-sm text-gray-400">
            <span className="px-2 py-1 bg-green-600/20 rounded-full">Quick Setup</span>
            <span>Takes ~30 seconds</span>
          </div>
        </div>

        {step === 1 && (
          <motion.div
            initial={{ opacity: 0, x: 20 }}
            animate={{ opacity: 1, x: 0 }}
            exit={{ opacity: 0, x: -20 }}
            className="space-y-6"
          >
            <div className="text-center mb-6">
              <h2 className="text-xl font-semibold mb-2">Choose your path</h2>
              <p className="text-gray-400">This helps us customize your experience</p>
            </div>

            <div className="space-y-3">
              {PROJECT_TYPES.map((type) => (
                <button
                  key={type.id}
                  onClick={() => handleTypeSelect(type.id)}
                  className={`
                    w-full p-4 rounded-xl border-2 transition-all duration-200 text-left
                    ${selectedType === type.id
                      ? `${type.bgColor} ${type.borderColor} scale-105`
                      : `bg-gray-900/50 border-gray-700 ${type.hoverColor} hover:border-gray-600`
                    }
                  `}
                >
                  <div className="flex items-center space-x-4">
                    <div className="text-2xl">{type.icon}</div>
                    <div>
                      <div className="font-semibold text-white">{type.title}</div>
                      <div className="text-sm text-gray-400">{type.description}</div>
                    </div>
                  </div>
                </button>
              ))}
            </div>
          </motion.div>
        )}

        {step === 2 && selectedType && (
          <motion.div
            initial={{ opacity: 0, x: 20 }}
            animate={{ opacity: 1, x: 0 }}
            exit={{ opacity: 0, x: -20 }}
            className="space-y-6"
          >
            <div className="text-center mb-6">
              <h2 className="text-xl font-semibold mb-2">{getTypeMessage().title}</h2>
              <p className="text-gray-400">{getTypeMessage().subtitle}</p>
            </div>

            {/* Project Name Input */}
            <div className="space-y-4">
              <div>
                <input
                  type="text"
                  value={projectName}
                  onChange={(e) => {
                    setProjectName(e.target.value);
                    setError('');
                  }}
                  placeholder={getTypeMessage().placeholder}
                  className="w-full px-4 py-3 bg-gray-900 border border-gray-700 rounded-lg text-white placeholder-gray-400 focus:outline-none focus:border-blue-600"
                  maxLength={50}
                  autoFocus
                />
                <div className="text-right text-xs text-gray-500 mt-1">
                  {projectName.length}/50
                </div>
              </div>

              {/* Quick Examples for Startups */}
              {selectedType === 'startup' && (
                <div>
                  <p className="text-sm text-gray-400 mb-2">💡 Popular examples from other startup projects:</p>
                  <div className="flex flex-wrap gap-2">
                    {STARTUP_EXAMPLES.map((example) => (
                      <button
                        key={example}
                        onClick={() => selectExample(example)}
                        className="px-3 py-1 bg-gray-800 hover:bg-gray-700 rounded-lg text-xs transition-colors border border-gray-700 hover:border-gray-600"
                      >
                        {example} →
                      </button>
                    ))}
                  </div>
                </div>
              )}
            </div>

            {/* Actions */}
            <div className="flex gap-3 pt-4">
              <Button
                onClick={() => setStep(1)}
                variant="outline"
                className="flex-1"
              >
                Back
              </Button>
              <Button
                onClick={handleComplete}
                className="flex-1 bg-blue-600 hover:bg-blue-700"
                disabled={!projectName.trim()}
              >
                Create My Workspace
              </Button>
            </div>

            {/* Skip Option */}
            <div className="text-center">
              <button
                onClick={onSkip}
                className="text-sm text-gray-400 hover:text-gray-300 transition-colors"
              >
                Skip setup and start exploring →
              </button>
            </div>
          </motion.div>
        )}

        {error && (
          <div className="mt-4 p-3 bg-red-900/20 border border-red-700/50 rounded-lg">
            <p className="text-red-400 text-sm">{error}</p>
          </div>
        )}

        {/* Progress Footer */}
        <div className="flex items-center justify-center mt-8 space-x-6">
          <div className="flex items-center gap-2 text-xs text-gray-500">
            <div className="w-2 h-2 bg-green-600 rounded-full"></div>
            <span>150+ active projects</span>
          </div>
          <div className="flex items-center gap-2 text-xs text-gray-500">
            <div className="w-2 h-2 bg-blue-600 rounded-full"></div>
            <span>Trusted by UB students</span>
          </div>
        </div>
      </div>
    </div>
  );
};

export default SimplifiedOnboarding;