import React, { useState, useRef } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import { CanvasState, Workspace } from '../../types';
import FreeAIService from '../../services/aiService';
import { logger } from '../../utils/logger';

interface MobileCanvasProps {
  projectCode: string;
  initialData?: CanvasState;
  onStateChange: (newState: CanvasState) => void;
  workspaceContext?: Workspace;
}

const BusinessModelCanvasMobile: React.FC<MobileCanvasProps> = ({
  initialData = {} as CanvasState,
  onStateChange,
  workspaceContext
}) => {
  const [canvasData, setCanvasData] = useState<CanvasState>(initialData);
  const [activeSection, setActiveSection] = useState<keyof CanvasState | null>(null);
  const [viewMode, setViewMode] = useState<'list' | 'grid' | 'focus'>('list');
  const [suggestions, setSuggestions] = useState<string[]>([]);
  const [saveStatus, setSaveStatus] = useState<'saved' | 'saving' | null>(null);

  // Touch gesture handling
  const [touchStart, setTouchStart] = useState<{ x: number; y: number } | null>(null);
  const containerRef = useRef<HTMLDivElement>(null);

  // Canvas sections optimized for mobile
  const sections: Array<{
    id: keyof CanvasState;
    title: string;
    icon: string;
    color: string;
    placeholder: string;
    order: number;
  }> = [
    {
      id: 'valuePropositions',
      title: 'Value Propositions',
      icon: '💎',
      color: 'bg-blue-500',
      placeholder: 'What value do you deliver?',
      order: 1
    },
    {
      id: 'customerSegments',
      title: 'Customer Segments',
      icon: '👥',
      color: 'bg-green-500',
      placeholder: 'Who are your customers?',
      order: 2
    },
    {
      id: 'channels',
      title: 'Channels',
      icon: '📢',
      color: 'bg-purple-500',
      placeholder: 'How do you reach them?',
      order: 3
    },
    {
      id: 'customerRelationships',
      title: 'Customer Relationships',
      icon: '🤝',
      color: 'bg-pink-500',
      placeholder: 'How do you interact?',
      order: 4
    },
    {
      id: 'revenueStreams',
      title: 'Revenue Streams',
      icon: '💰',
      color: 'bg-yellow-500',
      placeholder: 'How do you make money?',
      order: 5
    },
    {
      id: 'keyResources',
      title: 'Key Resources',
      icon: '🔧',
      color: 'bg-indigo-500',
      placeholder: 'What do you need?',
      order: 6
    },
    {
      id: 'keyActivities',
      title: 'Key Activities',
      icon: '⚡',
      color: 'bg-red-500',
      placeholder: 'What do you do?',
      order: 7
    },
    {
      id: 'keyPartners',
      title: 'Key Partners',
      icon: '🤜🤛',
      color: 'bg-teal-500',
      placeholder: 'Who helps you?',
      order: 8
    },
    {
      id: 'costStructure',
      title: 'Cost Structure',
      icon: '📊',
      color: 'bg-gray-500',
      placeholder: 'What are your costs?',
      order: 9
    }
  ];

  // Handle touch gestures for navigation
  const handleTouchStart = (e: React.TouchEvent) => {
    setTouchStart({
      x: e.touches[0].clientX,
      y: e.touches[0].clientY
    });
  };

  const handleTouchEnd = (e: React.TouchEvent) => {
    if (!touchStart) {return;}

    const touchEnd = {
      x: e.changedTouches[0].clientX,
      y: e.changedTouches[0].clientY
    };

    const deltaX = touchEnd.x - touchStart.x;
    const deltaY = touchEnd.y - touchStart.y;

    // Horizontal swipe detection
    if (Math.abs(deltaX) > Math.abs(deltaY) && Math.abs(deltaX) > 50) {
      if (deltaX > 0) {
        // Swipe right - previous section
        navigateSection('prev');
      } else {
        // Swipe left - next section
        navigateSection('next');
      }
    }

    setTouchStart(null);
  };

  const navigateSection = (direction: 'prev' | 'next') => {
    if (!activeSection) {
      setActiveSection(sections[0].id);
      return;
    }

    const currentIndex = sections.findIndex(s => s.id === activeSection);
    let newIndex;

    if (direction === 'next') {
      newIndex = Math.min(currentIndex + 1, sections.length - 1);
    } else {
      newIndex = Math.max(currentIndex - 1, 0);
    }

    setActiveSection(sections[newIndex].id);
  };

  const handleSectionUpdate = (sectionId: keyof CanvasState, value: string) => {
    const newData = { ...canvasData, [sectionId]: value };
    setCanvasData(newData);

    // Show save status
    setSaveStatus('saving');

    // Debounced save
    setTimeout(() => {
      onStateChange(newData);
      setSaveStatus('saved');
      setTimeout(() => setSaveStatus(null), 2000);
    }, 500);
  };

  const loadAISuggestions = async (sectionId: keyof CanvasState) => {
    try {
      const response = await FreeAIService.getBMCSuggestions(
        sectionId,
        canvasData[sectionId] || '',
        canvasData,
        'student',
        workspaceContext
      );
      setSuggestions(response.suggestions);
    } catch (error) {
      logger.error('Error loading suggestions:', error);
    }
  };

  const getCompletionPercentage = () => {
    const completed = Object.values(canvasData).filter((value: string) =>
      value && value.trim().length > 0
    ).length;
    return Math.round((completed / 9) * 100);
  };

  // List View Component
  const ListView = () => (
    <div className="space-y-3 pb-20 px-4">
      {sections.map((section) => {
        const value = canvasData[section.id] || '';
        const hasContent = value.length > 0;

        return (
          <motion.div
            key={section.id}
            whileTap={{ scale: 0.98 }}
            onClick={() => {
              setActiveSection(section.id);
              setViewMode('focus');
            }}
            className={`
              p-4 rounded-xl border-2 transition-all cursor-pointer
              ${hasContent
                ? 'bg-white border-gray-200 shadow-sm'
                : 'bg-gray-50 border-gray-200 border-dashed'
              }
            `}
          >
            <div className="flex items-center justify-between mb-2">
              <div className="flex items-center gap-2">
                <span className="text-2xl">{section.icon}</span>
                <h3 className="font-semibold text-gray-800">{section.title}</h3>
              </div>
              {hasContent && (
                <span className="text-xs bg-green-100 text-green-600 px-2 py-1 rounded-full">
                  ✓ Filled
                </span>
              )}
            </div>

            {hasContent ? (
              <p className="text-sm text-gray-600 line-clamp-2">{value}</p>
            ) : (
              <p className="text-sm text-gray-400 italic">{section.placeholder}</p>
            )}
          </motion.div>
        );
      })}
    </div>
  );

  // Focus View Component (Single Section Edit)
  const FocusView = () => {
    if (!activeSection) {return <ListView />;}

    const section = sections.find(s => s.id === activeSection);
    if (!section) {return null;}

    const value = canvasData[activeSection] || '';

    return (
      <div className="h-full flex flex-col">
        {/* Header with navigation */}
        <div className="flex items-center justify-between p-4 border-b bg-white sticky top-0 z-10">
          <button
            onClick={() => navigateSection('prev')}
            className="p-2 rounded-lg bg-gray-100 active:bg-gray-200 transition-colors"
            disabled={sections[0].id === activeSection}
          >
            <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M15 19l-7-7 7-7" />
            </svg>
          </button>

          <div className="text-center">
            <span className="text-2xl">{section.icon}</span>
            <h2 className="font-semibold text-lg">{section.title}</h2>
          </div>

          <button
            onClick={() => navigateSection('next')}
            className="p-2 rounded-lg bg-gray-100 active:bg-gray-200 transition-colors"
            disabled={sections[sections.length - 1].id === activeSection}
          >
            <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M9 5l7 7-7 7" />
            </svg>
          </button>
        </div>

        {/* Edit area */}
        <div className="flex-1 p-4">
          <textarea
            value={value}
            onChange={(e) => handleSectionUpdate(activeSection, e.target.value)}
            placeholder={section.placeholder}
            className="w-full h-40 p-3 border rounded-lg resize-none focus:ring-2 focus:ring-blue-500 focus:border-transparent outline-none"
            autoFocus
          />

          {/* AI Suggestions */}
          {suggestions.length > 0 && (
            <div className="mt-4 space-y-2">
              <h4 className="text-sm font-medium text-gray-600">AI Suggestions:</h4>
              {suggestions.map((suggestion, index) => (
                <motion.button
                  key={index}
                  whileTap={{ scale: 0.95 }}
                  onClick={() => {
                    const newValue = value ? `${value}\n• ${suggestion}` : `• ${suggestion}`;
                    handleSectionUpdate(activeSection, newValue);
                  }}
                  className="w-full text-left p-3 bg-blue-50 rounded-lg text-sm hover:bg-blue-100 transition-colors"
                >
                  <span className="text-blue-600">+</span> {suggestion}
                </motion.button>
              ))}
            </div>
          )}

          <button
            onClick={() => loadAISuggestions(activeSection)}
            className="mt-4 w-full py-2 bg-blue-500 text-white rounded-lg font-medium active:bg-blue-600 transition-colors"
          >
            Get AI Suggestions
          </button>
        </div>

        {/* Progress indicator */}
        <div className="p-4 border-t bg-gray-50">
          <div className="flex justify-between items-center mb-2">
            <span className="text-xs text-gray-500">Section Progress</span>
            <span className="text-xs text-gray-500">
              {sections.findIndex(s => s.id === activeSection) + 1} / {sections.length}
            </span>
          </div>
          <div className="w-full bg-gray-200 rounded-full h-2">
            <div
              className="bg-blue-500 h-2 rounded-full transition-all duration-300"
              style={{
                width: `${((sections.findIndex(s => s.id === activeSection) + 1) / sections.length) * 100}%`
              }}
            />
          </div>
        </div>
      </div>
    );
  };

  // Grid View (Overview)
  const GridView = () => (
    <div className="grid grid-cols-2 gap-2 p-2 pb-20">
      {sections.map((section) => {
        const value = canvasData[section.id] || '';
        const hasContent = value.length > 0;

        return (
          <motion.button
            key={section.id}
            whileTap={{ scale: 0.95 }}
            onClick={() => {
              setActiveSection(section.id);
              setViewMode('focus');
            }}
            className={`
              p-3 rounded-lg border text-left relative
              ${hasContent ? 'bg-white border-gray-200' : 'bg-gray-50 border-gray-200 border-dashed'}
            `}
          >
            <div className="text-xl mb-1">{section.icon}</div>
            <h4 className="text-xs font-medium text-gray-700 mb-1">{section.title}</h4>
            {hasContent && (
              <div className="absolute top-2 right-2 w-2 h-2 bg-green-500 rounded-full" />
            )}
            <p className="text-xs text-gray-500 line-clamp-2">
              {value || section.placeholder}
            </p>
          </motion.button>
        );
      })}
    </div>
  );

  return (
    <div
      ref={containerRef}
      className="h-screen bg-gray-50 overflow-hidden flex flex-col transition-all"
      onTouchStart={handleTouchStart}
      onTouchEnd={handleTouchEnd}
    >
      {/* Top Navigation Bar */}
      <div className="bg-white border-b px-4 py-3 flex items-center justify-between">
        <div>
          <h1 className="font-semibold text-gray-800">Business Model Canvas</h1>
          <div className="flex items-center gap-2 mt-1">
            <div className="text-xs text-gray-500">Progress: {getCompletionPercentage()}%</div>
            {saveStatus && (
              <span className={`text-xs ${saveStatus === 'saved' ? 'text-green-600' : 'text-blue-600'}`}>
                {saveStatus === 'saved' ? '✓ Saved' : 'Saving...'}
              </span>
            )}
          </div>
        </div>

        {/* View Mode Switcher */}
        <div className="flex gap-1 bg-gray-100 rounded-lg p-1">
          {(['list', 'grid', 'focus'] as const).map((mode) => (
            <button
              key={mode}
              onClick={() => setViewMode(mode)}
              className={`
                px-3 py-1 rounded text-xs font-medium transition-all capitalize
                ${viewMode === mode
                  ? 'bg-white text-gray-800 shadow-sm'
                  : 'text-gray-500'
                }
              `}
            >
              {mode}
            </button>
          ))}
        </div>
      </div>

      {/* Main Content Area */}
      <div className="flex-1 overflow-y-auto">
        <AnimatePresence mode="wait">
          {viewMode === 'list' && <ListView />}
          {viewMode === 'grid' && <GridView />}
          {viewMode === 'focus' && <FocusView />}
        </AnimatePresence>
      </div>

      {/* Bottom Action Bar (when in list/grid view) */}
      {viewMode !== 'focus' && (
        <div className="bg-white border-t p-4 flex gap-2">
          <button
            onClick={() => {
              setActiveSection('valuePropositions');
              setViewMode('focus');
            }}
            className="flex-1 py-3 bg-blue-500 text-white rounded-lg font-medium active:bg-blue-600 transition-colors"
          >
            Start Filling Canvas
          </button>
          <button
            onClick={() => setViewMode(viewMode === 'list' ? 'grid' : 'list')}
            className="px-4 py-3 bg-gray-100 rounded-lg active:bg-gray-200 transition-colors"
          >
            {viewMode === 'list' ? (
              <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M4 6a2 2 0 012-2h2a2 2 0 012 2v2a2 2 0 01-2 2H6a2 2 0 01-2-2V6zM14 6a2 2 0 012-2h2a2 2 0 012 2v2a2 2 0 01-2 2h-2a2 2 0 01-2-2V6zM4 16a2 2 0 012-2h2a2 2 0 012 2v2a2 2 0 01-2 2H6a2 2 0 01-2-2v-2zM14 16a2 2 0 012-2h2a2 2 0 012 2v2a2 2 0 01-2 2h-2a2 2 0 01-2-2v-2z" />
              </svg>
            ) : (
              <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M4 6h16M4 12h16M4 18h16" />
              </svg>
            )}
          </button>
        </div>
      )}

      {/* Back to List (when in focus view) */}
      {viewMode === 'focus' && (
        <div className="bg-white border-t p-4">
          <button
            onClick={() => setViewMode('list')}
            className="w-full py-3 bg-gray-100 rounded-lg font-medium active:bg-gray-200 transition-colors"
          >
            Back to Overview
          </button>
        </div>
      )}
    </div>
  );
};

export default BusinessModelCanvasMobile;