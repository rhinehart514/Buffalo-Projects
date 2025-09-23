import { useState, useEffect } from 'react';
import { motion } from 'framer-motion';
import { Workspace } from '../../types';
import { Button } from '../ui/Button';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '../ui/Card';
import WorkflowService, { WorkflowSuggestion, ToolCompletionStatus, WorkflowPhase, ENTREPRENEURSHIP_WORKFLOW } from '../../services/workflowService';

interface SmartWorkspaceOverviewProps {
  workspace: Workspace;
  onToolSelect: (toolId: string) => void;
  currentTool?: string;
}

const SmartWorkspaceOverview = ({ workspace, onToolSelect, currentTool }: SmartWorkspaceOverviewProps) => {
  const [workflowStatus, setWorkflowStatus] = useState<any>(null);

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

  const { currentPhase, overallProgress, toolCompletions, suggestions } = workflowStatus;

  const getToolIcon = (toolId: string) => {
    const iconMap = {
      'context-setup': <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M10.325 4.317c.426-1.756 2.924-1.756 3.35 0a1.724 1.724 0 002.573 1.066c1.543-.94 3.31.826 2.37 2.37a1.724 1.724 0 001.065 2.572c1.756.426 1.756 2.924 0 3.35a1.724 1.724 0 00-1.066 2.573c.94 1.543-.826 3.31-2.37 2.37a1.724 1.724 0 00-2.572 1.065c-.426 1.756-2.924 1.756-3.35 0a1.724 1.724 0 00-2.573-1.066c-1.543.94-3.31-.826-2.37-2.37a1.724 1.724 0 00-1.065-2.572c-1.756-.426-1.756-2.924 0-3.35a1.724 1.724 0 001.066-2.573c-.94-1.543.826-3.31 2.37-2.37.996.608 2.296.07 2.572-1.065z" /><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M15 12a3 3 0 11-6 0 3 3 0 016 0z" /></svg>,
      'business-canvas': <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M7 21a4 4 0 01-4-4V5a2 2 0 012-2h4a2 2 0 012 2v12a4 4 0 01-4 4zM21 5a2 2 0 00-2-2h-4a2 2 0 00-2 2v12a4 4 0 004 4h4a2 2 0 002-2V5z" /></svg>,
      'lean-canvas': <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M13 10V3L4 14h7v7l9-11h-7z" /></svg>,
      'customer-interviews': <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M19 11a7 7 0 01-7 7m0 0a7 7 0 01-7-7m7 7v4m0 0H8m4 0h4m-4-8a3 3 0 01-3-3V5a3 3 0 116 0v6a3 3 0 01-3 3z" /></svg>,
      'mvp-planner': <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M9 5H7a2 2 0 00-2 2v10a2 2 0 002 2h8a2 2 0 002-2V7a2 2 0 00-2-2h-2M9 5a2 2 0 002 2h2a2 2 0 002-2M9 5a2 2 0 012-2h2a2 2 0 012 2m-3 7h3m-3 4h3m-6-4h.01M9 16h.01" /></svg>,
      'journal': <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 6.253v13m0-13C10.832 5.477 9.246 5 7.5 5S4.168 5.477 3 6.253v13C4.168 18.477 5.754 18 7.5 18s3.332.477 4.5 1.253m0-13C13.168 5.477 14.754 5 16.5 5c1.746 0 3.332.477 4.5 1.253v13C19.832 18.477 18.246 18 16.5 18c-1.746 0-3.332.477-4.5 1.253" /></svg>,
      'documents': <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M9 12h6m-6 4h6m2 5H7a2 2 0 01-2-2V5a2 2 0 012-2h5.586a1 1 0 01.707.293l5.414 5.414a1 1 0 01.293.707V19a2 2 0 01-2 2z" /></svg>,
      'context-notes': <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M9.663 17h4.673M12 3v1m6.364 1.636l-.707.707M21 12h-1M4 12H3m3.343-5.657l-.707-.707m2.828 9.9a5 5 0 117.072 0l-.548.547A3.374 3.374 0 0014 18.469V19a2 2 0 11-4 0v-.531c0-.895-.356-1.754-.988-2.386l-.548-.547z" /></svg>
    };
    return iconMap[toolId as keyof typeof iconMap] || <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M10.325 4.317c.426-1.756 2.924-1.756 3.35 0a1.724 1.724 0 002.573 1.066c1.543-.94 3.31.826 2.37 2.37a1.724 1.724 0 001.065 2.572c1.756.426 1.756 2.924 0 3.35a1.724 1.724 0 00-1.066 2.573c.94 1.543-.826 3.31-2.37 2.37a1.724 1.724 0 00-2.572 1.065c-.426 1.756-2.924 1.756-3.35 0a1.724 1.724 0 00-2.573-1.066c-1.543.94-3.31-.826-2.37-2.37a1.724 1.724 0 00-1.065-2.572c-1.756-.426-1.756-2.924 0-3.35a1.724 1.724 0 001.066-2.573c-.94-1.543.826-3.31 2.37-2.37.996.608 2.296.07 2.572-1.065z" /><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M15 12a3 3 0 11-6 0 3 3 0 016 0z" /></svg>;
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


  const getCompletionColor = (percentage: number) => {
    if (percentage >= 80) {return 'text-[#10b981]';}
    if (percentage >= 50) {return 'text-[#f59e0b]';}
    return 'text-[#ee0a24]';
  };

  const topSuggestions = suggestions.slice(0, 3);
  const additionalSuggestions = suggestions.slice(3);

  return (
    <div className="space-y-6">
      {/* Simple Progress Header */}
      <div className="text-center mb-8">
        <div className="flex items-center justify-center space-x-3 mb-4">
          <div className="text-4xl">
          {currentPhase.icon === 'search' && <svg className="w-12 h-12" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M21 21l-6-6m2-5a7 7 0 11-14 0 7 7 0 0114 0z" /></svg>}
          {currentPhase.icon === 'target' && <svg className="w-12 h-12" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M9 12l2 2 4-4m6 2a9 9 0 11-18 0 9 9 0 0118 0z" /></svg>}
          {currentPhase.icon === 'clipboard' && <svg className="w-12 h-12" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M9 12h6m-6 4h6m2 5H7a2 2 0 01-2-2V5a2 2 0 012-2h5.586a1 1 0 01.707.293l5.414 5.414a1 1 0 01.293.707V19a2 2 0 01-2 2z" /></svg>}
          {currentPhase.icon === 'rocket' && <svg className="w-12 h-12" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M13 10V3L4 14h7v7l9-11h-7z" /></svg>}
        </div>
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

      {/* Workflow Roadmap */}
      <div className="mb-8">
        <h3 className="text-lg font-semibold text-white mb-4">Your Journey Roadmap</h3>
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-4">
          {ENTREPRENEURSHIP_WORKFLOW.map((phase: WorkflowPhase, index: number) => {
            const isCurrentPhase = phase.id === currentPhase.id;
            const isCompleted = index < workflowStatus.currentPhaseIndex || (isCurrentPhase && workflowStatus.phaseCompletion.percentage >= phase.unlockNextPhase);

            const getPhaseIcon = (iconName: string) => {
              const iconMap = {
                'search': <svg className="w-6 h-6" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M21 21l-6-6m2-5a7 7 0 11-14 0 7 7 0 0114 0z" /></svg>,
                'target': <svg className="w-6 h-6" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M9 12l2 2 4-4m6 2a9 9 0 11-18 0 9 9 0 0118 0z" /></svg>,
                'clipboard': <svg className="w-6 h-6" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M9 12h6m-6 4h6m2 5H7a2 2 0 01-2-2V5a2 2 0 012-2h5.586a1 1 0 01.707.293l5.414 5.414a1 1 0 01.293.707V19a2 2 0 01-2 2z" /></svg>,
                'rocket': <svg className="w-6 h-6" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M13 10V3L4 14h7v7l9-11h-7z" /></svg>
              };
              return iconMap[iconName as keyof typeof iconMap] || <svg className="w-6 h-6" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 6V4m0 1.5a2.5 2.5 0 005 0 2.5 2.5 0 00-5 0zM12 21v-1.5a2.5 2.5 0 005 0 2.5 2.5 0 00-5 0z" /></svg>;
            };

            const getStatusColor = () => {
              if (isCompleted) {return 'border-green-500 bg-green-500/10 text-green-400';}
              if (isCurrentPhase) {return 'border-[#0070f3] bg-[#0070f3]/10 text-[#0070f3]';}
              return 'border-gray-600 bg-gray-800/50 text-gray-400';
            };

            return (
              <motion.div
                key={phase.id}
                initial={{ opacity: 0, y: 20 }}
                animate={{ opacity: 1, y: 0 }}
                transition={{ delay: index * 0.1 }}
                className={`relative p-4 rounded-lg border-2 transition-all duration-200 ${getStatusColor()}`}
              >
                <div className="flex items-start space-x-3">
                  <div className="flex-shrink-0">
                    {getPhaseIcon(phase.icon)}
                  </div>
                  <div className="flex-1 min-w-0">
                    <h4 className="font-medium text-sm mb-1">{phase.name}</h4>
                    <p className="text-xs text-gray-400 mb-2">{phase.description}</p>

                    {/* Progress indicator */}
                    <div className="flex items-center space-x-2">
                      <div className="flex-1 bg-gray-700 rounded-full h-1.5">
                        <div
                          className={`h-1.5 rounded-full transition-all duration-300 ${
                            isCompleted ? 'bg-green-500' :
                            isCurrentPhase ? 'bg-[#0070f3]' : 'bg-gray-600'
                          }`}
                          style={{
                            width: isCurrentPhase ? `${workflowStatus.phaseCompletion.percentage}%` : isCompleted ? '100%' : '0%'
                          }}
                        />
                      </div>
                      <span className="text-xs font-medium">
                        {isCompleted ? '✓' : isCurrentPhase ? `${workflowStatus.phaseCompletion.percentage}%` : '○'}
                      </span>
                    </div>
                  </div>
                </div>

                {/* Connection line to next phase */}
                {index < ENTREPRENEURSHIP_WORKFLOW.length - 1 && (
                  <div className="absolute -right-2 top-1/2 transform -translate-y-1/2">
                    <div className={`w-4 h-0.5 ${isCompleted ? 'bg-green-500' : 'bg-gray-600'}`} />
                  </div>
                )}
              </motion.div>
            );
          })}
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
              if (!completion) {return null;}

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