import { useState, useMemo } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import { MVPPlan, MVPFeature, Workspace } from '../../types';
import FreeAIService from '../../services/aiService';

// Extended MVP Plan type for strategic planning features
type ExtendedMVPPlan = MVPPlan & {
  risks?: string[];
  hypothesis?: string;
  successMetrics?: string[];
  launchDate?: string;
};

interface MVPStrategicPlannerProps {
  projectCode: string;
  initialData?: ExtendedMVPPlan;
  workspaceContext?: Workspace;
  onStateChange: (newPlan: ExtendedMVPPlan) => void;
}

const MVPStrategicPlanner: React.FC<MVPStrategicPlannerProps> = ({
  projectCode: _projectCode, // Unused but required by interface
  initialData,
  workspaceContext,
  onStateChange
}) => {
  // Extended MVP Plan with additional strategic planning fields
  const [mvpPlan, setMvpPlan] = useState<ExtendedMVPPlan>(initialData || {
    features: [],
    timeline: [],
    resources: {
      team: [],
      budget: 0,
      timeline: 12
    },
    riskAssessment: {
      technical: [],
      market: [],
      resource: []
    },
    risks: [],
    hypothesis: '',
    successMetrics: [],
    launchDate: ''
  });

  const [activeTab, setActiveTab] = useState<'strategy' | 'features' | 'timeline' | 'validation'>('strategy');
  const [showAddFeature, setShowAddFeature] = useState(false);
  const [_selectedQuadrant, _setSelectedQuadrant] = useState<string | null>(null);
  // Future enhancement: use selectedQuadrant for detailed quadrant view
  const [loadingAI, setLoadingAI] = useState(false);

  // Calculate MVP metrics
  const calculateMetrics = () => {
    const features = mvpPlan.features || [];
    const mustHave = features.filter(f => f.priority === 'must-have');
    const shouldHave = features.filter(f => f.priority === 'should-have');
    const niceToHave = features.filter(f => f.priority === 'nice-to-have');

    // Calculate total effort
    const effortMap = { low: 1, medium: 3, high: 5 };
    const totalEffort = features.reduce((acc, f) => acc + (effortMap[f.effort as keyof typeof effortMap] || 0), 0);

    // Calculate MVP score
    const scoreMap = {
      'must-have': 3,
      'should-have': 2,
      'nice-to-have': 1
    };
    const totalScore = features.reduce((acc, f) => {
      const priority = scoreMap[f.priority as keyof typeof scoreMap] || 0;
      const impact = f.impact === 'high' ? 3 : f.impact === 'medium' ? 2 : 1;
      return acc + (priority * impact);
    }, 0);

    // Estimate timeline based on effort
    const weeks = Math.ceil(totalEffort / 5); // Assuming 5 effort points per week

    return {
      totalFeatures: features.length,
      mustHave: mustHave.length,
      shouldHave: shouldHave.length,
      niceToHave: niceToHave.length,
      totalEffort,
      estimatedWeeks: weeks,
      mvpScore: totalScore,
      readiness: features.length > 0 ? Math.min(100, (mustHave.length / 3) * 100) : 0
    };
  };

  const metrics = calculateMetrics();

  // Prioritization matrix quadrants
  const getQuadrant = (feature: MVPFeature) => {
    const isHighImpact = feature.impact === 'high';
    const isLowEffort = feature.effort === 'low';

    if (isHighImpact && isLowEffort) {return 'quick-wins';}
    if (isHighImpact && !isLowEffort) {return 'major-projects';}
    if (!isHighImpact && isLowEffort) {return 'fill-ins';}
    return 'thankless-tasks';
  };

  const featuresByQuadrant = useMemo(() => {
    const quadrants = {
      'quick-wins': [] as MVPFeature[],
      'major-projects': [] as MVPFeature[],
      'fill-ins': [] as MVPFeature[],
      'thankless-tasks': [] as MVPFeature[]
    };

    mvpPlan.features?.forEach(feature => {
      const quadrant = getQuadrant(feature);
      quadrants[quadrant].push(feature);
    });

    return quadrants;
  }, [mvpPlan.features]);

  // Generate AI suggestions
  const generateAISuggestions = async () => {
    setLoadingAI(true);
    try {
      const prompt = `For the MVP of "${workspaceContext?.projectName || 'this project'}", suggest:
        1. Core hypothesis to validate
        2. 3 key success metrics
        3. Top 3 must-have features
        4. Main risks to consider
        Be specific and actionable.`;

      const suggestion = await FreeAIService.generateText(prompt, workspaceContext);

      // Parse and apply suggestions (simplified for demo)
      const lines = suggestion.split('\n');
      if (lines.length > 0) {
        setMvpPlan(prev => ({
          ...prev,
          hypothesis: lines[0] || prev.hypothesis
        }));
      }
    } catch (error) {
      console.error('AI suggestion failed:', error);
    } finally {
      setLoadingAI(false);
    }
  };

  // Add new feature
  const addFeature = (feature: Partial<MVPFeature>) => {
    const newFeature: MVPFeature = {
      id: `feature_${Date.now()}`,
      name: feature.name || '',
      description: feature.description || '',
      priority: feature.priority || 'should-have',
      effort: feature.effort || 'medium',
      impact: feature.impact || 'medium',
      userStory: feature.userStory || '',
      acceptanceCriteria: feature.acceptanceCriteria || [],
      dependencies: [],
      status: 'planned' // Default status for new features
    };

    const updatedPlan = {
      ...mvpPlan,
      features: [...(mvpPlan.features || []), newFeature]
    };

    setMvpPlan(updatedPlan);
    onStateChange(updatedPlan);
    setShowAddFeature(false);
  };

  // Remove feature
  const removeFeature = (featureId: string) => {
    const updatedPlan = {
      ...mvpPlan,
      features: mvpPlan.features?.filter(f => f.id !== featureId) || []
    };
    setMvpPlan(updatedPlan);
    onStateChange(updatedPlan);
  };

  // Update hypothesis
  const updateHypothesis = (hypothesis: string) => {
    const updatedPlan = { ...mvpPlan, hypothesis };
    setMvpPlan(updatedPlan);
    onStateChange(updatedPlan);
  };

  // Add success metric
  const addSuccessMetric = (metric: string) => {
    const updatedPlan = {
      ...mvpPlan,
      successMetrics: [...(mvpPlan.successMetrics || []), metric]
    };
    setMvpPlan(updatedPlan);
    onStateChange(updatedPlan);
  };

  return (
    <div className="space-y-6">
      {/* Header with Metrics */}
      <motion.div
        initial={{ opacity: 0, y: -20 }}
        animate={{ opacity: 1, y: 0 }}
        className="bg-gradient-to-r from-purple-900/20 to-blue-900/20 rounded-xl p-6 border border-purple-800/30"
      >
        <div className="flex flex-col lg:flex-row lg:items-center lg:justify-between gap-4">
          <div>
            <h1 className="text-2xl font-bold text-white flex items-center gap-3">
              <span className="text-3xl">🚀</span>
              MVP Strategic Planner
            </h1>
            <p className="text-gray-400 mt-1">
              Build the right product with minimal resources
            </p>
          </div>

          <div className="flex items-center gap-6">
            {/* MVP Readiness Score */}
            <div className="text-center">
              <div className="relative w-20 h-20">
                <svg className="transform -rotate-90 w-20 h-20">
                  <circle
                    cx="40"
                    cy="40"
                    r="36"
                    stroke="currentColor"
                    strokeWidth="8"
                    fill="none"
                    className="text-gray-700"
                  />
                  <circle
                    cx="40"
                    cy="40"
                    r="36"
                    stroke="currentColor"
                    strokeWidth="8"
                    fill="none"
                    strokeDasharray={`${metrics.readiness * 2.26} 226`}
                    className="text-purple-500 transition-all duration-500"
                  />
                </svg>
                <div className="absolute inset-0 flex items-center justify-center">
                  <span className="text-2xl font-bold text-white">
                    {Math.round(metrics.readiness)}%
                  </span>
                </div>
              </div>
              <p className="text-xs text-gray-400 mt-1">MVP Ready</p>
            </div>

            {/* Quick Stats */}
            <div className="grid grid-cols-2 gap-3 text-center">
              <div>
                <p className="text-2xl font-bold text-white">{metrics.totalFeatures}</p>
                <p className="text-xs text-gray-400">Features</p>
              </div>
              <div>
                <p className="text-2xl font-bold text-white">{metrics.estimatedWeeks}w</p>
                <p className="text-xs text-gray-400">Timeline</p>
              </div>
            </div>

            {/* AI Suggestion Button */}
            <button
              onClick={generateAISuggestions}
              disabled={loadingAI}
              className="px-4 py-2 bg-purple-600 hover:bg-purple-700 text-white rounded-lg transition-colors flex items-center gap-2"
            >
              {loadingAI ? (
                <motion.div
                  className="w-4 h-4 border-2 border-white border-t-transparent rounded-full"
                  animate={{ rotate: 360 }}
                  transition={{ duration: 1, repeat: Infinity, ease: "linear" }}
                />
              ) : (
                <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2}
                    d="M13 10V3L4 14h7v7l9-11h-7z" />
                </svg>
              )}
              AI Suggest
            </button>
          </div>
        </div>

        {/* Progress Bar */}
        <div className="mt-4">
          <div className="flex items-center justify-between text-xs text-gray-400 mb-1">
            <span>MVP Definition Progress</span>
            <span>{metrics.mvpScore} points</span>
          </div>
          <div className="h-2 bg-gray-700 rounded-full overflow-hidden">
            <motion.div
              className="h-full bg-gradient-to-r from-purple-500 to-blue-500"
              initial={{ width: 0 }}
              animate={{ width: `${Math.min(100, (metrics.totalFeatures / 10) * 100)}%` }}
              transition={{ duration: 0.5 }}
            />
          </div>
        </div>
      </motion.div>

      {/* Navigation Tabs */}
      <div className="flex gap-2 border-b border-gray-800">
        {[
          { id: 'strategy', label: '🎯 Strategy', color: 'purple' },
          { id: 'features', label: '⚡ Features', color: 'blue' },
          { id: 'timeline', label: '📅 Timeline', color: 'green' },
          { id: 'validation', label: '✅ Validation', color: 'yellow' }
        ].map((tab) => (
          <button
            key={tab.id}
            onClick={() => setActiveTab(tab.id as any)}
            className={`px-4 py-2 font-medium transition-colors border-b-2 ${
              activeTab === tab.id
                ? 'text-white border-purple-500'
                : 'text-gray-400 border-transparent hover:text-white'
            }`}
          >
            {tab.label}
          </button>
        ))}
      </div>

      {/* Content Area */}
      <AnimatePresence mode="wait">
        {/* Strategy Tab */}
        {activeTab === 'strategy' && (
          <motion.div
            key="strategy"
            initial={{ opacity: 0, y: 10 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: -10 }}
            className="grid grid-cols-1 lg:grid-cols-2 gap-6"
          >
            {/* MVP Hypothesis */}
            <div className="bg-gray-900/50 rounded-xl p-6 border border-gray-800">
              <h3 className="text-lg font-semibold text-white mb-4 flex items-center gap-2">
                <span>💡</span> MVP Hypothesis
              </h3>
              <textarea
                value={mvpPlan.hypothesis || ''}
                onChange={(e) => updateHypothesis(e.target.value)}
                placeholder="What assumption are you testing with this MVP? What problem does it solve?"
                className="w-full h-32 px-4 py-3 bg-gray-800 border border-gray-700 rounded-lg text-white placeholder-gray-500 focus:border-purple-500 focus:outline-none resize-none"
              />
              <p className="text-xs text-gray-500 mt-2">
                Example: "Users need a simple way to track their business model progress"
              </p>
            </div>

            {/* Success Metrics */}
            <div className="bg-gray-900/50 rounded-xl p-6 border border-gray-800">
              <h3 className="text-lg font-semibold text-white mb-4 flex items-center gap-2">
                <span>📊</span> Success Metrics
              </h3>
              <div className="space-y-2 mb-4">
                {mvpPlan.successMetrics?.map((metric, index) => (
                  <div key={index} className="flex items-center gap-2 p-2 bg-gray-800 rounded">
                    <span className="text-green-400">✓</span>
                    <span className="text-sm text-white flex-1">{metric}</span>
                    <button
                      onClick={() => {
                        const updated = mvpPlan.successMetrics?.filter((_, i) => i !== index);
                        const updatedPlan = { ...mvpPlan, successMetrics: updated };
                        setMvpPlan(updatedPlan);
                        onStateChange(updatedPlan);
                      }}
                      className="text-red-400 hover:text-red-300"
                    >
                      ×
                    </button>
                  </div>
                ))}
              </div>
              <div className="flex gap-2">
                <input
                  type="text"
                  placeholder="Add success metric..."
                  className="flex-1 px-3 py-2 bg-gray-800 border border-gray-700 rounded-lg text-white placeholder-gray-500 focus:border-purple-500 focus:outline-none"
                  onKeyPress={(e) => {
                    if (e.key === 'Enter' && e.currentTarget.value) {
                      addSuccessMetric(e.currentTarget.value);
                      e.currentTarget.value = '';
                    }
                  }}
                />
              </div>
            </div>

            {/* Prioritization Matrix */}
            <div className="lg:col-span-2 bg-gray-900/50 rounded-xl p-6 border border-gray-800">
              <h3 className="text-lg font-semibold text-white mb-4 flex items-center gap-2">
                <span>🎯</span> Feature Prioritization Matrix
              </h3>

              <div className="grid grid-cols-2 gap-4 h-96">
                {/* Quick Wins - High Impact, Low Effort */}
                <div
                  className="bg-green-900/20 border-2 border-green-600/30 rounded-lg p-4 relative hover:bg-green-900/30 transition-colors cursor-pointer"
                  onClick={() => _setSelectedQuadrant('quick-wins')}
                >
                  <h4 className="text-sm font-medium text-green-400 mb-2">Quick Wins</h4>
                  <p className="text-xs text-gray-500 mb-3">High Impact, Low Effort</p>
                  <div className="space-y-2">
                    {featuresByQuadrant['quick-wins'].slice(0, 3).map(feature => (
                      <div key={feature.id} className="p-2 bg-gray-800 rounded text-xs text-white">
                        {feature.name}
                      </div>
                    ))}
                    {featuresByQuadrant['quick-wins'].length > 3 && (
                      <p className="text-xs text-gray-500">
                        +{featuresByQuadrant['quick-wins'].length - 3} more
                      </p>
                    )}
                  </div>
                  <div className="absolute top-4 right-4 text-2xl font-bold text-green-400">
                    {featuresByQuadrant['quick-wins'].length}
                  </div>
                </div>

                {/* Major Projects - High Impact, High Effort */}
                <div
                  className="bg-blue-900/20 border-2 border-blue-600/30 rounded-lg p-4 relative hover:bg-blue-900/30 transition-colors cursor-pointer"
                  onClick={() => _setSelectedQuadrant('major-projects')}
                >
                  <h4 className="text-sm font-medium text-blue-400 mb-2">Major Projects</h4>
                  <p className="text-xs text-gray-500 mb-3">High Impact, High Effort</p>
                  <div className="space-y-2">
                    {featuresByQuadrant['major-projects'].slice(0, 3).map(feature => (
                      <div key={feature.id} className="p-2 bg-gray-800 rounded text-xs text-white">
                        {feature.name}
                      </div>
                    ))}
                    {featuresByQuadrant['major-projects'].length > 3 && (
                      <p className="text-xs text-gray-500">
                        +{featuresByQuadrant['major-projects'].length - 3} more
                      </p>
                    )}
                  </div>
                  <div className="absolute top-4 right-4 text-2xl font-bold text-blue-400">
                    {featuresByQuadrant['major-projects'].length}
                  </div>
                </div>

                {/* Fill Ins - Low Impact, Low Effort */}
                <div
                  className="bg-yellow-900/20 border-2 border-yellow-600/30 rounded-lg p-4 relative hover:bg-yellow-900/30 transition-colors cursor-pointer"
                  onClick={() => _setSelectedQuadrant('fill-ins')}
                >
                  <h4 className="text-sm font-medium text-yellow-400 mb-2">Fill Ins</h4>
                  <p className="text-xs text-gray-500 mb-3">Low Impact, Low Effort</p>
                  <div className="space-y-2">
                    {featuresByQuadrant['fill-ins'].slice(0, 3).map(feature => (
                      <div key={feature.id} className="p-2 bg-gray-800 rounded text-xs text-white">
                        {feature.name}
                      </div>
                    ))}
                    {featuresByQuadrant['fill-ins'].length > 3 && (
                      <p className="text-xs text-gray-500">
                        +{featuresByQuadrant['fill-ins'].length - 3} more
                      </p>
                    )}
                  </div>
                  <div className="absolute top-4 right-4 text-2xl font-bold text-yellow-400">
                    {featuresByQuadrant['fill-ins'].length}
                  </div>
                </div>

                {/* Thankless Tasks - Low Impact, High Effort */}
                <div
                  className="bg-red-900/20 border-2 border-red-600/30 rounded-lg p-4 relative hover:bg-red-900/30 transition-colors cursor-pointer"
                  onClick={() => _setSelectedQuadrant('thankless-tasks')}
                >
                  <h4 className="text-sm font-medium text-red-400 mb-2">Avoid These</h4>
                  <p className="text-xs text-gray-500 mb-3">Low Impact, High Effort</p>
                  <div className="space-y-2">
                    {featuresByQuadrant['thankless-tasks'].slice(0, 3).map(feature => (
                      <div key={feature.id} className="p-2 bg-gray-800 rounded text-xs text-white">
                        {feature.name}
                      </div>
                    ))}
                    {featuresByQuadrant['thankless-tasks'].length > 3 && (
                      <p className="text-xs text-gray-500">
                        +{featuresByQuadrant['thankless-tasks'].length - 3} more
                      </p>
                    )}
                  </div>
                  <div className="absolute top-4 right-4 text-2xl font-bold text-red-400">
                    {featuresByQuadrant['thankless-tasks'].length}
                  </div>
                </div>
              </div>

              {/* Matrix Labels */}
              <div className="flex items-center justify-center mt-4 text-xs text-gray-500">
                <span className="absolute left-6">← Low Effort</span>
                <span>Effort</span>
                <span className="absolute right-6">High Effort →</span>
              </div>
            </div>
          </motion.div>
        )}

        {/* Features Tab */}
        {activeTab === 'features' && (
          <motion.div
            key="features"
            initial={{ opacity: 0, y: 10 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: -10 }}
            className="space-y-6"
          >
            {/* Add Feature Button */}
            <div className="flex justify-between items-center">
              <h3 className="text-lg font-semibold text-white">Feature Backlog</h3>
              <button
                onClick={() => setShowAddFeature(true)}
                className="px-4 py-2 bg-purple-600 hover:bg-purple-700 text-white rounded-lg transition-colors flex items-center gap-2"
              >
                <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 4v16m8-8H4" />
                </svg>
                Add Feature
              </button>
            </div>

            {/* Feature Cards */}
            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
              {mvpPlan.features?.map((feature) => {
                const quadrant = getQuadrant(feature);
                const quadrantColors = {
                  'quick-wins': 'border-green-600/30 bg-green-900/10',
                  'major-projects': 'border-blue-600/30 bg-blue-900/10',
                  'fill-ins': 'border-yellow-600/30 bg-yellow-900/10',
                  'thankless-tasks': 'border-red-600/30 bg-red-900/10'
                };

                return (
                  <motion.div
                    key={feature.id}
                    initial={{ opacity: 0, scale: 0.9 }}
                    animate={{ opacity: 1, scale: 1 }}
                    exit={{ opacity: 0, scale: 0.9 }}
                    className={`p-4 rounded-lg border-2 ${quadrantColors[quadrant]} hover:scale-105 transition-transform`}
                  >
                    <div className="flex items-start justify-between mb-2">
                      <h4 className="text-sm font-medium text-white">{feature.name}</h4>
                      <button
                        onClick={() => removeFeature(feature.id)}
                        className="text-red-400 hover:text-red-300"
                      >
                        ×
                      </button>
                    </div>

                    <p className="text-xs text-gray-400 mb-3 line-clamp-2">
                      {feature.description}
                    </p>

                    <div className="flex items-center gap-2 mb-3">
                      <span className={`px-2 py-0.5 text-xs rounded ${
                        feature.priority === 'must-have' ? 'bg-red-900/50 text-red-400' :
                        feature.priority === 'should-have' ? 'bg-yellow-900/50 text-yellow-400' :
                        'bg-gray-700 text-gray-400'
                      }`}>
                        {feature.priority}
                      </span>
                      <span className="px-2 py-0.5 bg-gray-700 text-gray-400 text-xs rounded">
                        {feature.effort} effort
                      </span>
                      <span className="px-2 py-0.5 bg-gray-700 text-gray-400 text-xs rounded">
                        {feature.impact} impact
                      </span>
                    </div>

                    {feature.userStory && (
                      <p className="text-xs text-gray-500 italic">
                        "{feature.userStory}"
                      </p>
                    )}
                  </motion.div>
                );
              })}

              {mvpPlan.features?.length === 0 && (
                <div className="col-span-full text-center py-12">
                  <span className="text-5xl mb-3 block">📦</span>
                  <p className="text-gray-400">No features defined yet</p>
                  <button
                    onClick={() => setShowAddFeature(true)}
                    className="mt-3 text-sm text-purple-400 hover:text-purple-300"
                  >
                    Add your first feature →
                  </button>
                </div>
              )}
            </div>
          </motion.div>
        )}

        {/* Timeline Tab */}
        {activeTab === 'timeline' && (
          <motion.div
            key="timeline"
            initial={{ opacity: 0, y: 10 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: -10 }}
            className="space-y-6"
          >
            <div className="bg-gray-900/50 rounded-xl p-6 border border-gray-800">
              <h3 className="text-lg font-semibold text-white mb-4">Development Timeline</h3>

              {/* Sprint Overview */}
              <div className="grid grid-cols-1 lg:grid-cols-4 gap-4 mb-6">
                <div className="text-center p-4 bg-gray-800 rounded-lg">
                  <p className="text-3xl font-bold text-white">{metrics.estimatedWeeks}</p>
                  <p className="text-sm text-gray-400">Weeks Total</p>
                </div>
                <div className="text-center p-4 bg-gray-800 rounded-lg">
                  <p className="text-3xl font-bold text-white">
                    {Math.ceil(metrics.estimatedWeeks / 2)}
                  </p>
                  <p className="text-sm text-gray-400">Sprints (2-week)</p>
                </div>
                <div className="text-center p-4 bg-gray-800 rounded-lg">
                  <p className="text-3xl font-bold text-white">{metrics.totalEffort}</p>
                  <p className="text-sm text-gray-400">Story Points</p>
                </div>
                <div className="text-center p-4 bg-gray-800 rounded-lg">
                  <p className="text-3xl font-bold text-white">
                    {new Date(Date.now() + metrics.estimatedWeeks * 7 * 24 * 60 * 60 * 1000).toLocaleDateString('en-US', { month: 'short', day: 'numeric' })}
                  </p>
                  <p className="text-sm text-gray-400">Est. Launch</p>
                </div>
              </div>

              {/* Visual Timeline */}
              <div className="relative">
                <div className="absolute left-8 top-0 bottom-0 w-0.5 bg-gray-700"></div>

                {['Sprint 1', 'Sprint 2', 'Sprint 3', 'Launch'].map((sprint, index) => (
                  <div key={sprint} className="relative flex items-center mb-8 last:mb-0">
                    <div className={`absolute left-6 w-4 h-4 rounded-full ${
                      index === 0 ? 'bg-blue-500' : 'bg-gray-600'
                    }`}></div>
                    <div className="ml-16">
                      <h4 className="text-sm font-medium text-white mb-1">{sprint}</h4>
                      <p className="text-xs text-gray-400">
                        Week {index * 2 + 1}-{index * 2 + 2}
                      </p>
                      {index < 3 && (
                        <div className="mt-2 space-y-1">
                          {mvpPlan.features
                            ?.filter(f => f.priority === (index === 0 ? 'must-have' : index === 1 ? 'should-have' : 'nice-to-have'))
                            .slice(0, 3)
                            .map(feature => (
                              <div key={feature.id} className="text-xs text-gray-500">
                                • {feature.name}
                              </div>
                            ))}
                        </div>
                      )}
                    </div>
                  </div>
                ))}
              </div>
            </div>
          </motion.div>
        )}

        {/* Validation Tab */}
        {activeTab === 'validation' && (
          <motion.div
            key="validation"
            initial={{ opacity: 0, y: 10 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: -10 }}
            className="grid grid-cols-1 lg:grid-cols-2 gap-6"
          >
            <div className="bg-gray-900/50 rounded-xl p-6 border border-gray-800">
              <h3 className="text-lg font-semibold text-white mb-4">Validation Checklist</h3>
              <div className="space-y-3">
                {[
                  { label: 'Problem clearly defined', done: (mvpPlan.hypothesis?.length || 0) > 0 },
                  { label: 'Target users identified', done: (workspaceContext?.bmcData?.customerSegments?.length || 0) > 0 },
                  { label: 'Success metrics defined', done: (mvpPlan.successMetrics?.length || 0) > 0 },
                  { label: 'Core features prioritized', done: metrics.mustHave > 0 },
                  { label: 'Timeline estimated', done: metrics.estimatedWeeks > 0 },
                  { label: 'Resources allocated', done: false },
                  { label: 'Risks identified', done: (mvpPlan.risks?.length || 0) > 0 },
                  { label: 'Testing plan ready', done: false }
                ].map((item, index) => (
                  <div key={index} className="flex items-center gap-3">
                    <div className={`w-5 h-5 rounded-full flex items-center justify-center ${
                      item.done ? 'bg-green-600' : 'bg-gray-700'
                    }`}>
                      {item.done && (
                        <svg className="w-3 h-3 text-white" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                          <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={3} d="M5 13l4 4L19 7" />
                        </svg>
                      )}
                    </div>
                    <span className={`text-sm ${item.done ? 'text-white' : 'text-gray-500'}`}>
                      {item.label}
                    </span>
                  </div>
                ))}
              </div>
            </div>

            <div className="bg-gray-900/50 rounded-xl p-6 border border-gray-800">
              <h3 className="text-lg font-semibold text-white mb-4">Risk Assessment</h3>
              <div className="space-y-3">
                <div className="p-3 bg-red-900/20 border border-red-600/30 rounded-lg">
                  <div className="flex items-center justify-between mb-1">
                    <span className="text-sm font-medium text-red-400">Technical Risk</span>
                    <span className="text-xs text-red-400">High</span>
                  </div>
                  <p className="text-xs text-gray-400">
                    Complex integrations may delay timeline
                  </p>
                </div>
                <div className="p-3 bg-yellow-900/20 border border-yellow-600/30 rounded-lg">
                  <div className="flex items-center justify-between mb-1">
                    <span className="text-sm font-medium text-yellow-400">Market Risk</span>
                    <span className="text-xs text-yellow-400">Medium</span>
                  </div>
                  <p className="text-xs text-gray-400">
                    User adoption uncertain without validation
                  </p>
                </div>
                <div className="p-3 bg-green-900/20 border border-green-600/30 rounded-lg">
                  <div className="flex items-center justify-between mb-1">
                    <span className="text-sm font-medium text-green-400">Resource Risk</span>
                    <span className="text-xs text-green-400">Low</span>
                  </div>
                  <p className="text-xs text-gray-400">
                    Team capacity aligned with timeline
                  </p>
                </div>
              </div>
              <button className="w-full mt-4 px-3 py-2 bg-gray-800 hover:bg-gray-700 text-white text-sm rounded-lg transition-colors">
                Add Risk Assessment
              </button>
            </div>
          </motion.div>
        )}
      </AnimatePresence>

      {/* Add Feature Modal */}
      <AnimatePresence>
        {showAddFeature && (
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            className="fixed inset-0 bg-black/50 z-50 flex items-center justify-center p-4"
            onClick={() => setShowAddFeature(false)}
          >
            <motion.div
              initial={{ scale: 0.9 }}
              animate={{ scale: 1 }}
              exit={{ scale: 0.9 }}
              className="bg-gray-900 rounded-xl p-6 max-w-2xl w-full max-h-[90vh] overflow-y-auto"
              onClick={(e) => e.stopPropagation()}
            >
              <h2 className="text-xl font-semibold text-white mb-4">Add New Feature</h2>

              <form
                onSubmit={(e) => {
                  e.preventDefault();
                  const formData = new FormData(e.currentTarget);
                  addFeature({
                    name: formData.get('name') as string,
                    description: formData.get('description') as string,
                    priority: formData.get('priority') as any,
                    effort: formData.get('effort') as any,
                    impact: formData.get('impact') as any,
                    userStory: formData.get('userStory') as string
                  });
                }}
                className="space-y-4"
              >
                <div>
                  <label className="block text-sm font-medium text-white mb-1">Feature Name*</label>
                  <input
                    name="name"
                    type="text"
                    required
                    placeholder="e.g., User Authentication"
                    className="w-full px-4 py-2 bg-gray-800 border border-gray-700 rounded-lg text-white placeholder-gray-500 focus:border-purple-500 focus:outline-none"
                  />
                </div>

                <div>
                  <label className="block text-sm font-medium text-white mb-1">Description</label>
                  <textarea
                    name="description"
                    rows={3}
                    placeholder="What does this feature do?"
                    className="w-full px-4 py-2 bg-gray-800 border border-gray-700 rounded-lg text-white placeholder-gray-500 focus:border-purple-500 focus:outline-none resize-none"
                  />
                </div>

                <div className="grid grid-cols-3 gap-4">
                  <div>
                    <label className="block text-sm font-medium text-white mb-1">Priority*</label>
                    <select
                      name="priority"
                      required
                      className="w-full px-4 py-2 bg-gray-800 border border-gray-700 rounded-lg text-white focus:border-purple-500 focus:outline-none"
                    >
                      <option value="must-have">Must Have</option>
                      <option value="should-have">Should Have</option>
                      <option value="nice-to-have">Nice to Have</option>
                    </select>
                  </div>

                  <div>
                    <label className="block text-sm font-medium text-white mb-1">Effort*</label>
                    <select
                      name="effort"
                      required
                      className="w-full px-4 py-2 bg-gray-800 border border-gray-700 rounded-lg text-white focus:border-purple-500 focus:outline-none"
                    >
                      <option value="low">Low</option>
                      <option value="medium">Medium</option>
                      <option value="high">High</option>
                    </select>
                  </div>

                  <div>
                    <label className="block text-sm font-medium text-white mb-1">Impact*</label>
                    <select
                      name="impact"
                      required
                      className="w-full px-4 py-2 bg-gray-800 border border-gray-700 rounded-lg text-white focus:border-purple-500 focus:outline-none"
                    >
                      <option value="low">Low</option>
                      <option value="medium">Medium</option>
                      <option value="high">High</option>
                    </select>
                  </div>
                </div>

                <div>
                  <label className="block text-sm font-medium text-white mb-1">User Story</label>
                  <textarea
                    name="userStory"
                    rows={2}
                    placeholder="As a [user], I want [goal] so that [benefit]"
                    className="w-full px-4 py-2 bg-gray-800 border border-gray-700 rounded-lg text-white placeholder-gray-500 focus:border-purple-500 focus:outline-none resize-none"
                  />
                </div>

                <div className="flex gap-3">
                  <button
                    type="button"
                    onClick={() => setShowAddFeature(false)}
                    className="flex-1 px-4 py-2 bg-gray-800 hover:bg-gray-700 text-white rounded-lg transition-colors"
                  >
                    Cancel
                  </button>
                  <button
                    type="submit"
                    className="flex-1 px-4 py-2 bg-purple-600 hover:bg-purple-700 text-white rounded-lg transition-colors"
                  >
                    Add Feature
                  </button>
                </div>
              </form>
            </motion.div>
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
};

export default MVPStrategicPlanner;