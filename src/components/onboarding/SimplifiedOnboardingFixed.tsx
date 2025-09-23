/**
 * Simplified Onboarding - Fixed with inline styles
 */

import React, { useState } from 'react';
import { motion } from 'framer-motion';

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
    color: '#3b82f6'
  },
  {
    id: 'class' as const,
    title: 'Class Assignment',
    description: 'Academic coursework',
    icon: '🎓',
    color: '#10b981'
  },
  {
    id: 'startup' as const,
    title: 'Startup',
    description: 'Real venture building',
    icon: '🚀',
    color: '#f59e0b'
  }
];

const STARTUP_EXAMPLES = [
  'Buffalo Food Tech',
  'WNY Marketplace',
  'Great Lakes Solutions',
  'Queen City Delivery',
  'Elmwood Innovation'
];

export const SimplifiedOnboardingFixed: React.FC<SimplifiedOnboardingProps> = ({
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

  return (
    <div style={{
      minHeight: '100vh',
      backgroundColor: '#000',
      color: '#fff',
      display: 'flex',
      alignItems: 'center',
      justifyContent: 'center',
      padding: '20px'
    }}>
      <motion.div
        initial={{ opacity: 0, y: 20 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ duration: 0.6 }}
        style={{
          width: '100%',
          maxWidth: '600px'
        }}
      >
        {/* Header */}
        <div style={{ textAlign: 'center', marginBottom: '40px' }}>
          <h1 style={{
            fontSize: '36px',
            fontWeight: 'bold',
            marginBottom: '8px'
          }}>
            Create New Project
          </h1>
          <div style={{
            display: 'inline-flex',
            alignItems: 'center',
            gap: '8px',
            padding: '6px 16px',
            backgroundColor: 'rgba(59, 130, 246, 0.1)',
            border: '1px solid rgba(59, 130, 246, 0.2)',
            borderRadius: '20px',
            fontSize: '14px',
            color: '#60a5fa'
          }}>
            <span style={{
              width: '8px',
              height: '8px',
              backgroundColor: '#10b981',
              borderRadius: '50%',
              display: 'inline-block'
            }}></span>
            Quick Setup • Takes ~30 seconds
          </div>
        </div>

        {step === 1 && (
          <motion.div
            initial={{ opacity: 0, x: 20 }}
            animate={{ opacity: 1, x: 0 }}
            exit={{ opacity: 0, x: -20 }}
          >
            <div style={{ marginBottom: '32px' }}>
              <h2 style={{
                fontSize: '24px',
                fontWeight: '600',
                marginBottom: '8px'
              }}>
                Choose your path
              </h2>
              <p style={{ color: '#9ca3af' }}>
                This helps us customize your experience
              </p>
            </div>

            <div style={{
              display: 'grid',
              gap: '16px',
              gridTemplateColumns: 'repeat(auto-fit, minmax(250px, 1fr))'
            }}>
              {PROJECT_TYPES.map((type) => (
                <motion.button
                  key={type.id}
                  onClick={() => handleTypeSelect(type.id)}
                  whileHover={{ scale: 1.02 }}
                  whileTap={{ scale: 0.98 }}
                  style={{
                    padding: '20px',
                    backgroundColor: 'rgba(255,255,255,0.03)',
                    border: `2px solid ${selectedType === type.id ? type.color : 'rgba(255,255,255,0.1)'}`,
                    borderRadius: '12px',
                    cursor: 'pointer',
                    textAlign: 'left',
                    transition: 'all 0.2s'
                  }}
                >
                  <div style={{
                    display: 'flex',
                    alignItems: 'flex-start',
                    gap: '12px'
                  }}>
                    <span style={{ fontSize: '24px' }}>{type.icon}</span>
                    <div>
                      <div style={{
                        fontSize: '18px',
                        fontWeight: '600',
                        marginBottom: '4px',
                        color: '#fff'
                      }}>
                        {type.title}
                      </div>
                      <div style={{
                        fontSize: '14px',
                        color: '#9ca3af'
                      }}>
                        {type.description}
                      </div>
                    </div>
                  </div>
                </motion.button>
              ))}
            </div>
          </motion.div>
        )}

        {step === 2 && (
          <motion.div
            initial={{ opacity: 0, x: 20 }}
            animate={{ opacity: 1, x: 0 }}
            exit={{ opacity: 0, x: -20 }}
          >
            <div style={{ marginBottom: '32px' }}>
              <h2 style={{
                fontSize: '24px',
                fontWeight: '600',
                marginBottom: '8px'
              }}>
                Name your project
              </h2>
              <p style={{ color: '#9ca3af' }}>
                Give your {selectedType} a memorable name
              </p>
            </div>

            <div style={{ marginBottom: '24px' }}>
              <input
                type="text"
                value={projectName}
                onChange={(e) => setProjectName(e.target.value)}
                placeholder="Enter project name..."
                style={{
                  width: '100%',
                  padding: '16px',
                  backgroundColor: 'rgba(255,255,255,0.05)',
                  border: '2px solid rgba(255,255,255,0.1)',
                  borderRadius: '12px',
                  color: '#fff',
                  fontSize: '16px',
                  outline: 'none'
                }}
                autoFocus
              />
            </div>

            {selectedType === 'startup' && (
              <div style={{ marginBottom: '24px' }}>
                <p style={{
                  fontSize: '14px',
                  color: '#9ca3af',
                  marginBottom: '12px'
                }}>
                  Need inspiration? Try these Buffalo-themed examples:
                </p>
                <div style={{
                  display: 'flex',
                  flexWrap: 'wrap',
                  gap: '8px'
                }}>
                  {STARTUP_EXAMPLES.map((example) => (
                    <button
                      key={example}
                      onClick={() => selectExample(example)}
                      style={{
                        padding: '6px 12px',
                        backgroundColor: 'rgba(168, 85, 247, 0.1)',
                        border: '1px solid rgba(168, 85, 247, 0.2)',
                        borderRadius: '6px',
                        color: '#a78bfa',
                        fontSize: '12px',
                        cursor: 'pointer',
                        transition: 'all 0.2s'
                      }}
                    >
                      {example}
                    </button>
                  ))}
                </div>
              </div>
            )}

            {error && (
              <div style={{
                padding: '12px',
                backgroundColor: 'rgba(239, 68, 68, 0.1)',
                border: '1px solid rgba(239, 68, 68, 0.2)',
                borderRadius: '8px',
                color: '#f87171',
                fontSize: '14px',
                marginBottom: '24px'
              }}>
                {error}
              </div>
            )}

            <div style={{
              display: 'flex',
              gap: '12px',
              flexDirection: 'column'
            }}>
              <button
                onClick={handleComplete}
                disabled={!projectName.trim()}
                style={{
                  width: '100%',
                  padding: '16px',
                  backgroundColor: projectName.trim() ? '#3b82f6' : 'rgba(255,255,255,0.05)',
                  color: projectName.trim() ? '#fff' : '#6b7280',
                  border: 'none',
                  borderRadius: '12px',
                  fontSize: '16px',
                  fontWeight: '600',
                  cursor: projectName.trim() ? 'pointer' : 'not-allowed',
                  transition: 'all 0.2s'
                }}
              >
                Create Project
              </button>

              <button
                onClick={() => setStep(1)}
                style={{
                  width: '100%',
                  padding: '12px',
                  backgroundColor: 'transparent',
                  color: '#9ca3af',
                  border: '1px solid rgba(255,255,255,0.1)',
                  borderRadius: '8px',
                  fontSize: '14px',
                  cursor: 'pointer'
                }}
              >
                ← Back to project type
              </button>
            </div>
          </motion.div>
        )}

        {/* Footer Stats */}
        <div style={{
          display: 'flex',
          justifyContent: 'center',
          gap: '32px',
          marginTop: '48px',
          fontSize: '14px',
          color: '#6b7280'
        }}>
          <div style={{ textAlign: 'center' }}>
            <div style={{ fontWeight: '600', color: '#3b82f6' }}>150+</div>
            <div>active projects</div>
          </div>
          <div style={{ textAlign: 'center' }}>
            <div style={{ fontWeight: '600', color: '#10b981' }}>Trusted by UB students</div>
          </div>
        </div>
      </motion.div>
    </div>
  );
};

export default SimplifiedOnboardingFixed;