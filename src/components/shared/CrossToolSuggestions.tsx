import { useState, useEffect } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import { Workspace } from '../../types';
import FreeAIService from '../../services/aiService';

interface CrossToolSuggestionsProps {
  currentTool: string;
  workspace: Workspace;
  className?: string;
}

const CrossToolSuggestions = ({ currentTool, workspace, className = '' }: CrossToolSuggestionsProps) => {
  const [suggestions, setSuggestions] = useState<{
    leverageOpportunities: string[];
    nextStepSuggestions: string[];
    dataGaps: string[];
  } | null>(null);
  const [isExpanded, setIsExpanded] = useState(false);

  useEffect(() => {
    const fetchSuggestions = async () => {
      const workspaceContext = {
        projectName: workspace.projectName,
        description: workspace.description,
        bmcData: workspace.bmcData,
        leanCanvasData: workspace.leanCanvasData,
        interviews: workspace.interviews,
        mvpPlan: workspace.mvpPlan,
        journalEntries: workspace.journal,
        documents: workspace.documents,
        contextNotes: workspace.contextNotes
      };

      const result = await FreeAIService.getCrossToolSuggestions(currentTool, workspaceContext);
      setSuggestions(result);
    };

    fetchSuggestions();
  }, [currentTool, workspace]);

  if (!suggestions) {return null;}

  const hasContent = suggestions.leverageOpportunities.length > 0 || 
                    suggestions.nextStepSuggestions.length > 0 || 
                    suggestions.dataGaps.length > 0;

  if (!hasContent) {return null;}

  const toolName = {
    'canvas': 'Business Canvas',
    'lean-canvas': 'Lean Canvas',
    'interview-guide': 'Customer Interviews',
    'mvp-planner': 'MVP Planner',
    'documents': 'Documents',
    'journal': 'Journal'
  }[currentTool] || currentTool;

  return (
    <div className={`bg-[#111111] border border-[#262626] rounded-lg p-4 ${className}`}>
      <motion.div
        className="flex items-center justify-between cursor-pointer"
        onClick={() => setIsExpanded(!isExpanded)}
        whileHover={{ scale: 1.01 }}
      >
        <div className="flex items-center space-x-2">
          <div className="text-lg">🔗</div>
          <div>
            <h3 className="text-sm font-medium text-white">Cross-Tool Insights</h3>
            <p className="text-xs text-[#737373]">
              Leverage data from other tools to enhance your {toolName}
            </p>
          </div>
        </div>
        <motion.svg
          className="w-4 h-4 text-[#737373]"
          fill="none"
          stroke="currentColor"
          viewBox="0 0 24 24"
          animate={{ rotate: isExpanded ? 180 : 0 }}
          transition={{ duration: 0.2 }}
        >
          <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M19 9l-7 7-7-7" />
        </motion.svg>
      </motion.div>

      <AnimatePresence>
        {isExpanded && (
          <motion.div
            initial={{ opacity: 0, height: 0 }}
            animate={{ opacity: 1, height: 'auto' }}
            exit={{ opacity: 0, height: 0 }}
            transition={{ duration: 0.3 }}
            className="mt-4 space-y-4"
          >
            {/* Leverage Opportunities */}
            {suggestions.leverageOpportunities.length > 0 && (
              <div>
                <div className="flex items-center space-x-2 mb-2">
                  <span className="text-xs font-medium text-[#10b981]">💡 Use Existing Data</span>
                </div>
                <div className="space-y-2">
                  {suggestions.leverageOpportunities.map((opportunity, index) => (
                    <div
                      key={index}
                      className="text-xs text-[#a3a3a3] p-2 bg-[#10b981]/5 border border-[#10b981]/20 rounded"
                    >
                      {opportunity}
                    </div>
                  ))}
                </div>
              </div>
            )}

            {/* Next Step Suggestions */}
            {suggestions.nextStepSuggestions.length > 0 && (
              <div>
                <div className="flex items-center space-x-2 mb-2">
                  <span className="text-xs font-medium text-[#0070f3]">🎯 Recommended Next Steps</span>
                </div>
                <div className="space-y-2">
                  {suggestions.nextStepSuggestions.map((suggestion, index) => (
                    <div
                      key={index}
                      className="text-xs text-[#a3a3a3] p-2 bg-[#0070f3]/5 border border-[#0070f3]/20 rounded"
                    >
                      {suggestion}
                    </div>
                  ))}
                </div>
              </div>
            )}

            {/* Data Gaps */}
            {suggestions.dataGaps.length > 0 && (
              <div>
                <div className="flex items-center space-x-2 mb-2">
                  <span className="text-xs font-medium text-[#f59e0b]">⚠️ Missing Information</span>
                </div>
                <div className="space-y-2">
                  {suggestions.dataGaps.map((gap, index) => (
                    <div
                      key={index}
                      className="text-xs text-[#a3a3a3] p-2 bg-[#f59e0b]/5 border border-[#f59e0b]/20 rounded"
                    >
                      {gap}
                    </div>
                  ))}
                </div>
              </div>
            )}
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
};

export default CrossToolSuggestions;