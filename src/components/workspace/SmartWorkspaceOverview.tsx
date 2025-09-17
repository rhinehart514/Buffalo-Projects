import { useState, useEffect } from 'react';
import { motion } from 'framer-motion';
import { Workspace } from '../../types';
import { Button } from '../ui/Button';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '../ui/Card';
import WorkflowService, { WorkflowSuggestion, ToolCompletionStatus } from '../../services/workflowService';

interface SmartWorkspaceOverviewProps {
  workspace: Workspace;
  onToolSelect: (toolId: string) => void;
  currentTool?: string;
}

const SmartWorkspaceOverview = ({ workspace, onToolSelect, currentTool }: SmartWorkspaceOverviewProps) => {
  const [workflowStatus, setWorkflowStatus] = useState<any>(null);
  const [showAllSuggestions, setShowAllSuggestions] = useState(false);

  useEffect(() => {
    const status = WorkflowService.getCurrentWorkflowStatus(workspace);
    setWorkflowStatus(status);
  }, [workspace]);

  if (!workflowStatus) {
    return (
      <div className="flex items-center justify-center py-12">
        <div className="w-8 h-8 border-2 border-[#0070f3] border-t-transparent rounded-full animate-spin"></div>
      </div>
    );
  }

  const { currentPhase, nextPhase, phaseCompletion, overallProgress, toolCompletions, suggestions } = workflowStatus;

  const getToolIcon = (toolId: string): string => {
    const icons = {
      'context-setup': '⚙️',
      'business-canvas': '🎨',
      'lean-canvas': '⚡',
      'customer-interviews': '🎤',
      'mvp-planner': '📋',
      'journal': '📖',
      'documents': '📄',
      'context-notes': '💡'
    };
    return icons[toolId as keyof typeof icons] || '🔧';
  };

  const getToolDisplayName = (toolId: string): string => {
    const names = {
      'context-setup': 'Context Setup',
      'business-canvas': 'Business Canvas',
      'lean-canvas': 'Lean Canvas',
      'customer-interviews': 'Customer Interviews',
      'mvp-planner': 'MVP Planner',
      'journal': 'Project Journal',
      'documents': 'Documents',
      'context-notes': 'Context Notes'
    };
    return names[toolId as keyof typeof names] || toolId;
  };

  const getPriorityColor = (priority: string) => {
    switch (priority) {
      case 'high': return 'text-[#ee0a24] bg-[#ee0a24]/10 border-[#ee0a24]/20';
      case 'medium': return 'text-[#f59e0b] bg-[#f59e0b]/10 border-[#f59e0b]/20';
      case 'low': return 'text-[#10b981] bg-[#10b981]/10 border-[#10b981]/20';
      default: return 'text-[#737373] bg-[#262626] border-[#404040]';
    }
  };

  const getCompletionColor = (percentage: number) => {
    if (percentage >= 80) return 'text-[#10b981]';
    if (percentage >= 50) return 'text-[#f59e0b]';
    return 'text-[#ee0a24]';
  };

  const topSuggestions = suggestions.slice(0, 3);
  const additionalSuggestions = suggestions.slice(3);

  return (
    <div className="space-y-6">
      {/* Simple Progress Header */}
      <div className="text-center mb-8">
        <div className="flex items-center justify-center space-x-3 mb-4">
          <div className="text-4xl">{currentPhase.icon}</div>
          <div>
            <h2 className="text-2xl font-bold text-white">{currentPhase.name}</h2>
            <p className="text-[#737373]">{currentPhase.description}</p>
          </div>
        </div>
        
        <div className="max-w-md mx-auto">
          <div className="flex items-center justify-between text-sm mb-2">
            <span className="text-[#a3a3a3]">Overall Progress</span>
            <span className="text-white font-medium">{overallProgress}%</span>
          </div>
          <div className="w-full bg-[#262626] rounded-full h-3">
            <motion.div 
              className="bg-gradient-to-r from-[#0070f3] to-[#00d4ff] h-3 rounded-full"
              initial={{ width: 0 }}
              animate={{ width: `${overallProgress}%` }}
              transition={{ duration: 1, ease: 'easeOut' }}
            />
          </div>
        </div>
      </div>

      {/* Top Priority Action */}
      {topSuggestions.length > 0 && (
        <Card variant="default">
          <CardContent className="p-6">
            <div className="text-center">
              <h3 className="text-lg font-semibold text-white mb-2">🎯 Next Step</h3>
              <p className="text-[#a3a3a3] mb-4">{topSuggestions[0].description}</p>
              <Button
                variant="primary"
                onClick={() => topSuggestions[0].toolId && onToolSelect(topSuggestions[0].toolId)}
                className="px-8"
              >
                {topSuggestions[0].actionText}
              </Button>
            </div>
          </CardContent>
        </Card>
      )}

      {/* Quick Tool Access - Only current phase tools */}
      <Card variant="default">
        <CardHeader>
          <CardTitle>Your Tools</CardTitle>
          <CardDescription>Focus on these tools for your current phase</CardDescription>
        </CardHeader>
        <CardContent>
          <div className="grid grid-cols-2 md:grid-cols-3 gap-4">
            {currentPhase.tools.slice(0, 6).map((toolId: string) => {
              const completion = toolCompletions[toolId] as ToolCompletionStatus;
              if (!completion) return null;

              return (
                <motion.div
                  key={toolId}
                  initial={{ opacity: 0, y: 10 }}
                  animate={{ opacity: 1, y: 0 }}
                  className={`p-4 rounded-lg border cursor-pointer transition-all hover:scale-105 ${
                    currentTool === toolId 
                      ? 'border-[#0070f3] bg-[#0070f3]/5' 
                      : 'border-[#262626] bg-[#111111] hover:border-[#404040]'
                  }`}
                  onClick={() => onToolSelect(toolId)}
                >
                  <div className="text-center">
                    <div className="text-2xl mb-2">{getToolIcon(toolId)}</div>
                    <div className="font-medium text-white text-sm mb-1">
                      {getToolDisplayName(toolId)}
                    </div>
                    <div className={`text-xs ${getCompletionColor(completion.completionPercentage)}`}>
                      {completion.completionPercentage}% complete
                    </div>
                  </div>
                </motion.div>
              );
            })}
          </div>
        </CardContent>
      </Card>

      {/* Additional suggestions if there are more */}
      {(topSuggestions.length > 1 || additionalSuggestions.length > 0) && (
        <Card variant="default">
          <CardHeader>
            <CardTitle>More Suggestions</CardTitle>
          </CardHeader>
          <CardContent>
            <div className="space-y-2">
              {topSuggestions.slice(1).concat(additionalSuggestions.slice(0, 3)).map((suggestion: WorkflowSuggestion, index: number) => (
                <div
                  key={index}
                  className="flex items-center justify-between p-3 rounded-lg border border-[#262626] hover:border-[#404040] transition-colors cursor-pointer"
                  onClick={() => suggestion.toolId && onToolSelect(suggestion.toolId)}
                >
                  <div>
                    <div className="font-medium text-white text-sm">{suggestion.title}</div>
                    <div className="text-xs text-[#737373]">{suggestion.description}</div>
                  </div>
                  <Button variant="ghost" size="sm">
                    {suggestion.actionText}
                  </Button>
                </div>
              ))}
            </div>
          </CardContent>
        </Card>
      )}
    </div>
  );
};

export default SmartWorkspaceOverview;