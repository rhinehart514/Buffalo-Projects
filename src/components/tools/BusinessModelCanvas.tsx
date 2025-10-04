import { useState, useEffect, useRef } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import { CanvasState, Workspace } from '../../types';
import FreeAIService from '../../services/aiService';
import CrossToolSuggestions from '../shared/CrossToolSuggestions';
import SubmitToProfessorButton from '../professor/SubmitToProfessorButton';
import { logger } from '../../utils/logger';

interface BusinessModelCanvasProps {
  projectCode: string;
  initialData?: CanvasState;
  onStateChange: (newState: CanvasState) => void;
  workspaceContext?: Workspace;
  className?: string;
}

interface CanvasSection {
  id: keyof CanvasState;
  title: string;
  placeholder: string;
  description: string;
  color: string;
  gridArea: string;
}

const canvasSections: CanvasSection[] = [
  {
    id: 'keyPartners',
    title: 'Key Partners',
    placeholder: 'Who are your key partners and suppliers?',
    description: 'Network of suppliers and partners that make the business model work',
    color: 'border-[#404040] bg-[#1a1a1a] hover:border-[#525252] text-white',
    gridArea: 'partners'
  },
  {
    id: 'keyActivities',
    title: 'Key Activities',
    placeholder: 'What key activities does your value proposition require?',
    description: 'Most important things a company must do to make its business model work',
    color: 'border-[#404040] bg-[#1a1a1a] hover:border-[#525252] text-white',
    gridArea: 'activities'
  },
  {
    id: 'keyResources',
    title: 'Key Resources',
    placeholder: 'What key resources does your value proposition require?',
    description: 'Most important assets required to make a business model work',
    color: 'border-[#404040] bg-[#1a1a1a] hover:border-[#525252] text-white',
    gridArea: 'resources'
  },
  {
    id: 'valuePropositions',
    title: 'Value Propositions',
    placeholder: 'What value do you deliver to the customer?',
    description: 'Bundle of products and services that create value for a specific customer segment',
    color: 'border-[#0070f3]/30 bg-[#0070f3]/5 hover:border-[#0070f3]/50',
    gridArea: 'value'
  },
  {
    id: 'customerRelationships',
    title: 'Customer Relationships',
    placeholder: 'What type of relationship does each customer segment expect?',
    description: 'Types of relationships a company establishes with specific customer segments',
    color: 'border-[#404040] bg-[#1a1a1a] hover:border-[#525252] text-white',
    gridArea: 'relationships'
  },
  {
    id: 'channels',
    title: 'Channels',
    placeholder: 'Through which channels do you reach your customers?',
    description: 'How a company communicates with and reaches its customer segments',
    color: 'border-[#404040] bg-[#1a1a1a] hover:border-[#525252] text-white',
    gridArea: 'channels'
  },
  {
    id: 'customerSegments',
    title: 'Customer Segments',
    placeholder: 'For whom are you creating value?',
    description: 'Different groups of people or organizations an enterprise aims to reach',
    color: 'border-[#0070f3]/30 bg-[#0070f3]/5 hover:border-[#0070f3]/50',
    gridArea: 'segments'
  },
  {
    id: 'costStructure',
    title: 'Cost Structure',
    placeholder: 'What are the most important costs in your business model?',
    description: 'All costs incurred to operate a business model',
    color: 'border-[#262626] bg-[#1a1a1a] hover:border-[#404040] text-white',
    gridArea: 'costs'
  },
  {
    id: 'revenueStreams',
    title: 'Revenue Streams',
    placeholder: 'For what value are your customers willing to pay?',
    description: 'Cash a company generates from each customer segment',
    color: 'border-[#10b981]/30 bg-[#10b981]/5 hover:border-[#10b981]/50',
    gridArea: 'revenue'
  }
];

