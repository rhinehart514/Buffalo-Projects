import { useState, useEffect, useRef } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import { Workspace } from '../../types';
import { Button } from '../ui/Button';
import SubmitToProfessorButton from '../professor/SubmitToProfessorButton';

interface Feature {
  id: string;
  name: string;
  description: string;
  priority: 'must-have' | 'should-have' | 'nice-to-have';
  effort: 'low' | 'medium' | 'high';
  impact: 'low' | 'medium' | 'high';
  status: 'idea' | 'planned' | 'in-progress' | 'done';
  dependencies: string[];
  userStory: string;
  acceptanceCriteria: string[];
}

interface MVPPlan {
  features: Feature[];
  timeline: {
    phase: string;
    duration: number;
    features: string[];
  }[];
  resources: {
    team: string[];
    budget: number;
    timeline: number;
  };
  riskAssessment: {
    technical: string[];
    market: string[];
    resource: string[];
  };
}

interface MVPPlannerProps {
  projectCode: string;
  initialData?: MVPPlan;
  onStateChange: (newState: MVPPlan) => void;
  workspaceContext?: Workspace;
  className?: string;
}

const defaultFeatureTemplates = [
  {
    category: 'Authentication',
    features: [
      { name: 'User Registration', description: 'Allow users to create accounts', userStory: 'As a user, I want to create an account so that I can save my progress' },
      { name: 'User Login', description: 'Allow users to sign in', userStory: 'As a returning user, I want to log in so that I can access my saved data' },
      { name: 'Password Reset', description: 'Allow users to reset forgotten passwords', userStory: 'As a user, I want to reset my password so that I can regain access to my account' }
    ]
  },
  {
    category: 'Core Features',
    features: [
      { name: 'Dashboard', description: 'Main user interface', userStory: 'As a user, I want to see an overview of my activity so that I can understand my progress' },
      { name: 'Data Entry', description: 'Primary data input functionality', userStory: 'As a user, I want to input my data easily so that I can use the service' },
      { name: 'Search', description: 'Find and filter content', userStory: 'As a user, I want to search for content so that I can find what I need quickly' }
    ]
  },
  {
    category: 'Social',
    features: [
      { name: 'Share Content', description: 'Allow users to share with others', userStory: 'As a user, I want to share my work so that I can get feedback' },
      { name: 'Comments', description: 'Enable user feedback and discussion', userStory: 'As a user, I want to comment on content so that I can provide feedback' },
      { name: 'User Profiles', description: 'Public user information pages', userStory: 'As a user, I want a profile page so that others can learn about me' }
    ]
  }
];

