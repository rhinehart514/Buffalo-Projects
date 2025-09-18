import { useState, useEffect, useRef } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import { Workspace } from '../../types';
import FreeAIService from '../../services/aiService';
import { logger } from '../../utils/logger';

interface LeanCanvasData {
  problem: string;
  solution: string;
  keyMetrics: string;
  uniqueValueProposition: string;
  unfairAdvantage: string;
  channels: string;
  customerSegments: string;
  costStructure: string;
  revenueStreams: string;
}

interface LeanCanvasProps {
  projectCode: string;
  initialData?: LeanCanvasData;
  onStateChange: (newState: LeanCanvasData) => void;
  workspaceContext?: Workspace;
  className?: string;
}

interface CanvasSection {
  id: keyof LeanCanvasData;
  title: string;
  placeholder: string;
  description: string;
  color: string;
  gridArea: string;
  priority: 'high' | 'medium' | 'low';
}

const leanCanvasSections: CanvasSection[] = [
  {
    id: 'problem',
    title: 'Problem',
    placeholder: 'What problem are you solving? List top 1-3 problems.',
    description: 'The specific problems your customer segments face that you are solving',
    color: 'border-[#ef4444]/30 bg-[#ef4444]/5 hover:border-[#ef4444]/50',
    gridArea: 'problem',
    priority: 'high'
  },
  {
    id: 'solution',
    title: 'Solution',
    placeholder: 'How do you solve each problem? List top 1-3 features.',
    description: 'The minimum features or services that solve the problems identified',
    color: 'border-[#10b981]/30 bg-[#10b981]/5 hover:border-[#10b981]/50',
    gridArea: 'solution',
    priority: 'high'
  },
  {
    id: 'uniqueValueProposition',
    title: 'Unique Value Proposition',
    placeholder: 'Single, clear compelling message that states why you are different.',
    description: 'A clear, specific statement of the unique benefit you provide',
    color: 'border-[#0070f3]/30 bg-[#0070f3]/5 hover:border-[#0070f3]/50',
    gridArea: 'uvp',
    priority: 'high'
  },
  {
    id: 'customerSegments',
    title: 'Customer Segments',
    placeholder: 'List your target customers and users.',
    description: 'The specific groups of people you are creating value for',
    color: 'border-[#0070f3]/30 bg-[#0070f3]/5 hover:border-[#0070f3]/50',
    gridArea: 'segments',
    priority: 'high'
  },
  {
    id: 'unfairAdvantage',
    title: 'Unfair Advantage',
    placeholder: 'Something that cannot be easily copied or bought.',
    description: 'Your competitive edge that is difficult for competitors to replicate',
    color: 'border-[#8b5cf6]/30 bg-[#8b5cf6]/5 hover:border-[#8b5cf6]/50',
    gridArea: 'advantage',
    priority: 'medium'
  },
  {
    id: 'keyMetrics',
    title: 'Key Metrics',
    placeholder: 'Key numbers that tell you how your business is doing.',
    description: 'The most important metrics to track your business health',
    color: 'border-[#404040] bg-[#111111] hover:border-[#525252]',
    gridArea: 'metrics',
    priority: 'medium'
  },
  {
    id: 'channels',
    title: 'Channels',
    placeholder: 'Path to customers (not the same as your solution).',
    description: 'How you reach and deliver value to your customer segments',
    color: 'border-[#404040] bg-[#111111] hover:border-[#525252]',
    gridArea: 'channels',
    priority: 'medium'
  },
  {
    id: 'costStructure',
    title: 'Cost Structure',
    placeholder: 'Customer acquisition costs, distribution costs, hosting, etc.',
    description: 'The most important costs inherent in your business model',
    color: 'border-[#262626] bg-[#0a0a0a] hover:border-[#404040]',
    gridArea: 'costs',
    priority: 'low'
  },
  {
    id: 'revenueStreams',
    title: 'Revenue Streams',
    placeholder: 'Revenue model, life time value, revenue, gross margin.',
    description: 'How you make money from each customer segment',
    color: 'border-[#10b981]/30 bg-[#10b981]/5 hover:border-[#10b981]/50',
    gridArea: 'revenue',
    priority: 'low'
  }
];

