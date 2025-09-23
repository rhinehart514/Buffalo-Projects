import { useState } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import { Workspace, MVPPlan, MVPFeature } from '../../types';
import { Button } from '../ui/Button';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '../ui/Card';

interface MVPPlannerProps {
  workspace: Workspace;
  onSave: (mvpPlan: MVPPlan) => void;
}

const MVPPlannerContextual = ({ workspace, onSave }: MVPPlannerProps) => {
  const [currentStep, setCurrentStep] = useState(0);
  const [mvpPlan, setMvpPlan] = useState<MVPPlan>({
    features: [],
    timeline: [],
    resources: {
      team: [],
      budget: 0,
      timeline: 0
    },
    riskAssessment: {
      technical: [],
      market: [],
      resource: []
    }
  });

  const context = workspace.context;
  const isBuffaloFocused = context?.buffaloConnection !== 'remote';

  // Generate Buffalo-specific suggestions based on context
  const getBuffaloResources = () => {
    if (!context) { return []; }

    const resources = [];

    if (context.buffaloConnection === 'student') {
      resources.push('UB Startup Labs', 'Student Innovation Hub', 'Academic Advisors');
    }

    if (context.industry === 'technology') {
      resources.push('Buffalo Startup Week', 'TechBuffalo Network', '43North Alumni');
    }

    if (context.stage === 'idea' || context.stage === 'research') {
      resources.push('SCORE Buffalo Mentors', 'Buffalo Niagara Partnership');
    }

    return resources;
  };

  // Generate timeline suggestions based on context
  const getTimelineSuggestions = () => {
    if (!context) { return { phases: 3, totalWeeks: 12 }; }

    const timeMap = {
      '1-month': { phases: 2, totalWeeks: 4 },
      '3-months': { phases: 3, totalWeeks: 12 },
      '6-months': { phases: 4, totalWeeks: 24 },
      '1-year': { phases: 5, totalWeeks: 48 },
      'ongoing': { phases: 6, totalWeeks: 104 } // ~2 years
    };

    return timeMap[context.timeline] || { phases: 3, totalWeeks: 12 };
  };

  // Generate feature suggestions based on Business Model Canvas
  const getFeatureSuggestions = () => {
    const suggestions: Partial<MVPFeature>[] = [];

    if (workspace.bmcData?.valuePropositions) {
      suggestions.push({
        name: 'Core Value Delivery',
        description: 'Implement the main value proposition',
        priority: 'must-have',
        effort: 'high',
        impact: 'high'
      });
    }

    if (workspace.bmcData?.customerSegments) {
      suggestions.push({
        name: 'User Onboarding',
        description: 'Help target customers get started quickly',
        priority: 'must-have',
        effort: 'medium',
        impact: 'high'
      });
    }

    if (workspace.bmcData?.revenueStreams) {
      suggestions.push({
        name: 'Payment Integration',
        description: 'Enable revenue collection',
        priority: 'should-have',
        effort: 'medium',
        impact: 'high'
      });
    }

    // Buffalo-specific features
    if (isBuffaloFocused) {
      suggestions.push({
        name: 'Buffalo Localization',
        description: 'Add Buffalo-specific content and references',
        priority: 'should-have',
        effort: 'low',
        impact: 'medium'
      });
    }

    return suggestions;
  };

  const steps = [
    {
      id: 'overview',
      title: 'MVP Overview',
      description: 'Define your minimum viable product strategy',
      icon: '🎯'
    },
    {
      id: 'features',
      title: 'Feature Planning',
      description: 'Prioritize features for your MVP',
      icon: '⚡'
    },
    {
      id: 'timeline',
      title: 'Timeline & Milestones',
      description: 'Create realistic development timeline',
      icon: '📅'
    },
    {
      id: 'resources',
      title: 'Resources & Team',
      description: 'Plan your resource requirements',
      icon: '👥'
    },
    {
      id: 'risks',
      title: 'Risk Assessment',
      description: 'Identify and mitigate potential risks',
      icon: '⚠️'
    },
    {
      id: 'buffalo-integration',
      title: 'Buffalo Ecosystem',
      description: 'Leverage local resources and network',
      icon: '🏙️'
    }
  ];

  const currentStepData = steps[currentStep];
  const isLastStep = currentStep === steps.length - 1;

  const handleNext = () => {
    if (isLastStep) {
      onSave(mvpPlan);
    } else {
      setCurrentStep(prev => prev + 1);
    }
  };

  const handleBack = () => {
    if (currentStep > 0) {
      setCurrentStep(prev => prev - 1);
    }
  };

  const renderStepContent = () => {
    switch (currentStepData.id) {
      case 'overview':
        return (
          <div className="space-y-6">
            <div className="text-center py-8">
              <div className="text-6xl mb-6">🎯</div>
              <h2 className="text-2xl font-bold text-white mb-4">
                {context?.stage === 'idea' ? 'Transform Your Idea into an MVP' :
                 context?.stage === 'launched' ? 'Optimize Your Existing Product' :
                 'Plan Your MVP Strategy'}
              </h2>
              <p className="text-gray-400 text-lg mb-6 max-w-2xl mx-auto">
                Based on your project context and Business Model Canvas, we'll help you create a
                focused MVP plan that validates your core assumptions with minimal resources.
              </p>
            </div>

            {context && (
              <div className="bg-zinc-900 rounded-lg p-6">
                <h3 className="text-lg font-semibold text-white mb-4">Your Project Context</h3>
                <div className="grid grid-cols-1 md:grid-cols-2 gap-4 text-sm">
                  <div>
                    <span className="text-gray-400">Industry:</span>{' '}
                    <span className="text-white capitalize">{context.industry.replace('-', ' ')}</span>
                  </div>
                  <div>
                    <span className="text-gray-400">Stage:</span>{' '}
                    <span className="text-white capitalize">{context.stage.replace('-', ' ')}</span>
                  </div>
                  <div>
                    <span className="text-gray-400">Timeline:</span>{' '}
                    <span className="text-white">{context.timeline.replace('-', ' ')}</span>
                  </div>
                  <div>
                    <span className="text-gray-400">Team:</span>{' '}
                    <span className="text-white capitalize">{context.teamSize.replace('-', ' ')}</span>
                  </div>
                  <div>
                    <span className="text-gray-400">Budget:</span>{' '}
                    <span className="text-white capitalize">{context.budget.replace('-', ' ')}</span>
                  </div>
                  <div>
                    <span className="text-gray-400">Buffalo Connection:</span>{' '}
                    <span className="text-white capitalize">{context.buffaloConnection}</span>
                  </div>
                </div>

                {isBuffaloFocused && (
                  <div className="mt-4 p-3 bg-blue-500/10 border border-blue-500/20 rounded-lg">
                    <div className="flex items-center gap-2 text-blue-400 text-sm">
                      <span>🏙️</span>
                      <span>Buffalo-focused MVP plan will include local resources and opportunities</span>
                    </div>
                  </div>
                )}
              </div>
            )}

            <div className="bg-gradient-to-r from-blue-500/5 to-purple-500/5 p-6 rounded-lg border border-zinc-700">
              <h3 className="text-lg font-semibold text-white mb-3">What You&apos;ll Create</h3>
              <div className="space-y-3">
                <div className="flex items-start gap-3">
                  <div className="w-6 h-6 rounded-full bg-blue-500/20 flex items-center justify-center flex-shrink-0 mt-0.5">
                    <span className="text-xs font-bold text-blue-400">1</span>
                  </div>
                  <div>
                    <p className="text-white">Prioritized feature list based on your Business Canvas</p>
                    <p className="text-sm text-gray-400">Focus on features that validate core assumptions</p>
                  </div>
                </div>
                <div className="flex items-start gap-3">
                  <div className="w-6 h-6 rounded-full bg-blue-500/20 flex items-center justify-center flex-shrink-0 mt-0.5">
                    <span className="text-xs font-bold text-blue-400">2</span>
                  </div>
                  <div>
                    <p className="text-white">Realistic timeline with {getTimelineSuggestions().phases} development phases</p>
                    <p className="text-sm text-gray-400">Aligned with your {context?.timeline} goal</p>
                  </div>
                </div>
                <div className="flex items-start gap-3">
                  <div className="w-6 h-6 rounded-full bg-blue-500/20 flex items-center justify-center flex-shrink-0 mt-0.5">
                    <span className="text-xs font-bold text-blue-400">3</span>
                  </div>
                  <div>
                    <p className="text-white">Resource plan optimized for {context?.budget} budget</p>
                    <p className="text-sm text-gray-400">Include Buffalo ecosystem connections</p>
                  </div>
                </div>
              </div>
            </div>
          </div>
        );

      case 'features':
        return (
          <div className="space-y-6">
            <div>
              <h3 className="text-lg font-semibold text-white mb-4">Feature Prioritization</h3>
              <p className="text-gray-400 mb-6">
                Based on your Business Model Canvas, here are suggested features for your MVP:
              </p>

              <div className="space-y-4">
                {getFeatureSuggestions().map((suggestion, index) => (
                  <div key={index} className="bg-zinc-900 rounded-lg p-4 border border-zinc-700">
                    <div className="flex items-start justify-between">
                      <div className="flex-1">
                        <h4 className="text-white font-medium">{suggestion.name}</h4>
                        <p className="text-sm text-gray-400 mt-1">{suggestion.description}</p>
                        <div className="flex items-center gap-4 mt-3">
                          <span className={`px-2 py-1 rounded text-xs ${
                            suggestion.priority === 'must-have' ? 'bg-red-500/20 text-red-400' :
                            suggestion.priority === 'should-have' ? 'bg-yellow-500/20 text-yellow-400' :
                            'bg-green-500/20 text-green-400'
                          }`}>
                            {suggestion.priority}
                          </span>
                          <span className="text-xs text-gray-500">
                            Effort: {suggestion.effort} • Impact: {suggestion.impact}
                          </span>
                        </div>
                      </div>
                      <div className="ml-4">
                        <Button
                          variant="outline"
                          size="sm"
                          onClick={() => {
                            // Add feature to plan
                            const feature: MVPFeature = {
                              id: `feature_${Date.now()}_${index}`,
                              name: suggestion.name || '',
                              description: suggestion.description || '',
                              priority: suggestion.priority || 'nice-to-have',
                              effort: suggestion.effort || 'medium',
                              impact: suggestion.impact || 'medium',
                              status: 'idea',
                              dependencies: [],
                              userStory: '',
                              acceptanceCriteria: []
                            };
                            setMvpPlan(prev => ({
                              ...prev,
                              features: [...prev.features, feature]
                            }));
                          }}
                        >
                          Add to MVP
                        </Button>
                      </div>
                    </div>
                  </div>
                ))}
              </div>

              {mvpPlan.features.length > 0 && (
                <div className="mt-6">
                  <h4 className="text-white font-medium mb-3">Your MVP Features ({mvpPlan.features.length})</h4>
                  <div className="space-y-2">
                    {mvpPlan.features.map((feature) => (
                      <div key={feature.id} className="bg-blue-500/10 border border-blue-500/20 rounded-lg p-3">
                        <div className="flex items-center justify-between">
                          <span className="text-white">{feature.name}</span>
                          <span className={`px-2 py-1 rounded text-xs ${
                            feature.priority === 'must-have' ? 'bg-red-500/20 text-red-400' :
                            feature.priority === 'should-have' ? 'bg-yellow-500/20 text-yellow-400' :
                            'bg-green-500/20 text-green-400'
                          }`}>
                            {feature.priority}
                          </span>
                        </div>
                      </div>
                    ))}
                  </div>
                </div>
              )}
            </div>
          </div>
        );

      case 'buffalo-integration':
        return (
          <div className="space-y-6">
            <div className="text-center py-4">
              <div className="text-4xl mb-4">🏙️</div>
              <h3 className="text-xl font-semibold text-white mb-2">Leverage Buffalo&apos;s Ecosystem</h3>
              <p className="text-gray-400">
                Connect with local resources to accelerate your MVP development
              </p>
            </div>

            <div className="space-y-4">
              <div>
                <h4 className="text-white font-medium mb-3">Recommended Buffalo Resources</h4>
                <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
                  {getBuffaloResources().map((resource, index) => (
                    <div key={index} className="bg-zinc-900 rounded-lg p-4 border border-zinc-700">
                      <div className="flex items-center gap-3">
                        <div className="w-8 h-8 rounded-full bg-blue-500/20 flex items-center justify-center">
                          <span className="text-sm">🤝</span>
                        </div>
                        <span className="text-white">{resource}</span>
                      </div>
                    </div>
                  ))}
                </div>
              </div>

              <div className="bg-gradient-to-r from-blue-500/5 to-purple-500/5 p-6 rounded-lg border border-zinc-700">
                <h4 className="text-white font-medium mb-3">Buffalo Launch Strategy</h4>
                <div className="space-y-3">
                  <div className="flex items-start gap-3">
                    <span className="text-blue-400">•</span>
                    <div>
                      <p className="text-white">Start with Buffalo beta testing community</p>
                      <p className="text-sm text-gray-400">Leverage local networks for initial user feedback</p>
                    </div>
                  </div>
                  <div className="flex items-start gap-3">
                    <span className="text-blue-400">•</span>
                    <div>
                      <p className="text-white">Present at Buffalo Startup Week</p>
                      <p className="text-sm text-gray-400">Annual event perfect for MVP showcasing</p>
                    </div>
                  </div>
                  <div className="flex items-start gap-3">
                    <span className="text-blue-400">•</span>
                    <div>
                      <p className="text-white">Connect with 43North alumni network</p>
                      <p className="text-sm text-gray-400">Learn from successful Buffalo startups</p>
                    </div>
                  </div>
                </div>
              </div>
            </div>
          </div>
        );

      default:
        return (
          <div className="text-center py-8">
            <p className="text-gray-400">Step content coming soon...</p>
          </div>
        );
    }
  };

  return (
    <div className="max-w-4xl mx-auto p-6">
      <Card variant="default">
        <CardHeader>
          <div className="flex items-center justify-between mb-4">
            <div className="flex items-center space-x-3">
              <div className="text-2xl">{currentStepData.icon}</div>
              <div>
                <CardTitle>{currentStepData.title}</CardTitle>
                <CardDescription>{currentStepData.description}</CardDescription>
              </div>
            </div>
          </div>

          {/* Progress Bar */}
          <div className="w-full bg-zinc-800 rounded-full h-2">
            <div
              className="bg-blue-500 h-2 rounded-full transition-all duration-300"
              style={{ width: `${((currentStep + 1) / steps.length) * 100}%` }}
            />
          </div>
          <div className="text-xs text-gray-400 mt-2">
            Step {currentStep + 1} of {steps.length}
          </div>
        </CardHeader>

        <CardContent>
          <AnimatePresence mode="wait">
            <motion.div
              key={currentStep}
              initial={{ opacity: 0, x: 20 }}
              animate={{ opacity: 1, x: 0 }}
              exit={{ opacity: 0, x: -20 }}
              transition={{ duration: 0.3 }}
            >
              {renderStepContent()}
            </motion.div>
          </AnimatePresence>

          <div className="flex justify-between mt-8">
            <div>
              {currentStep > 0 && (
                <Button variant="outline" onClick={handleBack}>
                  Back
                </Button>
              )}
            </div>

            <Button
              variant="primary"
              onClick={handleNext}
            >
              {isLastStep ? 'Save MVP Plan' : 'Next'}
            </Button>
          </div>
        </CardContent>
      </Card>
    </div>
  );
};

export default MVPPlannerContextual;