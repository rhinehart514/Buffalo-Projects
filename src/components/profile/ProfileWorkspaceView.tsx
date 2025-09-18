import { useState, useEffect } from 'react';
import { motion } from 'framer-motion';
import { Workspace } from '../../types';
import { Card } from '../ui/Card';
import { Button } from '../ui/Button';
import ProgressMetrics from './ProgressMetrics';
import CanvasPreview from './CanvasPreview';
import JourneyTimeline from './JourneyTimeline';
import ResourcesList from './ResourcesList';
import WorkflowService from '../../services/workflowService';
import AIContextService from '../../services/aiContextService';
import { logger } from '../../utils/prodLogger';

interface ProfileWorkspaceViewProps {
  workspace: Workspace;
  isClassWorkspace?: boolean;
  onToolSelect?: (toolId: string) => void;
}

const ProfileWorkspaceView = ({ workspace, isClassWorkspace, onToolSelect }: ProfileWorkspaceViewProps) => {
  const [activeTab, setActiveTab] = useState<'overview' | 'canvas' | 'journey' | 'resources'>('overview');
  const [workflowStatus, setWorkflowStatus] = useState<any>(null);
  const [aiAnalysis, setAiAnalysis] = useState<any>(null);
  const [aiLoading, setAiLoading] = useState(false);

  useEffect(() => {
    const status = WorkflowService.getCurrentWorkflowStatus(workspace);
    setWorkflowStatus(status);
  }, [workspace.code]); // Stable dependency

  useEffect(() => {
    const loadAIAnalysis = async () => {
      const contextCount = (workspace.documents?.length || 0) + (workspace.contextNotes?.length || 0);

      if (contextCount > 0) {
        setAiLoading(true);
        try {
          const analysis = await AIContextService.analyzeWorkspaceContext(workspace);
          setAiAnalysis(analysis);
          logger.info('AI analysis loaded for profile view', {
            workspaceCode: workspace.code,
            confidence: analysis.confidence
          });
        } catch (error) {
          logger.error('Failed to load AI analysis for profile', error);
        } finally {
          setAiLoading(false);
        }
      }
    };

    loadAIAnalysis();
  }, [
    workspace.code, // Stable identifier
    workspace.documents?.length || 0, // Length instead of array reference
    workspace.contextNotes?.length || 0, // Length instead of array reference
  ]);

  const tabs = [
    { id: 'overview', label: 'Overview', icon: '📊' },
    { id: 'canvas', label: 'Business Model', icon: '🎨' },
    { id: 'journey', label: 'Journey', icon: '🗓️' },
    { id: 'resources', label: 'Resources', icon: '📚' }
  ];

  return (
    <div className="space-y-6">
      {/* Project Header */}
      <Card className={`p-6 ${isClassWorkspace ? 'bg-indigo-950/30 border-indigo-800/30' : ''}`}>
        <div className="flex justify-between items-start mb-4">
          <div>
            <h3 className="text-xl font-semibold text-white mb-2">{workspace.projectName}</h3>
            <p className="text-gray-400 max-w-2xl">
              {workspace.description || 'No description provided'}
            </p>
          </div>
          <div className="flex items-center gap-3 text-sm text-gray-500">
            <span className={`px-3 py-1 rounded-full ${
              isClassWorkspace
                ? 'bg-indigo-500/20 text-indigo-300 border border-indigo-500/30'
                : 'bg-zinc-800 text-zinc-400'
            }`}>
              {workspace.code}
            </span>
            {isClassWorkspace && (
              <span className="px-2 py-1 bg-purple-500/20 text-purple-300 rounded text-xs">
                Class Project
              </span>
            )}
            {workspace.isPublic && (
              <span className="px-2 py-1 bg-green-500/20 text-green-300 rounded text-xs">
                Public
              </span>
            )}
          </div>
        </div>

        <div className="flex flex-wrap gap-6 text-sm text-gray-500">
          <span>Created: {new Date(workspace.createdAt).toLocaleDateString()}</span>
          <span>Modified: {new Date(workspace.lastModified).toLocaleDateString()}</span>
          <span>
            {Math.floor((new Date().getTime() - new Date(workspace.createdAt).getTime()) / (1000 * 60 * 60 * 24))} days active
          </span>
          {/* AI Context Stats */}
          {((workspace.documents?.length || 0) + (workspace.contextNotes?.length || 0)) > 0 && (
            <>
              <span className="text-blue-400">
                🧠 {(workspace.documents?.length || 0) + (workspace.contextNotes?.length || 0)} context items
              </span>
              {aiAnalysis && (
                <span className="text-green-400">
                  ✨ {Math.round(aiAnalysis.confidence * 100)}% AI confidence
                </span>
              )}
            </>
          )}
        </div>
      </Card>

      {/* Tab Navigation */}
      <div className="border-b border-zinc-800">
        <nav className="flex gap-8">
          {tabs.map(tab => (
            <button
              key={tab.id}
              onClick={() => setActiveTab(tab.id as any)}
              className={`py-3 px-1 border-b-2 transition-colors flex items-center gap-2 ${
                activeTab === tab.id
                  ? isClassWorkspace
                    ? 'border-indigo-500 text-indigo-300'
                    : 'border-blue-500 text-white'
                  : 'border-transparent text-gray-400 hover:text-white'
              }`}
            >
              <span>{tab.icon}</span>
              {tab.label}
            </button>
          ))}
        </nav>
      </div>

      {/* Tab Content */}
      <motion.div
        key={activeTab}
        initial={{ opacity: 0, y: 20 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ duration: 0.3 }}
      >
        {activeTab === 'overview' && (
          <div className="space-y-8">
            {/* AI Intelligence Section */}
            {(aiAnalysis || aiLoading) && (
              <section>
                <h3 className="text-lg font-semibold text-white mb-4 flex items-center gap-2">
                  🧠 AI Business Intelligence
                  {aiLoading && (
                    <div className="animate-spin rounded-full h-4 w-4 border-b-2 border-blue-500"></div>
                  )}
                </h3>

                {aiLoading ? (
                  <Card className={`p-6 ${isClassWorkspace ? 'bg-indigo-950/20 border-indigo-800/30' : ''}`}>
                    <div className="text-center text-gray-400">
                      <div className="animate-pulse">Analyzing business context with AI...</div>
                    </div>
                  </Card>
                ) : aiAnalysis && (
                  <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
                    {/* AI Confidence Score */}
                    <Card className={`p-6 text-center ${isClassWorkspace ? 'bg-indigo-950/20 border-indigo-800/30' : 'bg-gradient-to-br from-blue-500/10 to-purple-500/10 border-blue-500/20'}`}>
                      <div className="text-3xl font-bold text-blue-400 mb-2">
                        {Math.round(aiAnalysis.confidence * 100)}%
                      </div>
                      <div className="text-sm text-gray-400 mb-3">AI Confidence</div>
                      <div className="w-full bg-gray-700 rounded-full h-2">
                        <motion.div
                          className="bg-gradient-to-r from-blue-500 to-purple-500 h-2 rounded-full"
                          initial={{ width: 0 }}
                          animate={{ width: `${aiAnalysis.confidence * 100}%` }}
                          transition={{ duration: 1, delay: 0.2 }}
                        />
                      </div>
                    </Card>

                    {/* Top AI Insight */}
                    <Card className={`p-6 col-span-1 lg:col-span-2 ${isClassWorkspace ? 'bg-indigo-950/20 border-indigo-800/30' : 'bg-gradient-to-br from-green-500/10 to-blue-500/10 border-green-500/20'}`}>
                      <div className="flex items-start gap-3">
                        <div className="text-2xl">✨</div>
                        <div className="flex-1">
                          <h4 className="font-medium text-white mb-2">Key AI Insight</h4>
                          <p className="text-sm text-gray-300">
                            {aiAnalysis.insights?.[0] || 'AI is analyzing your business context to provide strategic insights.'}
                          </p>
                        </div>
                      </div>
                    </Card>

                    {/* Business Understanding Breakdown */}
                    <Card className={`p-6 col-span-1 lg:col-span-3 ${isClassWorkspace ? 'bg-indigo-950/20 border-indigo-800/30' : ''}`}>
                      <h4 className="font-medium text-white mb-4">AI Understanding Breakdown</h4>
                      <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
                        <div>
                          <div className="flex items-center gap-2 mb-2">
                            <span className="text-lg">🏢</span>
                            <span className="font-medium text-gray-300">Business Model</span>
                            <span className="text-sm text-blue-400">{Math.round(aiAnalysis.businessModel.confidence * 100)}%</span>
                          </div>
                          <div className="space-y-1 text-sm text-gray-400">
                            {aiAnalysis.businessModel.understanding.slice(0, 2).map((item: string, idx: number) => (
                              <div key={idx} className="flex items-start gap-2">
                                <div className="w-1 h-1 bg-blue-400 rounded-full mt-2 flex-shrink-0" />
                                {item}
                              </div>
                            ))}
                          </div>
                        </div>

                        <div>
                          <div className="flex items-center gap-2 mb-2">
                            <span className="text-lg">📈</span>
                            <span className="font-medium text-gray-300">Market Intelligence</span>
                            <span className="text-sm text-green-400">{Math.round(aiAnalysis.market.confidence * 100)}%</span>
                          </div>
                          <div className="space-y-1 text-sm text-gray-400">
                            {aiAnalysis.market.understanding.slice(0, 2).map((item: string, idx: number) => (
                              <div key={idx} className="flex items-start gap-2">
                                <div className="w-1 h-1 bg-green-400 rounded-full mt-2 flex-shrink-0" />
                                {item}
                              </div>
                            ))}
                          </div>
                        </div>

                        <div>
                          <div className="flex items-center gap-2 mb-2">
                            <span className="text-lg">👥</span>
                            <span className="font-medium text-gray-300">Customer Insights</span>
                            <span className="text-sm text-purple-400">{Math.round(aiAnalysis.customers.confidence * 100)}%</span>
                          </div>
                          <div className="space-y-1 text-sm text-gray-400">
                            {aiAnalysis.customers.understanding.slice(0, 2).map((item: string, idx: number) => (
                              <div key={idx} className="flex items-start gap-2">
                                <div className="w-1 h-1 bg-purple-400 rounded-full mt-2 flex-shrink-0" />
                                {item}
                              </div>
                            ))}
                          </div>
                        </div>
                      </div>
                    </Card>
                  </div>
                )}
              </section>
            )}

            {/* Next Actions - Enhanced with AI */}
            {((workflowStatus && workflowStatus.suggestions?.length > 0) || (aiAnalysis && aiAnalysis.recommendations?.length > 0)) && (
              <section>
                <h3 className="text-lg font-semibold text-white mb-4 flex items-center gap-2">
                  Recommended Next Steps
                  {aiAnalysis && <span className="text-xs px-2 py-1 bg-blue-500/20 text-blue-300 rounded">AI Enhanced</span>}
                </h3>
                <div className="grid gap-4">
                  {/* AI Recommendations first (higher priority) */}
                  {aiAnalysis && aiAnalysis.recommendations?.slice(0, 2).map((recommendation: string, index: number) => (
                    <Card key={`ai-${index}`} className={`p-4 ${isClassWorkspace ? 'bg-indigo-950/20 border-indigo-800/30' : 'bg-gradient-to-r from-purple-500/10 to-blue-500/10 border-purple-500/20'}`}>
                      <div className="flex items-start gap-4">
                        <div className="text-2xl">🤖</div>
                        <div className="flex-1">
                          <h4 className="font-medium text-white mb-1 flex items-center gap-2">
                            AI Strategic Recommendation
                            <span className="text-xs px-2 py-1 bg-purple-500/20 text-purple-300 rounded">High Impact</span>
                          </h4>
                          <p className="text-sm text-gray-300 mb-3">{recommendation}</p>
                          {recommendation.toLowerCase().includes('context') && onToolSelect && (
                            <Button
                              size="sm"
                              onClick={() => onToolSelect('context')}
                              className="text-xs"
                            >
                              Add Context
                            </Button>
                          )}
                        </div>
                      </div>
                    </Card>
                  ))}

                  {/* Workflow suggestions */}
                  {workflowStatus && workflowStatus.suggestions?.slice(0, 2).map((suggestion: any, index: number) => (
                    <Card key={`workflow-${index}`} className={`p-4 ${isClassWorkspace ? 'bg-indigo-950/20 border-indigo-800/30' : ''}`}>
                      <div className="flex items-start gap-4">
                        <div className="text-2xl">{suggestion.icon || '💡'}</div>
                        <div className="flex-1">
                          <h4 className="font-medium text-white mb-1">{suggestion.title}</h4>
                          <p className="text-sm text-gray-400 mb-3">{suggestion.description}</p>
                          {suggestion.actionType === 'tool' && onToolSelect && (
                            <Button
                              size="sm"
                              onClick={() => onToolSelect(suggestion.toolId)}
                              className="text-xs"
                            >
                              {suggestion.actionText || 'Start'}
                            </Button>
                          )}
                        </div>
                      </div>
                    </Card>
                  ))}
                </div>
              </section>
            )}

            {/* Progress Overview */}
            <section>
              <h3 className="text-lg font-semibold text-white mb-4">Progress Metrics</h3>
              <ProgressMetrics workspace={workspace} />
            </section>

            {/* Canvas Snapshot */}
            <section>
              <h3 className="text-lg font-semibold text-white mb-4">Business Model Snapshot</h3>
              <CanvasPreview
                workspace={workspace}
                compact={true}
                onExpand={() => setActiveTab('canvas')}
              />
            </section>

            {/* Recent Activity */}
            {workspace.journal.length > 0 && (
              <section>
                <h3 className="text-lg font-semibold text-white mb-4">Recent Activity</h3>
                <Card className={`p-6 ${isClassWorkspace ? 'bg-indigo-950/20' : ''}`}>
                  <div className="space-y-3">
                    {workspace.journal.slice(-5).reverse().map(entry => (
                      <div key={entry.id} className="flex gap-4 text-sm">
                        <span className="text-gray-500 whitespace-nowrap">
                          {new Date(entry.timestamp).toLocaleDateString()}
                        </span>
                        <span className="text-gray-300 line-clamp-2">
                          {entry.content}
                        </span>
                      </div>
                    ))}
                  </div>
                </Card>
              </section>
            )}

            {/* Class-specific insights */}
            {isClassWorkspace && (
              <section>
                <h3 className="text-lg font-semibold text-white mb-4">Class Progress</h3>
                <Card className="p-6 bg-indigo-950/20 border-indigo-800/30">
                  <div className="grid grid-cols-2 md:grid-cols-4 gap-4 text-center">
                    <div>
                      <div className="text-2xl font-bold text-indigo-400">
                        {workspace.versions?.length || 0}
                      </div>
                      <div className="text-xs text-indigo-300">Versions Saved</div>
                    </div>
                    <div>
                      <div className="text-2xl font-bold text-purple-400">
                        {workspace.pivots?.length || 0}
                      </div>
                      <div className="text-xs text-purple-300">Strategic Changes</div>
                    </div>
                    <div>
                      <div className="text-2xl font-bold text-cyan-400">
                        {workspace.journal?.length || 0}
                      </div>
                      <div className="text-xs text-cyan-300">Learning Entries</div>
                    </div>
                    <div>
                      <div className="text-2xl font-bold text-emerald-400">
                        {Math.round((Object.values(workspace.bmcData || {}).filter(v => v && v.trim()).length / 9) * 100)}%
                      </div>
                      <div className="text-xs text-emerald-300">Canvas Complete</div>
                    </div>
                  </div>
                </Card>
              </section>
            )}
          </div>
        )}

        {activeTab === 'canvas' && (
          <div className="space-y-6">
            <CanvasPreview workspace={workspace} compact={false} />
          </div>
        )}

        {activeTab === 'journey' && (
          <div className="space-y-6">
            <JourneyTimeline workspace={workspace} />
          </div>
        )}

        {activeTab === 'resources' && (
          <div className="space-y-6">
            <ResourcesList workspace={workspace} />
          </div>
        )}
      </motion.div>
    </div>
  );
};

export default ProfileWorkspaceView;