const LeanCanvas = ({ 
  projectCode, 
  initialData, 
  onStateChange, 
  workspaceContext,
  className = '' 
}: LeanCanvasProps) => {
  const [canvasData, setCanvasData] = useState<LeanCanvasData>(
    initialData || {
      problem: '',
      solution: '',
      keyMetrics: '',
      uniqueValueProposition: '',
      unfairAdvantage: '',
      channels: '',
      customerSegments: '',
      costStructure: '',
      revenueStreams: ''
    }
  );

  const [activeSection, setActiveSection] = useState<keyof LeanCanvasData | null>(null);
  const [showGuide, setShowGuide] = useState(false);
  const [saveTimeout, setSaveTimeout] = useState<NodeJS.Timeout | null>(null);
  const [aiSuggestions, setAiSuggestions] = useState<{ [key: string]: string[] }>({});
  const [loadingSuggestions, setLoadingSuggestions] = useState<string | null>(null);
  const [currentStep, setCurrentStep] = useState(0);
  const textareaRefs = useRef<{ [key: string]: HTMLTextAreaElement | null }>({});

  // Guided workflow steps
  const guidedSteps = [
    { sections: ['problem'], title: 'Start with Problems', description: 'What problems are you solving?' },
    { sections: ['customerSegments'], title: 'Define Customers', description: 'Who has these problems?' },
    { sections: ['uniqueValueProposition'], title: 'Unique Value', description: 'What makes you different?' },
    { sections: ['solution'], title: 'Build Solution', description: 'How do you solve the problems?' },
    { sections: ['keyMetrics', 'unfairAdvantage'], title: 'Competitive Edge', description: 'How do you measure and defend success?' },
    { sections: ['channels', 'revenueStreams', 'costStructure'], title: 'Business Model', description: 'How do you reach customers and make money?' }
  ];

  // Auto-save with debouncing
  useEffect(() => {
    if (saveTimeout) {
      clearTimeout(saveTimeout);
    }
    
    const timeout = setTimeout(() => {
      onStateChange(canvasData);
    }, 1000);
    
    setSaveTimeout(timeout);
    
    return () => {
      if (timeout) {clearTimeout(timeout);}
    };
  }, [canvasData, onStateChange]);

  const updateSection = (sectionId: keyof LeanCanvasData, value: string) => {
    setCanvasData(prev => ({
      ...prev,
      [sectionId]: value
    }));
  };

  const autoResize = (textarea: HTMLTextAreaElement) => {
    textarea.style.height = 'auto';
    textarea.style.height = Math.max(textarea.scrollHeight, 100) + 'px';
  };

  const getCompletionPercentage = () => {
    const completed = Object.values(canvasData).filter((value: string) => value.trim().length > 0).length;
    return Math.round((completed / 9) * 100);
  };

  const getPriorityCompletion = (priority: 'high' | 'medium' | 'low') => {
    const prioritySections = leanCanvasSections.filter(s => s.priority === priority);
    const completed = prioritySections.filter(s => canvasData[s.id].trim().length > 0).length;
    return Math.round((completed / prioritySections.length) * 100);
  };

  const getAISuggestions = async (sectionId: keyof LeanCanvasData) => {
    setLoadingSuggestions(sectionId);
    
    try {
      const workspaceContextForAI = workspaceContext ? {
        projectName: workspaceContext.projectName,
        description: workspaceContext.description,
        bmcData: workspaceContext.bmcData,
        leanCanvasData: workspaceContext.leanCanvasData,
        interviews: workspaceContext.interviews,
        mvpPlan: workspaceContext.mvpPlan,
        journalEntries: workspaceContext.journal
      } : undefined;

      const response = workspaceContextForAI 
        ? await FreeAIService.getLeanCanvasSuggestions(
            sectionId,
            canvasData[sectionId],
            workspaceContextForAI
          )
        : await FreeAIService.getBMCSuggestions(
            sectionId === 'uniqueValueProposition' ? 'valuePropositions' : sectionId,
            canvasData[sectionId],
            canvasData as any,
            'student'
          );
      
      setAiSuggestions(prev => ({
        ...prev,
        [sectionId]: response.suggestions
      }));
    } catch (error) {
      logger.error('Failed to get AI suggestions:', error);
    } finally {
      setLoadingSuggestions(null);
    }
  };

  const applySuggestion = (sectionId: keyof LeanCanvasData, suggestion: string) => {
    const currentContent = canvasData[sectionId];
    const newContent = currentContent 
      ? `${currentContent}\n\n${suggestion}`
      : suggestion;
    
    updateSection(sectionId, newContent);
    
    const textarea = textareaRefs.current[sectionId];
    if (textarea) {
      autoResize(textarea);
    }
  };

  const exportCanvas = () => {
    const exportData = {
      projectCode,
      canvasData,
      canvasType: 'lean',
      exportedAt: new Date().toISOString(),
      completionPercentage: getCompletionPercentage()
    };
    
    const blob = new Blob([JSON.stringify(exportData, null, 2)], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `${projectCode}-lean-canvas.json`;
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
          <h1 className="text-2xl font-bold text-white mb-1">Lean Canvas</h1>
          <div className="flex items-center space-x-4 text-sm text-[#a3a3a3]">
            <div className="flex items-center space-x-2">
              <div className="w-3 h-3 bg-[#0070f3] rounded-full"></div>
              <span>Progress: {getCompletionPercentage()}%</span>
            </div>
            <div className="w-1 h-4 bg-[#262626] rounded-full"></div>
            <div>High Priority: {getPriorityCompletion('high')}%</div>
          </div>
        </div>

        <div className="flex items-center space-x-3">
          <motion.button
            onClick={() => setShowGuide(!showGuide)}
            className="p-2 text-[#737373] hover:text-white hover:bg-[#262626] rounded-lg transition-colors"
            whileHover={{ scale: 1.05 }}
            whileTap={{ scale: 0.95 }}
          >
            <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M9.663 17h4.673M12 3v1m6.364 1.636l-.707.707M21 12h-1M4 12H3m3.343-5.657l-.707-.707m2.828 9.9a5 5 0 117.072 0l-.548.547A3.374 3.374 0 0014 18.469V19a2 2 0 11-4 0v-.531c0-.895-.356-1.754-.988-2.386l-.548-.547z" />
            </svg>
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

      {/* Guided Workflow */}
      <AnimatePresence>
        {showGuide && (
          <motion.div
            initial={{ opacity: 0, height: 0 }}
            animate={{ opacity: 1, height: 'auto' }}
            exit={{ opacity: 0, height: 0 }}
            className="mb-6 overflow-hidden"
          >
            <div className="bg-[#0070f3]/10 border border-[#0070f3]/20 rounded-lg p-4">
              <div className="flex items-center justify-between mb-4">
                <h3 className="text-sm font-medium text-white">Guided Workflow</h3>
                <div className="text-xs text-[#a3a3a3]">Step {currentStep + 1} of {guidedSteps.length}</div>
              </div>
              
              <div className="space-y-3">
                <div>
                  <h4 className="text-sm text-[#0070f3] font-medium">{guidedSteps[currentStep].title}</h4>
                  <p className="text-xs text-[#a3a3a3]">{guidedSteps[currentStep].description}</p>
                </div>
                
                <div className="flex items-center space-x-2">
                  <button
                    onClick={() => setCurrentStep(Math.max(0, currentStep - 1))}
                    disabled={currentStep === 0}
                    className="px-3 py-1 text-xs bg-[#262626] text-white rounded disabled:opacity-50 disabled:cursor-not-allowed"
                  >
                    Previous
                  </button>
                  <button
                    onClick={() => setCurrentStep(Math.min(guidedSteps.length - 1, currentStep + 1))}
                    disabled={currentStep === guidedSteps.length - 1}
                    className="px-3 py-1 text-xs bg-[#0070f3] text-white rounded disabled:opacity-50 disabled:cursor-not-allowed"
                  >
                    Next
                  </button>
                </div>
              </div>
            </div>
          </motion.div>
        )}
      </AnimatePresence>

      {/* Canvas Grid */}
      <motion.div
        className="canvas-grid grid gap-4 min-h-[600px]"
        style={{
          gridTemplateAreas: `
            "problem uvp unfairAdvantage solution segments"
            "metrics uvp channels solution segments"
            "costs revenue revenue revenue revenue"
          `,
          gridTemplateColumns: '1fr 2fr 1fr 1fr 1fr',
          gridTemplateRows: '1fr 1fr 0.6fr'
        }}
        initial={{ opacity: 0, scale: 0.95 }}
        animate={{ opacity: 1, scale: 1 }}
        transition={{ duration: 0.5, delay: 0.1 }}
      >
        {leanCanvasSections.map((section, index) => {
          const isHighlighted = showGuide && guidedSteps[currentStep].sections.includes(section.id);
          
          return (
            <motion.div
              key={section.id}
              className={`canvas-section border rounded-lg p-4 transition-all duration-200 ${section.color} ${
                activeSection === section.id 
                  ? 'ring-1 ring-[#0070f3] border-[#0070f3]/50' 
                  : ''
              } ${
                isHighlighted
                  ? 'ring-2 ring-[#f59e0b] border-[#f59e0b]/50 shadow-lg'
                  : ''
              }`}
              style={{ gridArea: section.gridArea }}
              initial={{ opacity: 0, y: 20 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ duration: 0.3, delay: index * 0.05 }}
              whileHover={{ scale: isHighlighted ? 1.02 : 1.01 }}
            >
              <div className="h-full flex flex-col">
                <div className="flex items-center justify-between mb-3">
                  <div className="flex items-center space-x-2">
                    <h3 className="font-semibold text-white text-sm">{section.title}</h3>
                    {section.priority === 'high' && (
                      <div className="w-2 h-2 bg-[#ef4444] rounded-full"></div>
                    )}
                  </div>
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
                  className="flex-1 bg-transparent text-white placeholder-[#737373] text-sm resize-none outline-none min-h-[80px]"
                  style={{ minHeight: '80px' }}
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
          );
        })}
      </motion.div>

      {/* Priority Progress */}
      <motion.div 
        className="mt-6 grid grid-cols-3 gap-4"
        initial={{ opacity: 0 }}
        animate={{ opacity: 1 }}
        transition={{ delay: 0.5 }}
      >
        {[
          { priority: 'high', label: 'Must Have', color: '#ef4444' },
          { priority: 'medium', label: 'Should Have', color: '#f59e0b' },
          { priority: 'low', label: 'Nice to Have', color: '#10b981' }
        ].map(({ priority, label, color }) => (
          <div key={priority} className="bg-[#111111] border border-[#262626] rounded-lg p-3">
            <div className="flex items-center justify-between mb-2">
              <span className="text-xs font-medium text-white">{label}</span>
              <span className="text-sm font-bold" style={{ color }}>
                {getPriorityCompletion(priority as any)}%
              </span>
            </div>
            <div className="w-full bg-[#262626] rounded-full h-1">
              <motion.div
                className="h-full rounded-full"
                style={{ backgroundColor: color }}
                initial={{ width: 0 }}
                animate={{ width: `${getPriorityCompletion(priority as any)}%` }}
                transition={{ duration: 0.8, ease: "easeOut" }}
              />
            </div>
          </div>
        ))}
      </motion.div>

      {/* Mobile Responsive CSS */}
      <style>{`
        @media (max-width: 1024px) {
          .canvas-grid {
            grid-template-areas:
              "uvp uvp"
              "problem solution"
              "segments metrics"
              "channels advantage"
              "costs revenue" !important;
            grid-template-columns: 1fr 1fr !important;
            grid-template-rows: auto auto auto auto auto !important;
            gap: 0.75rem !important;
          }
        }
        
        @media (max-width: 640px) {
          .canvas-grid {
            grid-template-areas:
              "uvp"
              "problem"
              "solution"
              "segments"
              "metrics"
              "channels"
              "advantage"
              "costs"
              "revenue" !important;
            grid-template-columns: 1fr !important;
            grid-template-rows: repeat(9, auto) !important;
            gap: 0.5rem !important;
          }
        }
      `}</style>
    </div>
  );
};

export default LeanCanvas;