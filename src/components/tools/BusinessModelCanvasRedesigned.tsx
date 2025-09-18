import { useState, useCallback } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import { CanvasState, Workspace } from '../../types';
import FreeAIService from '../../services/aiService';

interface BusinessModelCanvasRedesignedProps {
  projectCode: string;
  initialData?: CanvasState;
  onStateChange: (newState: CanvasState) => void;
  workspaceContext?: Workspace;
}

const BusinessModelCanvasRedesigned: React.FC<BusinessModelCanvasRedesignedProps> = ({
  projectCode,
  initialData,
  onStateChange,
  workspaceContext
}) => {
  const [canvasData, setCanvasData] = useState<CanvasState>(initialData || {
    keyPartners: '',
    keyActivities: '',
    keyResources: '',
    valuePropositions: '',
    customerRelationships: '',
    channels: '',
    customerSegments: '',
    costStructure: '',
    revenueStreams: ''
  });

  const [editingSection, setEditingSection] = useState<string | null>(null);
  const [aiSuggestions, setAiSuggestions] = useState<Record<string, string>>({});
  const [loadingAI, setLoadingAI] = useState<string | null>(null);

  // Canvas sections with improved layout
  const canvasLayout = [
    {
      id: 'keyPartners',
      title: 'Key Partners',
      icon: '🤝',
      placeholder: 'Who are your key partners?\nWho are your key suppliers?\nWhich key resources are acquired from partners?',
      color: 'purple',
      gridArea: 'partners',
      tips: ['Strategic alliances', 'Suppliers', 'Key resources from partners']
    },
    {
      id: 'keyActivities',
      title: 'Key Activities',
      icon: '⚡',
      placeholder: 'What key activities does your value proposition require?\nDistribution channels?\nCustomer relationships?\nRevenue streams?',
      color: 'blue',
      gridArea: 'activities',
      tips: ['Production', 'Problem solving', 'Platform/network']
    },
    {
      id: 'valuePropositions',
      title: 'Value Propositions',
      icon: '💎',
      placeholder: 'What value do you deliver to customers?\nWhich problems are you solving?\nWhat bundles of products/services are you offering?',
      color: 'yellow',
      gridArea: 'value',
      tips: ['Newness', 'Performance', 'Customization', 'Design', 'Price']
    },
    {
      id: 'customerRelationships',
      title: 'Customer Relationships',
      icon: '💬',
      placeholder: 'What type of relationship does each customer segment expect?\nWhich ones have you established?\nHow costly are they?',
      color: 'pink',
      gridArea: 'relationships',
      tips: ['Personal assistance', 'Self-service', 'Automated services', 'Communities']
    },
    {
      id: 'customerSegments',
      title: 'Customer Segments',
      icon: '👥',
      placeholder: 'For whom are you creating value?\nWho are your most important customers?\nAre you serving mass market, niche, or segmented?',
      color: 'green',
      gridArea: 'segments',
      tips: ['Mass market', 'Niche market', 'Segmented', 'Diversified']
    },
    {
      id: 'keyResources',
      title: 'Key Resources',
      icon: '🔧',
      placeholder: 'What key resources does your value proposition require?\nDistribution channels?\nCustomer relationships?\nRevenue streams?',
      color: 'indigo',
      gridArea: 'resources',
      tips: ['Physical', 'Intellectual', 'Human', 'Financial']
    },
    {
      id: 'channels',
      title: 'Channels',
      icon: '📡',
      placeholder: 'Through which channels do customers want to be reached?\nHow are you reaching them now?\nWhich ones work best?',
      color: 'teal',
      gridArea: 'channels',
      tips: ['Sales force', 'Web sales', 'Own stores', 'Partner stores']
    },
    {
      id: 'costStructure',
      title: 'Cost Structure',
      icon: '💰',
      placeholder: 'What are the most important costs?\nWhich key resources are most expensive?\nWhich key activities are most expensive?',
      color: 'red',
      gridArea: 'costs',
      tips: ['Fixed costs', 'Variable costs', 'Economies of scale', 'Economies of scope']
    },
    {
      id: 'revenueStreams',
      title: 'Revenue Streams',
      icon: '💵',
      placeholder: 'For what value are customers willing to pay?\nWhat do they currently pay?\nHow would they prefer to pay?',
      color: 'emerald',
      gridArea: 'revenue',
      tips: ['Asset sale', 'Usage fee', 'Subscription', 'Licensing', 'Advertising']
    }
  ];

  const handleSectionChange = useCallback((sectionId: string, value: string) => {
    const newData = { ...canvasData, [sectionId]: value };
    setCanvasData(newData);
    onStateChange(newData);
  }, [canvasData, onStateChange]);

  const getAISuggestion = async (sectionId: string) => {
    setLoadingAI(sectionId);
    try {
      const section = canvasLayout.find(s => s.id === sectionId);
      const prompt = `For the business "${workspaceContext?.projectName || 'this project'}", suggest content for the "${section?.title}" section of a Business Model Canvas. Be specific and actionable. Maximum 3-4 bullet points.`;

      const suggestion = await FreeAIService.generateText(prompt, workspaceContext);
      setAiSuggestions(prev => ({ ...prev, [sectionId]: suggestion }));
    } catch (error) {
      console.error('AI suggestion failed:', error);
    } finally {
      setLoadingAI(null);
    }
  };

  const calculateProgress = () => {
    const filledSections = Object.values(canvasData).filter(v => v && v.trim().length > 0).length;
    return Math.round((filledSections / 9) * 100);
  };

  const exportCanvas = () => {
    const dataStr = JSON.stringify(canvasData, null, 2);
    const dataUri = 'data:application/json;charset=utf-8,'+ encodeURIComponent(dataStr);
    const exportName = `${projectCode}-canvas-${Date.now()}.json`;

    const linkElement = document.createElement('a');
    linkElement.setAttribute('href', dataUri);
    linkElement.setAttribute('download', exportName);
    linkElement.click();
  };

  return (
    <div className="space-y-6">
      {/* Enhanced Header */}
      <motion.div
        initial={{ opacity: 0, y: -20 }}
        animate={{ opacity: 1, y: 0 }}
        className="bg-gradient-to-r from-gray-900 to-gray-800 rounded-xl p-6 border border-gray-700"
      >
        <div className="flex flex-col lg:flex-row lg:items-center lg:justify-between gap-4">
          <div>
            <h1 className="text-2xl font-bold text-white flex items-center gap-3">
              <span className="text-3xl">🎨</span>
              Business Model Canvas
            </h1>
            <div className="mt-2 flex items-center gap-4">
              <div className="flex items-center gap-2">
                <div className="w-32 h-2 bg-gray-700 rounded-full overflow-hidden">
                  <motion.div
                    className="h-full bg-gradient-to-r from-blue-500 to-purple-500"
                    initial={{ width: 0 }}
                    animate={{ width: `${calculateProgress()}%` }}
                    transition={{ duration: 0.5 }}
                  />
                </div>
                <span className="text-sm text-gray-400">{calculateProgress()}%</span>
              </div>
              <span className="text-sm text-gray-500">
                {Object.values(canvasData).filter(v => v && v.trim().length > 0).length} of 9 sections
              </span>
            </div>
          </div>

          <div className="flex flex-wrap gap-2">
            <button
              onClick={() => window.print()}
              className="px-4 py-2 bg-gray-700 hover:bg-gray-600 text-white rounded-lg transition-colors flex items-center gap-2"
            >
              <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M17 17h2a2 2 0 002-2v-4a2 2 0 00-2-2H5a2 2 0 00-2 2v4a2 2 0 002 2h2m2 4h6a2 2 0 002-2v-4a2 2 0 00-2-2H9a2 2 0 00-2 2v4a2 2 0 002 2zm8-12V5a2 2 0 00-2-2H9a2 2 0 00-2 2v4h10z" />
              </svg>
              Print
            </button>
            <button
              onClick={exportCanvas}
              className="px-4 py-2 bg-blue-600 hover:bg-blue-700 text-white rounded-lg transition-colors flex items-center gap-2"
            >
              <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M4 16v1a3 3 0 003 3h10a3 3 0 003-3v-1m-4-4l-4 4m0 0l-4-4m4 4V4" />
              </svg>
              Export
            </button>
          </div>
        </div>
      </motion.div>

      {/* Canvas Grid - Improved Layout */}
      <div className="grid grid-cols-1 lg:grid-cols-10 gap-4 min-h-[800px]">
        {/* Left Column */}
        <div className="lg:col-span-2 space-y-4">
          <CanvasSection
            section={canvasLayout[0]} // Key Partners
            value={canvasData.keyPartners}
            onChange={handleSectionChange}
            onAISuggest={getAISuggestion}
            aiSuggestion={aiSuggestions.keyPartners}
            loadingAI={loadingAI === 'keyPartners'}
            isEditing={editingSection === 'keyPartners'}
            setEditing={setEditingSection}
            className="h-full"
          />
        </div>

        {/* Center-Left Column */}
        <div className="lg:col-span-2 space-y-4">
          <CanvasSection
            section={canvasLayout[1]} // Key Activities
            value={canvasData.keyActivities}
            onChange={handleSectionChange}
            onAISuggest={getAISuggestion}
            aiSuggestion={aiSuggestions.keyActivities}
            loadingAI={loadingAI === 'keyActivities'}
            isEditing={editingSection === 'keyActivities'}
            setEditing={setEditingSection}
            className="h-[48%]"
          />
          <CanvasSection
            section={canvasLayout[5]} // Key Resources
            value={canvasData.keyResources}
            onChange={handleSectionChange}
            onAISuggest={getAISuggestion}
            aiSuggestion={aiSuggestions.keyResources}
            loadingAI={loadingAI === 'keyResources'}
            isEditing={editingSection === 'keyResources'}
            setEditing={setEditingSection}
            className="h-[48%]"
          />
        </div>

        {/* Center Column - Value Proposition */}
        <div className="lg:col-span-2 space-y-4">
          <CanvasSection
            section={canvasLayout[2]} // Value Propositions
            value={canvasData.valuePropositions}
            onChange={handleSectionChange}
            onAISuggest={getAISuggestion}
            aiSuggestion={aiSuggestions.valuePropositions}
            loadingAI={loadingAI === 'valuePropositions'}
            isEditing={editingSection === 'valuePropositions'}
            setEditing={setEditingSection}
            className="h-full bg-gradient-to-br from-yellow-900/20 to-orange-900/20 border-yellow-600/30"
            highlight
          />
        </div>

        {/* Center-Right Column */}
        <div className="lg:col-span-2 space-y-4">
          <CanvasSection
            section={canvasLayout[3]} // Customer Relationships
            value={canvasData.customerRelationships}
            onChange={handleSectionChange}
            onAISuggest={getAISuggestion}
            aiSuggestion={aiSuggestions.customerRelationships}
            loadingAI={loadingAI === 'customerRelationships'}
            isEditing={editingSection === 'customerRelationships'}
            setEditing={setEditingSection}
            className="h-[48%]"
          />
          <CanvasSection
            section={canvasLayout[6]} // Channels
            value={canvasData.channels}
            onChange={handleSectionChange}
            onAISuggest={getAISuggestion}
            aiSuggestion={aiSuggestions.channels}
            loadingAI={loadingAI === 'channels'}
            isEditing={editingSection === 'channels'}
            setEditing={setEditingSection}
            className="h-[48%]"
          />
        </div>

        {/* Right Column */}
        <div className="lg:col-span-2 space-y-4">
          <CanvasSection
            section={canvasLayout[4]} // Customer Segments
            value={canvasData.customerSegments}
            onChange={handleSectionChange}
            onAISuggest={getAISuggestion}
            aiSuggestion={aiSuggestions.customerSegments}
            loadingAI={loadingAI === 'customerSegments'}
            isEditing={editingSection === 'customerSegments'}
            setEditing={setEditingSection}
            className="h-full"
          />
        </div>

        {/* Bottom Row - Full Width */}
        <div className="lg:col-span-10 grid grid-cols-1 lg:grid-cols-2 gap-4">
          <CanvasSection
            section={canvasLayout[7]} // Cost Structure
            value={canvasData.costStructure}
            onChange={handleSectionChange}
            onAISuggest={getAISuggestion}
            aiSuggestion={aiSuggestions.costStructure}
            loadingAI={loadingAI === 'costStructure'}
            isEditing={editingSection === 'costStructure'}
            setEditing={setEditingSection}
            className="h-48"
          />
          <CanvasSection
            section={canvasLayout[8]} // Revenue Streams
            value={canvasData.revenueStreams}
            onChange={handleSectionChange}
            onAISuggest={getAISuggestion}
            aiSuggestion={aiSuggestions.revenueStreams}
            loadingAI={loadingAI === 'revenueStreams'}
            isEditing={editingSection === 'revenueStreams'}
            setEditing={setEditingSection}
            className="h-48"
          />
        </div>
      </div>

      {/* Mobile-Optimized Tips */}
      <motion.div
        initial={{ opacity: 0 }}
        animate={{ opacity: 1 }}
        transition={{ delay: 0.5 }}
        className="lg:hidden bg-gray-800/50 rounded-lg p-4 border border-gray-700"
      >
        <p className="text-sm text-gray-400">
          💡 Tip: For the best experience on mobile, tap each section to expand and edit. Use landscape mode for a wider view.
        </p>
      </motion.div>
    </div>
  );
};