const BusinessModelCanvas = ({ 
  projectCode, 
  initialData, 
  onStateChange, 
  workspaceContext,
  className = '' 
}: BusinessModelCanvasProps) => {
  const [canvasData, setCanvasData] = useState<CanvasState>(
    initialData || {
      keyPartners: '',
      keyActivities: '',
      keyResources: '',
      valuePropositions: '',
      customerRelationships: '',
      channels: '',
      customerSegments: '',
      costStructure: '',
      revenueStreams: ''
    }
  );

  const [activeSection, setActiveSection] = useState<keyof CanvasState | null>(null);
  const [showHelp, setShowHelp] = useState(false);
  const [aiSuggestions, setAiSuggestions] = useState<{ [key: string]: string[] }>({});
  const [loadingSuggestions, setLoadingSuggestions] = useState<string | null>(null);
  const [showValidation, setShowValidation] = useState(false);
  const [validationResults, setValidationResults] = useState<any>(null);
  const textareaRefs = useRef<{ [key: string]: HTMLTextAreaElement | null }>({});

  const [hasUnsavedChanges, setHasUnsavedChanges] = useState(false);
  const [isSaving, setIsSaving] = useState(false);

  const updateSection = (sectionId: keyof CanvasState, value: string) => {
    setCanvasData(prev => ({
      ...prev,
      [sectionId]: value
    }));
    setHasUnsavedChanges(true);
  };

  // Auto-save when component unmounts (user navigates away)
  useEffect(() => {
    return () => {
      if (hasUnsavedChanges && onStateChange) {
        logger.debug('BMC: Auto-saving on navigation', { projectCode });
        onStateChange(canvasData);
      }
    };
  }, [hasUnsavedChanges, canvasData, onStateChange, projectCode]);

  const handleSave = async () => {
    if (!hasUnsavedChanges || !onStateChange) {return;}

    setIsSaving(true);
    logger.debug('BMC: Manual save triggered', { projectCode });
    onStateChange(canvasData);

    // Simulate save delay for UX feedback
    setTimeout(() => {
      setIsSaving(false);
      setHasUnsavedChanges(false);
    }, 500);
  };

  const autoResize = (textarea: HTMLTextAreaElement) => {
    textarea.style.height = 'auto';
    textarea.style.height = Math.max(textarea.scrollHeight, 120) + 'px';
  };

  const getCompletionPercentage = () => {
    const completed = Object.values(canvasData).filter((value: string) => value.trim().length > 0).length;
    return Math.round((completed / 9) * 100);
  };

  const getAISuggestions = async (sectionId: keyof CanvasState) => {
    setLoadingSuggestions(sectionId);

    try {
      // Enhanced with AI Context Intelligence
      let suggestions: string[] = [];

      if (workspaceContext) {
        // Check if we have context data for intelligent suggestions
        const contextCount = (workspaceContext.documents?.length || 0) + (workspaceContext.contextNotes?.length || 0);

        if (contextCount > 0) {
          // Use enhanced AI with context awareness
          const response = await FreeAIService.getBMCSuggestions(
            sectionId,
            canvasData[sectionId],
            {
              ...canvasData,
              // Include AI context analysis
              aiContext: `Context Items: ${contextCount}. Available context: ${
                workspaceContext.documents?.map(d => d.name).join(', ') || ''
              } ${workspaceContext.contextNotes?.map(n => n.title).join(', ') || ''}`
            },
            'general',
            workspaceContext
          );

          suggestions = response.suggestions || [];

          // Add context-specific insights based on actual user data
          if (sectionId === 'customerSegments' && workspaceContext.contextNotes?.some(n => n.category === 'customer')) {
            const customerNotes = workspaceContext.contextNotes.filter(n => n.category === 'customer');
            suggestions.unshift(`💡 Based on ${customerNotes.length} customer insights, consider segmenting by specific pain points mentioned in your research`);
          }

          if (sectionId === 'valuePropositions' && workspaceContext.contextNotes?.some(n => n.category === 'market')) {
            suggestions.unshift('📊 Your market research suggests focusing on differentiation from current alternatives');
          }

          if (sectionId === 'revenueStreams' && workspaceContext.contextNotes?.some(n => n.category === 'competitor')) {
            suggestions.unshift('🏢 Consider pricing models that differentiate from competitors in your analysis');
          }

          if (sectionId === 'keyPartners' && workspaceContext.documents?.length > 0) {
            suggestions.unshift('📄 Review your uploaded documents for potential partnership opportunities mentioned');
          }

          logger.info('Enhanced AI suggestions generated with context', {
            sectionId,
            contextCount,
            suggestionsCount: suggestions.length
          });
        } else {
          // Fallback to existing AI service for basic suggestions
          const workspaceContextForAI = {
            projectName: workspaceContext.projectName,
            description: workspaceContext.description,
            bmcData: workspaceContext.bmcData,
            leanCanvasData: workspaceContext.leanCanvasData,
            interviews: workspaceContext.interviews,
            mvpPlan: workspaceContext.mvpPlan,
            journalEntries: workspaceContext.journal
          };

          const response = await FreeAIService.getBMCSuggestions(
            sectionId,
            canvasData[sectionId],
            canvasData,
            'student',
            workspaceContextForAI
          );

          suggestions = response.suggestions;
        }
      } else {
        // No workspace context, use basic AI
        const response = await FreeAIService.getBMCSuggestions(
          sectionId,
          canvasData[sectionId],
          canvasData,
          'general'
        );
        suggestions = response.suggestions || [];
      }

      setAiSuggestions(prev => ({
        ...prev,
        [sectionId]: suggestions
      }));
    } catch (error) {
      logger.error('Failed to get AI suggestions:', error);
      setAiSuggestions(prev => ({
        ...prev,
        [sectionId]: ['Unable to get AI suggestions at this time. Try again later.']
      }));
    } finally {
      setLoadingSuggestions(null);
    }
  };

  const validateCanvas = async () => {
    setShowValidation(true);
    
    try {
      const results = await FreeAIService.validateBMCConsistency(canvasData);
      setValidationResults(results);
    } catch (error) {
      logger.error('Failed to validate canvas:', error);
      setValidationResults({
        score: 0,
        feedback: ['Unable to validate canvas at this time'],
        warnings: ['Please try again later']
      });
    }
  };

  const applySuggestion = (sectionId: keyof CanvasState, suggestion: string) => {
    const currentContent = canvasData[sectionId];
    const newContent = currentContent 
      ? `${currentContent}\n\n${suggestion}`
      : suggestion;
    
    updateSection(sectionId, newContent);
    
    // Auto-resize textarea
    const textarea = textareaRefs.current[sectionId];
    if (textarea) {
      autoResize(textarea);
    }
  };

  const exportCanvas = () => {
    const exportData = {
      projectCode,
      canvasData,
      exportedAt: new Date().toISOString(),
      completionPercentage: getCompletionPercentage()
    };
    
    const blob = new Blob([JSON.stringify(exportData, null, 2)], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `${projectCode}-business-model-canvas.json`;
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
    URL.revokeObjectURL(url);
  };

  return (
    <div className={`relative ${className}`}>
      {/* Canvas Header */}
      <motion.div 
        className="flex items-center justify-between mb-6 canvas-header"
        initial={{ opacity: 0, y: -10 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ duration: 0.3 }}
      >
        <div>
          <h1 className="text-2xl font-bold text-white mb-1">Business Model Canvas</h1>
          <div className="flex items-center space-x-4 text-sm text-[#a3a3a3]">
            <div className="flex items-center space-x-2">
              <div className="w-3 h-3 bg-[#0070f3] rounded-full"></div>
              <span>Progress: {getCompletionPercentage()}%</span>
            </div>
            <div className="w-1 h-4 bg-[#262626] rounded-full"></div>
            <div>{Object.values(canvasData).filter((v: string) => v.trim().length > 0).length} of 9 sections completed</div>
          </div>
        </div>

        <div className="flex items-center space-x-3">
          <motion.button
            onClick={() => setShowHelp(!showHelp)}
            className="p-2 text-[#737373] hover:text-white hover:bg-[#262626] rounded-lg transition-colors"
            whileHover={{ scale: 1.05 }}
            whileTap={{ scale: 0.95 }}
          >
            <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M8.228 9c.549-1.165 2.03-2 3.772-2 2.21 0 4 1.343 4 3 0 1.4-1.278 2.575-3.006 2.907-.542.104-.994.54-.994 1.093m0 3h.01M21 12a9 9 0 11-18 0 9 9 0 0118 0z" />
            </svg>
          </motion.button>

          <motion.button
            onClick={handleSave}
            disabled={!hasUnsavedChanges || isSaving}
            className={`px-4 py-2 rounded-lg transition-colors text-sm font-medium flex items-center ${
              hasUnsavedChanges
                ? 'bg-[#f97316] text-white hover:bg-[#ea580c]'
                : 'bg-[#262626] text-[#737373] cursor-not-allowed'
            }`}
            whileHover={hasUnsavedChanges ? { scale: 1.02 } : {}}
            whileTap={hasUnsavedChanges ? { scale: 0.98 } : {}}
          >
            <svg className="w-4 h-4 mr-2" fill="none" stroke="currentColor" viewBox="0 0 24 24">
              {isSaving ? (
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M4 4v5h.582m15.356 2A8.001 8.001 0 004.582 9m0 0H9m11 11v-5h-.581m0 0a8.003 8.003 0 01-15.357-2m15.357 2H15" />
              ) : (
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M8 7H5a2 2 0 00-2 2v9a2 2 0 002 2h14a2 2 0 002-2V9a2 2 0 00-2-2h-3m-1 4l-3 3m0 0l-3-3m3 3V2" />
              )}
            </svg>
            {isSaving ? 'Saving...' : hasUnsavedChanges ? 'Save Changes' : 'Saved'}
          </motion.button>

          <motion.button
            onClick={validateCanvas}
            className="px-4 py-2 bg-[#10b981] text-white rounded-lg hover:bg-[#059669] transition-colors text-sm font-medium"
            whileHover={{ scale: 1.02 }}
            whileTap={{ scale: 0.98 }}
          >
            <svg className="w-4 h-4 mr-2 inline" fill="none" stroke="currentColor" viewBox="0 0 24 24">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M9 12l2 2 4-4m6 2a9 9 0 11-18 0 9 9 0 0118 0z" />
            </svg>
            AI Check
          </motion.button>

          <motion.button
            onClick={exportCanvas}
            className="px-4 py-2 bg-[#0070f3] text-white rounded-lg hover:bg-[#0051a5] transition-colors text-sm font-medium"
            whileHover={{ scale: 1.02 }}
            whileTap={{ scale: 0.98 }}
          >
            <svg className="w-4 h-4 mr-2 inline" fill="none" stroke="currentColor" viewBox="0 0 24 24">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 10v6m0 0l-3-3m3 3l3-3m2 8H7a2 2 0 01-2-2V5a2 2 0 012-2h5.586a1 1 0 01.707.293l5.414 5.414a1 1 0 01.293.707V19a2 2 0 01-2 2z" />
            </svg>
            Export
          </motion.button>
        </div>
      </motion.div>

      {/* Help Panel */}
      <AnimatePresence>
        {showHelp && (
          <motion.div
            initial={{ opacity: 0, height: 0 }}
            animate={{ opacity: 1, height: 'auto' }}
            exit={{ opacity: 0, height: 0 }}
            className="mb-6 overflow-hidden"
          >
            <div className="bg-[#0070f3]/10 border border-[#0070f3]/20 rounded-lg p-4">
              <div className="flex items-start space-x-3">
                <div className="w-6 h-6 bg-[#0070f3] rounded-lg flex items-center justify-center flex-shrink-0 mt-0.5">
                  <svg className="w-4 h-4 text-white" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M13 16h-1v-4h-1m1-4h.01M21 12a9 9 0 11-18 0 9 9 0 0118 0z" />
                  </svg>
                </div>
                <div>
                  <h3 className="text-sm font-medium text-white mb-2">How to use the Business Model Canvas</h3>
                  <div className="text-xs text-[#a3a3a3] space-y-1">
                    <p>• Click on any section to start editing</p>
                    <p>• Start with your Value Propositions and Customer Segments</p>
                    <p>• Use the export button to download your completed canvas</p>
                  </div>
                </div>
              </div>
            </div>
          </motion.div>
        )}
      </AnimatePresence>

      {/* Canvas Grid */}
      <motion.div
        className="canvas-grid grid gap-4 lg:gap-8 xl:gap-12 min-h-[600px] lg:min-h-[700px] xl:min-h-[800px] mx-auto max-w-7xl"
        style={{
          gridTemplateAreas: `
            "partners activities value relationships segments"
            "partners resources value channels segments"
            "costs costs revenue revenue revenue"
          `,
          gridTemplateColumns: '1fr 1fr 1fr 1fr 1fr',
          gridTemplateRows: '1fr 1fr 0.6fr'
        }}
        initial={{ opacity: 0, scale: 0.95 }}
        animate={{ opacity: 1, scale: 1 }}
        transition={{ duration: 0.5, delay: 0.1 }}
      >
        {canvasSections.map((section, index) => (
          <motion.div
            key={section.id}
            className={`canvas-section border rounded-lg p-4 lg:p-6 xl:p-8 transition-all duration-200 ${section.color} ${
              activeSection === section.id
                ? 'ring-1 ring-[#0070f3] border-[#0070f3]/50'
                : ''
            }`}
            style={{ gridArea: section.gridArea }}
            initial={{ opacity: 0, y: 20 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.3, delay: index * 0.05 }}
            whileHover={{ scale: 1.01 }}
          >
            <div className="h-full flex flex-col">
              <div className="flex items-center justify-between mb-3 lg:mb-4 xl:mb-5">
                <h3 className="font-semibold text-white text-sm lg:text-base xl:text-lg">{section.title}</h3>
                <div className="flex items-center space-x-2">
                  {canvasData[section.id].trim().length > 0 && (
                    <div className="w-2 h-2 bg-[#0070f3] rounded-full"></div>
                  )}
                  <motion.button
                    onClick={() => getAISuggestions(section.id)}
                    disabled={loadingSuggestions === section.id}
                    className="p-1 text-[#737373] hover:text-[#0070f3] transition-colors"
                    whileHover={{ scale: 1.1 }}
                    whileTap={{ scale: 0.9 }}
                  >
                    {loadingSuggestions === section.id ? (
                      <div className="w-3 h-3 border border-[#0070f3] border-t-transparent rounded-full animate-spin"></div>
                    ) : (
                      <svg className="w-3 h-3" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                        <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M13 10V3L4 14h7v7l9-11h-7z" />
                      </svg>
                    )}
                  </motion.button>
                </div>
              </div>
              
              <textarea
                ref={(el) => { if (el) {textareaRefs.current[section.id] = el;} }}
                value={canvasData[section.id]}
                onChange={(e) => {
                  updateSection(section.id, e.target.value);
                  autoResize(e.target);
                }}
                onFocus={() => setActiveSection(section.id)}
                onBlur={() => setActiveSection(null)}
                placeholder={section.placeholder}
                className="flex-1 bg-transparent text-white placeholder-[#a3a3a3] text-sm lg:text-base resize-none outline-none min-h-[100px] lg:min-h-[120px] xl:min-h-[140px]"
                style={{ minHeight: window.innerWidth >= 1024 ? '120px' : '100px' }}
              />
              
              {activeSection === section.id && (
                <motion.div
                  initial={{ opacity: 0, y: 5 }}
                  animate={{ opacity: 1, y: 0 }}
                  className="mt-2 text-xs text-[#a3a3a3] border-t border-[#262626] pt-2"
                >
                  {section.description}
                </motion.div>
              )}
              
              {/* AI Suggestions */}
              {aiSuggestions[section.id] && (
                <motion.div
                  initial={{ opacity: 0, height: 0 }}
                  animate={{ opacity: 1, height: 'auto' }}
                  className="mt-3 pt-3 border-t border-[#262626]"
                >
                  <div className="flex items-center space-x-2 mb-2">
                    <svg className="w-3 h-3 text-[#0070f3]" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                      <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M13 10V3L4 14h7v7l9-11h-7" />
                    </svg>
                    <span className="text-xs font-medium text-[#0070f3]">AI Suggestions</span>
                  </div>
                  <div className="space-y-2">
                    {aiSuggestions[section.id].map((suggestion, idx) => (
                      <motion.div
                        key={idx}
                        initial={{ opacity: 0, x: -10 }}
                        animate={{ opacity: 1, x: 0 }}
                        transition={{ delay: idx * 0.1 }}
                        className="group"
                      >
                        <div className="flex items-start space-x-2">
                          <div className="w-1 h-1 bg-[#737373] rounded-full mt-2 flex-shrink-0"></div>
                          <div className="flex-1">
                            <p className="text-xs text-[#a3a3a3] leading-relaxed">{suggestion}</p>
                            <button
                              onClick={() => applySuggestion(section.id, suggestion)}
                              className="text-xs text-[#0070f3] hover:text-[#0051a5] mt-1 opacity-0 group-hover:opacity-100 transition-opacity"
                            >
                              Apply
                            </button>
                          </div>
                        </div>
                      </motion.div>
                    ))}
                  </div>
                </motion.div>
              )}
            </div>
          </motion.div>
        ))}
      </motion.div>

      {/* Progress Bar */}
      <motion.div 
        className="mt-6 bg-[#262626] rounded-full h-2 overflow-hidden"
        initial={{ opacity: 0 }}
        animate={{ opacity: 1 }}
        transition={{ delay: 0.5 }}
      >
        <motion.div
          className="h-full bg-gradient-to-r from-[#0070f3] to-[#0051a5] rounded-full"
          initial={{ width: 0 }}
          animate={{ width: `${getCompletionPercentage()}%` }}
          transition={{ duration: 0.8, ease: "easeOut" }}
        />
      </motion.div>

      {/* AI Validation Modal */}
      <AnimatePresence>
        {showValidation && validationResults && (
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            className="fixed inset-0 bg-black/80 z-50 flex items-center justify-center p-4"
            onClick={() => setShowValidation(false)}
          >
            <motion.div
              initial={{ scale: 0.9, opacity: 0 }}
              animate={{ scale: 1, opacity: 1 }}
              exit={{ scale: 0.9, opacity: 0 }}
              className="bg-[#111111] border border-[#262626] rounded-lg max-w-2xl w-full max-h-[80vh] overflow-hidden"
              onClick={(e) => e.stopPropagation()}
            >
              <div className="p-6 border-b border-[#262626]">
                <div className="flex items-center justify-between">
                  <div className="flex items-center space-x-3">
                    <div className="w-10 h-10 bg-[#10b981]/10 rounded-lg flex items-center justify-center">
                      <svg className="w-6 h-6 text-[#10b981]" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                        <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M9 12l2 2 4-4m6 2a9 9 0 11-18 0 9 9 0 0118 0z" />
                      </svg>
                    </div>
                    <div>
                      <h2 className="text-xl font-semibold text-white">AI Canvas Analysis</h2>
                      <p className="text-sm text-[#a3a3a3]">Business Model Consistency Check</p>
                    </div>
                  </div>
                  <button
                    onClick={() => setShowValidation(false)}
                    className="text-[#737373] hover:text-white transition-colors"
                  >
                    <svg className="w-6 h-6" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                      <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M6 18L18 6M6 6l12 12" />
                    </svg>
                  </button>
                </div>
              </div>
              
              <div className="p-6 overflow-y-auto">
                {/* Score */}
                <div className="mb-6">
                  <div className="flex items-center justify-between mb-2">
                    <span className="text-sm font-medium text-white">Overall Score</span>
                    <span className="text-2xl font-bold text-[#10b981]">{validationResults.score}/100</span>
                  </div>
                  <div className="w-full bg-[#262626] rounded-full h-2">
                    <motion.div
                      className="h-full bg-gradient-to-r from-[#10b981] to-[#0070f3] rounded-full"
                      initial={{ width: 0 }}
                      animate={{ width: `${validationResults.score}%` }}
                      transition={{ duration: 1, ease: "easeOut" }}
                    />
                  </div>
                </div>

                {/* Feedback */}
                {validationResults.feedback.length > 0 && (
                  <div className="mb-6">
                    <h3 className="text-sm font-medium text-white mb-3">✅ What&apos;s Working Well</h3>
                    <div className="space-y-2">
                      {validationResults.feedback.map((item: string, idx: number) => (
                        <motion.div
                          key={idx}
                          initial={{ opacity: 0, x: -10 }}
                          animate={{ opacity: 1, x: 0 }}
                          transition={{ delay: idx * 0.1 }}
                          className="flex items-start space-x-2"
                        >
                          <div className="w-1 h-1 bg-[#10b981] rounded-full mt-2 flex-shrink-0"></div>
                          <p className="text-sm text-[#a3a3a3]">{item}</p>
                        </motion.div>
                      ))}
                    </div>
                  </div>
                )}

                {/* Warnings */}
                {validationResults.warnings.length > 0 && (
                  <div className="mb-6">
                    <h3 className="text-sm font-medium text-white mb-3">⚠️ Areas for Improvement</h3>
                    <div className="space-y-2">
                      {validationResults.warnings.map((item: string, idx: number) => (
                        <motion.div
                          key={idx}
                          initial={{ opacity: 0, x: -10 }}
                          animate={{ opacity: 1, x: 0 }}
                          transition={{ delay: idx * 0.1 }}
                          className="flex items-start space-x-2"
                        >
                          <div className="w-1 h-1 bg-[#f59e0b] rounded-full mt-2 flex-shrink-0"></div>
                          <p className="text-sm text-[#a3a3a3]">{item}</p>
                        </motion.div>
                      ))}
                    </div>
                  </div>
                )}

                {/* Next Steps */}
                <div className="bg-[#0070f3]/5 border border-[#0070f3]/20 rounded-lg p-4">
                  <h3 className="text-sm font-medium text-white mb-2">💡 Next Steps</h3>
                  <p className="text-xs text-[#a3a3a3] leading-relaxed">
                    {validationResults.score >= 80 
                      ? "Your business model is well-developed! Consider testing key assumptions with potential customers and refining based on feedback."
                      : validationResults.score >= 60
                        ? "Good progress! Focus on the improvement areas above and ensure your value propositions clearly align with customer needs."
                        : "Keep building! Start with your core value propositions and customer segments, then work on how you&apos;ll reach and monetize those customers."
                    }
                  </p>
                </div>
              </div>
            </motion.div>
          </motion.div>
        )}
      </AnimatePresence>

      {/* Mobile Responsive CSS */}
      <style>{`
        @media (max-width: 1024px) {
          .canvas-grid {
            grid-template-areas:
              "value value"
              "segments relationships" 
              "channels activities"
              "partners resources"
              "costs revenue" !important;
            grid-template-columns: 1fr 1fr !important;
            grid-template-rows: auto auto auto auto auto !important;
            gap: 0.75rem !important;
          }
        }
        
        @media (max-width: 640px) {
          .canvas-grid {
            grid-template-areas:
              "value"
              "segments"
              "relationships"
              "channels" 
              "activities"
              "partners"
              "resources"
              "costs"
              "revenue" !important;
            grid-template-columns: 1fr !important;
            grid-template-rows: repeat(9, auto) !important;
            gap: 0.5rem !important;
          }
          
          .canvas-section {
            padding: 1rem !important;
          }
          
          .canvas-header {
            flex-direction: column !important;
            align-items: flex-start !important;
            gap: 1rem !important;
          }
        }
      `}</style>

      {/* Cross-Tool Suggestions */}
      {workspaceContext && (
        <CrossToolSuggestions
          currentTool="canvas"
          workspace={workspaceContext}
          className="mt-6"
        />
      )}

      {/* Submit to Professor Button */}
      {workspaceContext && (
        <SubmitToProfessorButton
          workspace={workspaceContext}
          className="mt-6"
        />
      )}

      {/* Floating Compact Submit Button */}
      {workspaceContext && (
        <SubmitToProfessorButton
          workspace={workspaceContext}
          compact={true}
        />
      )}
    </div>
  );
};

export default BusinessModelCanvas;