const MVPPlanner = ({
  projectCode: _projectCode,
  initialData,
  onStateChange,
  workspaceContext: _workspaceContext,
  className = ''
}: MVPPlannerProps) => {
  const [mvpPlan, setMvpPlan] = useState<MVPPlan>(
    initialData || {
      features: [],
      timeline: [],
      resources: { team: [], budget: 0, timeline: 12 },
      riskAssessment: { technical: [], market: [], resource: [] }
    }
  );

  const [activeView, setActiveView] = useState<'features' | 'timeline' | 'resources' | 'risks'>('features');
  const [showTemplates, setShowTemplates] = useState(false);
  const [newFeature, setNewFeature] = useState<Partial<Feature>>({
    name: '',
    description: '',
    priority: 'should-have',
    effort: 'medium',
    impact: 'medium',
    status: 'idea',
    dependencies: [],
    userStory: '',
    acceptanceCriteria: []
  });
  const [_editingFeature, _setEditingFeature] = useState<string | null>(null);
  const [_showMatrix, _setShowMatrix] = useState(false);

  const saveTimeoutRef = useRef<NodeJS.Timeout | null>(null);

  // Auto-save with debouncing
  useEffect(() => {
    // Clear existing timeout
    if (saveTimeoutRef.current) {
      clearTimeout(saveTimeoutRef.current);
    }

    // Set new timeout
    saveTimeoutRef.current = setTimeout(() => {
      onStateChange(mvpPlan);
    }, 1000);

    // Cleanup function
    return () => {
      if (saveTimeoutRef.current) {
        clearTimeout(saveTimeoutRef.current);
      }
    };
  }, [mvpPlan]); // Removed onStateChange from deps to prevent infinite loops

  const addFeature = () => {
    if (!newFeature.name || !newFeature.description) {return;}

    const feature: Feature = {
      id: `feature_${Date.now()}`,
      name: newFeature.name,
      description: newFeature.description,
      priority: newFeature.priority || 'should-have',
      effort: newFeature.effort || 'medium',
      impact: newFeature.impact || 'medium',
      status: 'idea',
      dependencies: [],
      userStory: newFeature.userStory || '',
      acceptanceCriteria: newFeature.acceptanceCriteria || []
    };

    setMvpPlan(prev => ({
      ...prev,
      features: [...prev.features, feature]
    }));

    setNewFeature({
      name: '',
      description: '',
      priority: 'should-have',
      effort: 'medium',
      impact: 'medium',
      status: 'idea',
      dependencies: [],
      userStory: '',
      acceptanceCriteria: []
    });
  };


  const deleteFeature = (featureId: string) => {
    setMvpPlan(prev => ({
      ...prev,
      features: prev.features.filter(f => f.id !== featureId)
    }));
  };

  const addTemplateFeature = (template: { name: string; description: string; userStory: string }) => {
    const feature: Feature = {
      id: `feature_${Date.now()}`,
      name: template.name,
      description: template.description,
      priority: 'should-have',
      effort: 'medium',
      impact: 'medium',
      status: 'idea',
      dependencies: [],
      userStory: template.userStory,
      acceptanceCriteria: []
    };

    setMvpPlan(prev => ({
      ...prev,
      features: [...prev.features, feature]
    }));
  };

  const generateTimeline = () => {
    const mustHave = mvpPlan.features.filter(f => f.priority === 'must-have');
    const shouldHave = mvpPlan.features.filter(f => f.priority === 'should-have');
    const niceToHave = mvpPlan.features.filter(f => f.priority === 'nice-to-have');

    const timeline = [
      {
        phase: 'MVP Core',
        duration: 4,
        features: mustHave.map(f => f.id)
      },
      {
        phase: 'MVP Enhanced',
        duration: 6,
        features: shouldHave.slice(0, 3).map(f => f.id)
      },
      {
        phase: 'Post-MVP',
        duration: 8,
        features: [...shouldHave.slice(3), ...niceToHave.slice(0, 2)].map(f => f.id)
      }
    ];

    setMvpPlan(prev => ({ ...prev, timeline }));
  };

  const getPriorityStats = () => {
    const total = mvpPlan.features.length;
    const mustHave = mvpPlan.features.filter(f => f.priority === 'must-have').length;
    const shouldHave = mvpPlan.features.filter(f => f.priority === 'should-have').length;
    const niceToHave = mvpPlan.features.filter(f => f.priority === 'nice-to-have').length;

    return { total, mustHave, shouldHave, niceToHave };
  };


  const priorityColors = {
    'must-have': '#ef4444',
    'should-have': '#f59e0b', 
    'nice-to-have': '#10b981'
  };

  const effortColors = {
    'low': '#10b981',
    'medium': '#f59e0b',
    'high': '#ef4444'
  };

  const stats = getPriorityStats();

  return (
    <div className={`relative ${className}`}>
      {/* Header */}
      <motion.div 
        className="flex items-center justify-between mb-6"
        initial={{ opacity: 0, y: -10 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ duration: 0.3 }}
      >
        <div>
          <h1 className="text-2xl font-bold text-white mb-1">MVP Planner</h1>
          <div className="flex items-center space-x-4 text-sm text-[#a3a3a3]">
            <div className="flex items-center space-x-2">
              <div className="w-3 h-3 bg-[#ef4444] rounded-full"></div>
              <span>{stats.mustHave} must-have</span>
            </div>
            <div className="w-1 h-4 bg-[#262626] rounded-full"></div>
            <div>{stats.total} total features</div>
          </div>
        </div>

        <div className="flex items-center space-x-3">
          <motion.button
            onClick={() => setShowTemplates(!showTemplates)}
            className="p-2 text-[#737373] hover:text-white hover:bg-[#262626] rounded-lg transition-colors"
            whileHover={{ scale: 1.05 }}
            whileTap={{ scale: 0.95 }}
          >
            <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M19 11H5m14 0a2 2 0 012 2v6a2 2 0 01-2 2H5a2 2 0 01-2-2v-6a2 2 0 012-2m14 0V9a2 2 0 00-2-2M5 11V9a2 2 0 012-2m0 0V5a2 2 0 012-2h6a2 2 0 012 2v2M7 7h10" />
            </svg>
          </motion.button>

          <Button
            variant="primary"
            onClick={generateTimeline}
            disabled={stats.mustHave === 0}
          >
            Generate Timeline
          </Button>
        </div>
      </motion.div>

      {/* Navigation Tabs */}
      <div className="flex space-x-1 mb-6">
        {[
          { id: 'features', label: 'Features', icon: '📝' },
          { id: 'timeline', label: 'Timeline', icon: '📅' },
          { id: 'resources', label: 'Resources', icon: '👥' },
          { id: 'risks', label: 'Risks', icon: '⚠️' }
        ].map(tab => (
          <button
            key={tab.id}
            onClick={() => setActiveView(tab.id as any)}
            className={`px-4 py-2 text-sm font-medium rounded-lg transition-colors ${
              activeView === tab.id
                ? 'bg-[#0070f3] text-white'
                : 'text-[#a3a3a3] hover:text-white hover:bg-[#262626]'
            }`}
          >
            <span className="mr-2">{tab.icon}</span>
            {tab.label}
          </button>
        ))}
      </div>

      {/* Feature Templates Modal */}
      <AnimatePresence>
        {showTemplates && (
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            className="fixed inset-0 bg-black/80 z-50 flex items-center justify-center p-4"
            onClick={() => setShowTemplates(false)}
          >
            <motion.div
              initial={{ scale: 0.9, opacity: 0 }}
              animate={{ scale: 1, opacity: 1 }}
              exit={{ scale: 0.9, opacity: 0 }}
              className="bg-[#111111] border border-[#262626] rounded-lg max-w-2xl w-full max-h-[80vh] overflow-hidden"
              onClick={(e) => e.stopPropagation()}
            >
              <div className="p-6 border-b border-[#262626]">
                <h2 className="text-xl font-semibold text-white">Feature Templates</h2>
                <p className="text-sm text-[#a3a3a3]">Quick-start your MVP with common features</p>
              </div>
              
              <div className="p-6 overflow-y-auto">
                {defaultFeatureTemplates.map(category => (
                  <div key={category.category} className="mb-6">
                    <h3 className="text-sm font-medium text-white mb-3">{category.category}</h3>
                    <div className="space-y-3">
                      {category.features.map((template, idx) => (
                        <div key={idx} className="bg-[#262626] border border-[#404040] rounded-lg p-4">
                          <div className="flex items-center justify-between mb-2">
                            <h4 className="font-medium text-white">{template.name}</h4>
                            <Button
                              variant="outline"
                              size="sm"
                              onClick={() => addTemplateFeature(template)}
                            >
                              Add
                            </Button>
                          </div>
                          <p className="text-sm text-[#a3a3a3] mb-2">{template.description}</p>
                          <p className="text-xs text-[#737373] italic">{template.userStory}</p>
                        </div>
                      ))}
                    </div>
                  </div>
                ))}
              </div>
            </motion.div>
          </motion.div>
        )}
      </AnimatePresence>

      {/* Content Views */}
      <AnimatePresence mode="wait">
        {activeView === 'features' && (
          <motion.div
            key="features"
            initial={{ opacity: 0, y: 20 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: -20 }}
            className="space-y-6"
          >
            {/* Add Feature Form */}
            <div className="bg-[#111111] border border-[#262626] rounded-lg p-6">
              <h3 className="text-lg font-semibold text-white mb-4">Add New Feature</h3>
              
              <div className="grid grid-cols-1 md:grid-cols-2 gap-4 mb-4">
                <div>
                  <label className="block text-sm text-[#a3a3a3] mb-2">Feature Name</label>
                  <input
                    type="text"
                    value={newFeature.name || ''}
                    onChange={(e) => setNewFeature(prev => ({ ...prev, name: e.target.value }))}
                    className="w-full px-3 py-2 bg-[#262626] border border-[#404040] text-white rounded-lg focus:border-[#0070f3] focus:outline-none"
                    placeholder="User authentication"
                  />
                </div>
                
                <div>
                  <label className="block text-sm text-[#a3a3a3] mb-2">Priority</label>
                  <select
                    value={newFeature.priority || 'should-have'}
                    onChange={(e) => setNewFeature(prev => ({ ...prev, priority: e.target.value as any }))}
                    className="w-full px-3 py-2 bg-[#262626] border border-[#404040] text-white rounded-lg focus:border-[#0070f3] focus:outline-none"
                  >
                    <option value="must-have">Must Have</option>
                    <option value="should-have">Should Have</option>
                    <option value="nice-to-have">Nice to Have</option>
                  </select>
                </div>
              </div>

              <div className="grid grid-cols-1 md:grid-cols-2 gap-4 mb-4">
                <div>
                  <label className="block text-sm text-[#a3a3a3] mb-2">Effort</label>
                  <select
                    value={newFeature.effort || 'medium'}
                    onChange={(e) => setNewFeature(prev => ({ ...prev, effort: e.target.value as any }))}
                    className="w-full px-3 py-2 bg-[#262626] border border-[#404040] text-white rounded-lg focus:border-[#0070f3] focus:outline-none"
                  >
                    <option value="low">Low</option>
                    <option value="medium">Medium</option>
                    <option value="high">High</option>
                  </select>
                </div>
                
                <div>
                  <label className="block text-sm text-[#a3a3a3] mb-2">Impact</label>
                  <select
                    value={newFeature.impact || 'medium'}
                    onChange={(e) => setNewFeature(prev => ({ ...prev, impact: e.target.value as any }))}
                    className="w-full px-3 py-2 bg-[#262626] border border-[#404040] text-white rounded-lg focus:border-[#0070f3] focus:outline-none"
                  >
                    <option value="low">Low</option>
                    <option value="medium">Medium</option>
                    <option value="high">High</option>
                  </select>
                </div>
              </div>

              <div className="mb-4">
                <label className="block text-sm text-[#a3a3a3] mb-2">Description</label>
                <textarea
                  value={newFeature.description || ''}
                  onChange={(e) => setNewFeature(prev => ({ ...prev, description: e.target.value }))}
                  className="w-full px-3 py-2 bg-[#262626] border border-[#404040] text-white rounded-lg focus:border-[#0070f3] focus:outline-none resize-none"
                  rows={3}
                  placeholder="What does this feature do?"
                />
              </div>

              <div className="mb-4">
                <label className="block text-sm text-[#a3a3a3] mb-2">User Story</label>
                <input
                  type="text"
                  value={newFeature.userStory || ''}
                  onChange={(e) => setNewFeature(prev => ({ ...prev, userStory: e.target.value }))}
                  className="w-full px-3 py-2 bg-[#262626] border border-[#404040] text-white rounded-lg focus:border-[#0070f3] focus:outline-none"
                  placeholder="As a [user], I want [goal] so that [benefit]"
                />
              </div>

              <Button variant="primary" onClick={addFeature}>
                Add Feature
              </Button>
            </div>

            {/* Priority Stats */}
            <div className="grid grid-cols-1 md:grid-cols-4 gap-4">
              <div className="bg-[#111111] border border-[#262626] rounded-lg p-4">
                <div className="text-2xl font-bold text-white">{stats.total}</div>
                <div className="text-sm text-[#a3a3a3]">Total Features</div>
              </div>
              <div className="bg-[#111111] border border-[#262626] rounded-lg p-4">
                <div className="text-2xl font-bold" style={{ color: priorityColors['must-have'] }}>{stats.mustHave}</div>
                <div className="text-sm text-[#a3a3a3]">Must Have</div>
              </div>
              <div className="bg-[#111111] border border-[#262626] rounded-lg p-4">
                <div className="text-2xl font-bold" style={{ color: priorityColors['should-have'] }}>{stats.shouldHave}</div>
                <div className="text-sm text-[#a3a3a3]">Should Have</div>
              </div>
              <div className="bg-[#111111] border border-[#262626] rounded-lg p-4">
                <div className="text-2xl font-bold" style={{ color: priorityColors['nice-to-have'] }}>{stats.niceToHave}</div>
                <div className="text-sm text-[#a3a3a3]">Nice to Have</div>
              </div>
            </div>

            {/* Feature List */}
            <div className="space-y-4">
              {['must-have', 'should-have', 'nice-to-have'].map(priority => {
                const features = mvpPlan.features.filter(f => f.priority === priority);
                if (features.length === 0) {return null;}

                return (
                  <div key={priority} className="bg-[#111111] border border-[#262626] rounded-lg p-6">
                    <h3 className="text-lg font-semibold text-white mb-4 capitalize flex items-center">
                      <div 
                        className="w-3 h-3 rounded-full mr-2"
                        style={{ backgroundColor: priorityColors[priority as keyof typeof priorityColors] }}
                      ></div>
                      {priority.replace('-', ' ')} ({features.length})
                    </h3>
                    
                    <div className="space-y-3">
                      {features.map(feature => (
                        <motion.div
                          key={feature.id}
                          layout
                          className="bg-[#262626] border border-[#404040] rounded-lg p-4"
                        >
                          <div className="flex items-start justify-between mb-2">
                            <h4 className="font-medium text-white">{feature.name}</h4>
                            <div className="flex items-center space-x-2">
                              <span 
                                className="px-2 py-1 text-xs rounded"
                                style={{ 
                                  backgroundColor: effortColors[feature.effort] + '20',
                                  color: effortColors[feature.effort]
                                }}
                              >
                                {feature.effort} effort
                              </span>
                              <span 
                                className="px-2 py-1 text-xs rounded"
                                style={{ 
                                  backgroundColor: effortColors[feature.impact] + '20',
                                  color: effortColors[feature.impact]
                                }}
                              >
                                {feature.impact} impact
                              </span>
                              <button
                                onClick={() => deleteFeature(feature.id)}
                                className="text-[#737373] hover:text-[#ef4444] transition-colors"
                              >
                                <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M19 7l-.867 12.142A2 2 0 0116.138 21H7.862a2 2 0 01-1.995-1.858L5 7m5 4v6m4-6v6m1-10V4a1 1 0 00-1-1h-4a1 1 0 00-1 1v3M4 7h16" />
                                </svg>
                              </button>
                            </div>
                          </div>
                          <p className="text-sm text-[#a3a3a3] mb-2">{feature.description}</p>
                          {feature.userStory && (
                            <p className="text-xs text-[#737373] italic">{feature.userStory}</p>
                          )}
                        </motion.div>
                      ))}
                    </div>
                  </div>
                );
              })}
            </div>
          </motion.div>
        )}

        {activeView === 'timeline' && (
          <motion.div
            key="timeline"
            initial={{ opacity: 0, y: 20 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: -20 }}
            className="space-y-6"
          >
            {mvpPlan.timeline.length === 0 ? (
              <div className="bg-[#111111] border border-[#262626] rounded-lg p-12 text-center">
                <div className="w-16 h-16 bg-[#0070f3]/10 rounded-lg flex items-center justify-center mx-auto mb-4">
                  <svg className="w-8 h-8 text-[#0070f3]" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M8 7V3m8 4V3m-9 8h10M5 21h14a2 2 0 002-2V7a2 2 0 00-2-2H5a2 2 0 00-2 2v12a2 2 0 002 2z" />
                  </svg>
                </div>
                <h3 className="text-lg font-medium text-white mb-2">No Timeline Generated</h3>
                <p className="text-[#a3a3a3] mb-4">Add some must-have features and generate a timeline to see your MVP roadmap.</p>
                <Button 
                  variant="primary" 
                  onClick={generateTimeline}
                  disabled={stats.mustHave === 0}
                >
                  Generate Timeline
                </Button>
              </div>
            ) : (
              <div className="space-y-4">
                {mvpPlan.timeline.map((phase, index) => (
                  <motion.div
                    key={phase.phase}
                    initial={{ opacity: 0, x: -20 }}
                    animate={{ opacity: 1, x: 0 }}
                    transition={{ delay: index * 0.1 }}
                    className="bg-[#111111] border border-[#262626] rounded-lg p-6"
                  >
                    <div className="flex items-center justify-between mb-4">
                      <h3 className="text-lg font-semibold text-white">{phase.phase}</h3>
                      <span className="text-sm text-[#a3a3a3]">{phase.duration} weeks</span>
                    </div>
                    
                    <div className="space-y-2">
                      {phase.features.map(featureId => {
                        const feature = mvpPlan.features.find(f => f.id === featureId);
                        if (!feature) {return null;}
                        
                        return (
                          <div key={featureId} className="flex items-center space-x-3 p-3 bg-[#262626] rounded-lg">
                            <div 
                              className="w-2 h-2 rounded-full"
                              style={{ backgroundColor: priorityColors[feature.priority] }}
                            ></div>
                            <span className="text-white">{feature.name}</span>
                            <span className="text-xs text-[#737373] ml-auto">{feature.effort} effort</span>
                          </div>
                        );
                      })}
                    </div>
                  </motion.div>
                ))}
              </div>
            )}
          </motion.div>
        )}
      </AnimatePresence>

      {/* Submit to Professor Button */}
      {_workspaceContext && (
        <SubmitToProfessorButton
          workspace={_workspaceContext}
          compact={true}
        />
      )}
    </div>
  );
};

export default MVPPlanner;