// Enhanced Canvas Section Component
const CanvasSection: React.FC<{
  section: any;
  value: string;
  onChange: (id: string, value: string) => void;
  onAISuggest: (id: string) => void;
  aiSuggestion?: string;
  loadingAI: boolean;
  isEditing: boolean;
  setEditing: (id: string | null) => void;
  className?: string;
  highlight?: boolean;
}> = ({
  section,
  value,
  onChange,
  onAISuggest,
  aiSuggestion,
  loadingAI,
  isEditing,
  setEditing,
  className = '',
  highlight = false
}) => {
  const colorClasses = {
    purple: 'border-purple-600/30 hover:border-purple-500/50',
    blue: 'border-blue-600/30 hover:border-blue-500/50',
    yellow: 'border-yellow-600/30 hover:border-yellow-500/50',
    pink: 'border-pink-600/30 hover:border-pink-500/50',
    green: 'border-green-600/30 hover:border-green-500/50',
    indigo: 'border-indigo-600/30 hover:border-indigo-500/50',
    teal: 'border-teal-600/30 hover:border-teal-500/50',
    red: 'border-red-600/30 hover:border-red-500/50',
    emerald: 'border-emerald-600/30 hover:border-emerald-500/50'
  };

  return (
    <motion.div
      whileHover={{ scale: 1.02 }}
      className={`
        bg-gray-900/50 backdrop-blur-sm rounded-xl border-2 transition-all
        ${colorClasses[section.color as keyof typeof colorClasses]}
        ${highlight ? 'ring-2 ring-yellow-500/20' : ''}
        ${className}
        relative group
      `}
    >
      {/* Section Header */}
      <div className="flex items-center justify-between p-4 border-b border-gray-800 relative z-10">
        <div className="flex items-center gap-2">
          <span className="text-2xl">{section.icon}</span>
          <h3 className="text-sm font-semibold text-white">{section.title}</h3>
        </div>
        <div className="flex items-center gap-1">
          <button
            onClick={() => onAISuggest(section.id)}
            disabled={loadingAI}
            className="p-1.5 hover:bg-gray-700 rounded-lg transition-colors group/ai relative z-20"
            title="Get AI suggestion"
          >
            {loadingAI ? (
              <motion.div
                className="w-4 h-4 border-2 border-purple-500 border-t-transparent rounded-full"
                animate={{ rotate: 360 }}
                transition={{ duration: 1, repeat: Infinity, ease: "linear" }}
              />
            ) : (
              <svg className="w-4 h-4 text-purple-400 group-hover/ai:text-purple-300" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M13 10V3L4 14h7v7l9-11h-7z" />
              </svg>
            )}
          </button>
          <button
            onClick={() => setEditing(isEditing ? null : section.id)}
            className="p-1.5 hover:bg-gray-700 rounded-lg transition-colors relative z-20"
          >
            <svg className="w-4 h-4 text-gray-400" fill="none" stroke="currentColor" viewBox="0 0 24 24">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2}
                d={isEditing ? "M5 13l4 4L19 7" : "M11 5H6a2 2 0 00-2 2v11a2 2 0 002 2h11a2 2 0 002-2v-5m-1.414-9.414a2 2 0 112.828 2.828L11.828 15H9v-2.828l8.586-8.586z"} />
            </svg>
          </button>
        </div>
      </div>

      {/* Content Area */}
      <div className="p-4">
        {isEditing ? (
          <textarea
            value={value}
            onChange={(e) => onChange(section.id, e.target.value)}
            placeholder={section.placeholder}
            className="w-full h-32 px-3 py-2 bg-gray-800 border border-gray-700 rounded-lg text-white placeholder-gray-500 focus:border-blue-500 focus:outline-none resize-none"
            autoFocus
          />
        ) : (
          <div className="min-h-[100px]">
            {value ? (
              <p className="text-sm text-gray-300 whitespace-pre-wrap">{value}</p>
            ) : (
              <p className="text-sm text-gray-600 italic">Click edit to add content...</p>
            )}
          </div>
        )}

        {/* AI Suggestion */}
        <AnimatePresence>
          {aiSuggestion && (
            <motion.div
              initial={{ opacity: 0, height: 0 }}
              animate={{ opacity: 1, height: 'auto' }}
              exit={{ opacity: 0, height: 0 }}
              className="mt-3 p-3 bg-purple-900/20 border border-purple-600/30 rounded-lg"
            >
              <div className="flex items-start gap-2">
                <span className="text-purple-400">💡</span>
                <div className="flex-1">
                  <p className="text-xs text-purple-300 font-medium mb-1">AI Suggestion:</p>
                  <p className="text-xs text-gray-400">{aiSuggestion}</p>
                  <button
                    onClick={() => onChange(section.id, aiSuggestion)}
                    className="mt-2 text-xs text-purple-400 hover:text-purple-300 underline"
                  >
                    Apply suggestion
                  </button>
                </div>
              </div>
            </motion.div>
          )}
        </AnimatePresence>

        {/* Tips on Hover */}
        <div className="mt-3 opacity-0 group-hover:opacity-100 transition-opacity">
          <div className="flex flex-wrap gap-1">
            {section.tips.map((tip: string, index: number) => (
              <span key={index} className="text-xs px-2 py-1 bg-gray-800 rounded text-gray-500">
                {tip}
              </span>
            ))}
          </div>
        </div>
      </div>
    </motion.div>
  );
};

export default BusinessModelCanvasRedesigned;