import React, { useState, useEffect } from 'react';
import { motion } from 'framer-motion';
import { Workspace } from '../../types';
import EnhancedProjectService from '../../services/enhancedProjectService';
import PivotTimeline from './PivotTimeline';
import DocumentContextService from '../../services/documentContextService';
import { logger } from '../../utils/logger';

interface EnhancedWorkspaceOverviewProps {
  workspace: Workspace;
  onToolSelect: (toolId: string) => void;
}

const EnhancedWorkspaceOverview: React.FC<EnhancedWorkspaceOverviewProps> = ({
  workspace,
  onToolSelect
}) => {
  const [pivotInsights, setPivotInsights] = useState<any>(null);
  const [documentContext, setDocumentContext] = useState<any>(null);
  const [loading, setLoading] = useState(true);
  const [pivotReport, setPivotReport] = useState<string>('');

  useEffect(() => {
    loadEnhancedContext();
  }, [workspace]);

  const loadEnhancedContext = async () => {
    setLoading(true);
    try {
      // Load document context
      const docContext = await DocumentContextService.extractWorkspaceContext(workspace);
      setDocumentContext(docContext);

      // Load pivot insights
      const insights = await EnhancedProjectService.getPivotInsights(workspace);
      setPivotInsights(insights);

      // Generate pivot report
      const report = await EnhancedProjectService.generatePivotReport(workspace);
      setPivotReport(report);
    } catch (error) {
      logger.error('Error loading enhanced context:', error);
    } finally {
      setLoading(false);
    }
  };

  const getCompletionPercentage = (): number => {
    let score = 0;
    const bmcFields = Object.values(workspace.bmcData);
    const completedBMC = bmcFields.filter(v => v && v.trim().length > 20).length;
    score += (completedBMC / bmcFields.length) * 30;

    if (workspace.documents.length > 0) {score += 15;}
    if (workspace.documents.length > 3) {score += 10;}
    if (workspace.journal.length > 5) {score += 10;}
    if (workspace.interviews && workspace.interviews.length > 3) {score += 15;}
    if (workspace.mvpPlan && workspace.mvpPlan.features?.length > 0) {score += 10;}
    if (workspace.pivots.length > 0) {score += 10;}

    return Math.min(Math.round(score), 100);
  };

  const getStageLabel = (): string => {
    const completion = getCompletionPercentage();
    if (completion < 20) {return 'Ideation';}
    if (completion < 40) {return 'Validation';}
    if (completion < 60) {return 'Development';}
    if (completion < 80) {return 'Launch Prep';}
    return 'Ready to Launch';
  };

  const getStageColor = (): string => {
    const completion = getCompletionPercentage();
    if (completion < 20) {return 'text-gray-400';}
    if (completion < 40) {return 'text-yellow-400';}
    if (completion < 60) {return 'text-blue-400';}
    if (completion < 80) {return 'text-purple-400';}
    return 'text-green-400';
  };

  if (loading) {
    return (
      <div className="flex items-center justify-center h-64">
        <div className="text-center">
          <div className="animate-spin rounded-full h-12 w-12 border-b-2 border-blue-500 mx-auto mb-4" />
          <p className="text-gray-500">Loading enhanced workspace...</p>
        </div>
      </div>
    );
  }

  return (
    <div className="space-y-8">
      {/* Project Header with Enhanced Context */}
      <div className="bg-zinc-900/50 rounded-xl p-6 border border-zinc-800">
        <div className="flex items-start justify-between mb-6">
          <div>
            <h1 className="text-3xl font-bold text-white mb-2">{workspace.projectName}</h1>
            <p className="text-gray-400 max-w-2xl">{workspace.description}</p>

            {/* Project Stage */}
            <div className="flex items-center gap-4 mt-4">
              <div className="flex items-center gap-2">
                <span className="text-sm text-gray-500">Stage:</span>
                <span className={`font-medium ${getStageColor()}`}>{getStageLabel()}</span>
              </div>
              <div className="flex items-center gap-2">
                <span className="text-sm text-gray-500">Progress:</span>
                <div className="w-32 h-2 bg-zinc-800 rounded-full overflow-hidden">
                  <motion.div
                    className="h-full bg-gradient-to-r from-blue-500 to-purple-500"
                    initial={{ width: 0 }}
                    animate={{ width: `${getCompletionPercentage()}%` }}
                    transition={{ duration: 1 }}
                  />
                </div>
                <span className="text-sm text-gray-400">{getCompletionPercentage()}%</span>
              </div>
            </div>
          </div>

          <div className="text-right">
            <div className="text-sm text-gray-500">Project Code</div>
            <div className="font-mono text-lg text-white">{workspace.code}</div>
            <div className="text-xs text-gray-600 mt-1">
              Created {new Date(workspace.createdAt).toLocaleDateString()}
            </div>
          </div>
        </div>

        {/* Document Context Summary */}
        {documentContext && documentContext.documents.length > 0 && (
          <div className="mt-6 p-4 bg-black/30 rounded-lg">
            <div className="flex items-center gap-2 mb-2">
              <span className="text-blue-400">📚</span>
              <span className="text-sm font-medium text-blue-400">Document Intelligence Active</span>
            </div>
            <p className="text-xs text-gray-400 mb-2">
              {documentContext.aggregatedInsights.substring(0, 200)}...
            </p>
            <div className="flex flex-wrap gap-2">
              {documentContext.topKeywords.slice(0, 8).map((keyword: string, i: number) => (
                <span
                  key={i}
                  className="px-2 py-1 bg-blue-500/10 text-blue-400 rounded text-xs"
                >
                  {keyword}
                </span>
              ))}
            </div>
            {documentContext.suggestedFocus.length > 0 && (
              <div className="mt-3 pt-3 border-t border-zinc-800">
                <div className="text-xs text-gray-500 mb-1">Suggested Focus Areas:</div>
                {documentContext.suggestedFocus.slice(0, 2).map((focus: string, i: number) => (
                  <div key={i} className="text-xs text-gray-300 flex items-start gap-1">
                    <span className="text-green-400 mt-0.5">•</span>
                    <span>{focus}</span>
                  </div>
                ))}
              </div>
            )}
          </div>
        )}
      </div>

      {/* Pivot Timeline */}
      {workspace.pivots.length > 0 && (
        <div className="bg-zinc-900/50 rounded-xl p-6 border border-zinc-800">
          <PivotTimeline
            workspace={workspace}
            onPivotClick={() => {}}
          />
        </div>
      )}

      {/* Quick Actions Grid */}
      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
        {/* Business Model Canvas Card */}
        <motion.div
          whileHover={{ scale: 1.02 }}
          whileTap={{ scale: 0.98 }}
          onClick={() => onToolSelect('canvas')}
          className="bg-zinc-900/50 rounded-xl p-6 border border-zinc-800 cursor-pointer hover:border-blue-500/50 transition-all"
        >
          <div className="flex items-center justify-between mb-4">
            <div className="text-2xl">📊</div>
            <div className="text-xs text-gray-500">
              {Object.values(workspace.bmcData).filter(v => v && v.trim().length > 10).length}/9 complete
            </div>
          </div>
          <h3 className="text-lg font-semibold text-white mb-2">Business Model Canvas</h3>
          <p className="text-sm text-gray-400 mb-4">
            Core business model framework with AI suggestions
          </p>

          {/* Document-enhanced insights for BMC */}
          {documentContext && documentContext.documents.length > 0 && (
            <div className="mt-4 p-3 bg-blue-500/10 rounded-lg border border-blue-500/20">
              <div className="text-xs text-blue-400 mb-1">🤖 AI Enhanced</div>
              <p className="text-xs text-gray-300">
                {documentContext.documents.length} documents providing context
              </p>
            </div>
          )}
        </motion.div>

        {/* Documents Card */}
        <motion.div
          whileHover={{ scale: 1.02 }}
          whileTap={{ scale: 0.98 }}
          onClick={() => onToolSelect('documents')}
          className="bg-zinc-900/50 rounded-xl p-6 border border-zinc-800 cursor-pointer hover:border-green-500/50 transition-all"
        >
          <div className="flex items-center justify-between mb-4">
            <div className="text-2xl">📄</div>
            <div className="text-xs text-gray-500">
              {workspace.documents.length} document{workspace.documents.length !== 1 ? 's' : ''}
            </div>
          </div>
          <h3 className="text-lg font-semibold text-white mb-2">Project Documents</h3>
          <p className="text-sm text-gray-400 mb-4">
            Research, plans, and context for AI assistance
          </p>

          {workspace.documents.length === 0 && (
            <div className="mt-4 p-3 bg-yellow-500/10 rounded-lg border border-yellow-500/20">
              <p className="text-xs text-yellow-400">
                Upload documents to enhance AI suggestions
              </p>
            </div>
          )}
        </motion.div>

        {/* Journal Card */}
        <motion.div
          whileHover={{ scale: 1.02 }}
          whileTap={{ scale: 0.98 }}
          onClick={() => onToolSelect('journal')}
          className="bg-zinc-900/50 rounded-xl p-6 border border-zinc-800 cursor-pointer hover:border-purple-500/50 transition-all"
        >
          <div className="flex items-center justify-between mb-4">
            <div className="text-2xl">📝</div>
            <div className="text-xs text-gray-500">
              {workspace.journal.length} entr{workspace.journal.length === 1 ? 'y' : 'ies'}
            </div>
          </div>
          <h3 className="text-lg font-semibold text-white mb-2">Project Journal</h3>
          <p className="text-sm text-gray-400 mb-4">
            Document your entrepreneurial journey
          </p>

          {workspace.pivots.length > 0 && (
            <div className="mt-4 p-3 bg-purple-500/10 rounded-lg border border-purple-500/20">
              <p className="text-xs text-purple-400">
                {workspace.pivots.length} pivot{workspace.pivots.length !== 1 ? 's' : ''} documented
              </p>
            </div>
          )}
        </motion.div>
      </div>

      {/* Pivot Insights Section */}
      {pivotInsights && (
        <div className="bg-zinc-900/50 rounded-xl p-6 border border-zinc-800">
          <h2 className="text-xl font-semibold text-white mb-4">Strategic Insights</h2>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
            {/* Upcoming Milestones */}
            <div>
              <h3 className="text-sm font-medium text-gray-400 mb-3">Upcoming Milestones</h3>
              <div className="space-y-2">
                {pivotInsights.upcomingMilestones.map((milestone: string, i: number) => (
                  <div key={i} className="flex items-center gap-3 p-3 bg-black/30 rounded-lg">
                    <div className="w-6 h-6 bg-blue-500/20 rounded-full flex items-center justify-center">
                      <span className="text-xs text-blue-400">{i + 1}</span>
                    </div>
                    <span className="text-sm text-gray-300">{milestone}</span>
                  </div>
                ))}
              </div>
            </div>

            {/* Suggested Validations */}
            <div>
              <h3 className="text-sm font-medium text-gray-400 mb-3">Validation Tasks</h3>
              <div className="space-y-2">
                {pivotInsights.suggestedValidations.map((task: string, i: number) => (
                  <div key={i} className="flex items-center gap-3 p-3 bg-black/30 rounded-lg">
                    <div className="w-6 h-6 bg-green-500/20 rounded-full flex items-center justify-center">
                      <span className="text-xs text-green-400">✓</span>
                    </div>
                    <span className="text-sm text-gray-300">{task}</span>
                  </div>
                ))}
              </div>
            </div>
          </div>

          {/* Generate Report Button */}
          <div className="mt-6 pt-6 border-t border-zinc-800">
            <button
              onClick={() => {
                const blob = new Blob([pivotReport], { type: 'text/markdown' });
                const url = URL.createObjectURL(blob);
                const a = document.createElement('a');
                a.href = url;
                a.download = `${workspace.projectName}_pivot_report.md`;
                a.click();
                URL.revokeObjectURL(url);
              }}
              className="px-4 py-2 bg-blue-500 text-white rounded-lg hover:bg-blue-600 transition-colors text-sm font-medium"
            >
              Download Pivot Analysis Report
            </button>
          </div>
        </div>
      )}

      {/* AI Context Status */}
      <div className="bg-gradient-to-r from-blue-900/20 to-purple-900/20 rounded-xl p-6 border border-blue-500/20">
        <div className="flex items-center justify-between">
          <div>
            <h3 className="text-lg font-semibold text-white mb-2">AI Intelligence Status</h3>
            <p className="text-sm text-gray-400">
              Your workspace is enriched with contextual AI that learns from your documents, pivots, and progress.
            </p>
          </div>
          <div className="text-right">
            <div className="text-3xl mb-2">🧠</div>
            <div className="text-xs text-green-400">Active</div>
          </div>
        </div>

        <div className="mt-4 grid grid-cols-4 gap-4">
          <div className="text-center">
            <div className="text-2xl text-gray-600">{workspace.documents.length > 0 ? '✅' : '⭕'}</div>
            <div className="text-xs text-gray-500 mt-1">Documents</div>
          </div>
          <div className="text-center">
            <div className="text-2xl text-gray-600">{workspace.pivots.length > 0 ? '✅' : '⭕'}</div>
            <div className="text-xs text-gray-500 mt-1">Pivots</div>
          </div>
          <div className="text-center">
            <div className="text-2xl text-gray-600">{workspace.contextNotes.length > 0 ? '✅' : '⭕'}</div>
            <div className="text-xs text-gray-500 mt-1">Context</div>
          </div>
          <div className="text-center">
            <div className="text-2xl text-gray-600">{workspace.journal.length > 5 ? '✅' : '⭕'}</div>
            <div className="text-xs text-gray-500 mt-1">Journal</div>
          </div>
        </div>
      </div>
    </div>
  );
};

export default EnhancedWorkspaceOverview;