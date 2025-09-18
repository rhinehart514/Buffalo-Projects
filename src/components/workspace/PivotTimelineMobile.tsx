import React, { useState } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import { Pivot } from '../../types';

interface PivotTimelineMobileProps {
  pivots: Pivot[];
  onPivotClick?: (pivot: Pivot) => void;
}

const PivotTimelineMobile: React.FC<PivotTimelineMobileProps> = ({ pivots = [], onPivotClick }) => {
  const [selectedPivot, setSelectedPivot] = useState<Pivot | null>(null);
  const [viewMode, setViewMode] = useState<'cards' | 'timeline'>('cards');

  const getMagnitudeColor = (magnitude: string) => {
    switch (magnitude) {
      case 'minor':
        return 'bg-yellow-100 text-yellow-700 border-yellow-300';
      case 'major':
        return 'bg-orange-100 text-orange-700 border-orange-300';
      case 'complete':
        return 'bg-red-100 text-red-700 border-red-300';
      default:
        return 'bg-gray-100 text-gray-700 border-gray-300';
    }
  };

  const getFieldIcon = (field: string) => {
    const icons: Record<string, string> = {
      valuePropositions: '💎',
      customerSegments: '👥',
      channels: '📢',
      customerRelationships: '🤝',
      revenueStreams: '💰',
      keyResources: '🔧',
      keyActivities: '⚡',
      keyPartners: '🤜🤛',
      costStructure: '📊'
    };
    return icons[field] || '📝';
  };

  const formatDate = (dateString: string) => {
    const date = new Date(dateString);
    const today = new Date();
    const diffTime = Math.abs(today.getTime() - date.getTime());
    const diffDays = Math.ceil(diffTime / (1000 * 60 * 60 * 24));

    if (diffDays === 0) {return 'Today';}
    if (diffDays === 1) {return 'Yesterday';}
    if (diffDays < 7) {return `${diffDays} days ago`;}
    if (diffDays < 30) {return `${Math.floor(diffDays / 7)} weeks ago`;}
    return date.toLocaleDateString();
  };

  const handlePivotClick = (pivot: Pivot) => {
    setSelectedPivot(pivot);
    onPivotClick?.(pivot);
  };

  // Cards View for mobile
  const CardsView = () => (
    <div className="space-y-3 p-4 pb-20">
      {pivots.length === 0 ? (
        <div className="text-center py-12">
          <div className="text-5xl mb-3">🎯</div>
          <h3 className="text-lg font-medium text-gray-800 mb-2">No pivots yet</h3>
          <p className="text-sm text-gray-500">
            Pivots will appear here as you make changes to your business model
          </p>
        </div>
      ) : (
        pivots.map((pivot, index) => (
          <motion.div
            key={pivot.id}
            initial={{ opacity: 0, y: 20 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ delay: index * 0.1 }}
            whileTap={{ scale: 0.98 }}
            onClick={() => handlePivotClick(pivot)}
            className="bg-white rounded-lg p-4 border border-gray-200 shadow-sm cursor-pointer hover:shadow-md transition-shadow"
          >
            {/* Pivot Header */}
            <div className="flex items-start justify-between mb-3">
              <div className="flex items-center gap-2">
                <span className={`
                  px-2 py-1 text-xs font-medium rounded-full border
                  ${getMagnitudeColor(pivot.magnitude)}
                `}>
                  {pivot.magnitude} pivot
                </span>
                <span className="text-xs text-gray-500">{formatDate(pivot.date)}</span>
              </div>
              {pivot.impactScore && (
                <div className="text-right">
                  <div className="text-xs text-gray-500">Impact</div>
                  <div className="text-lg font-semibold text-gray-800">{pivot.impactScore}</div>
                </div>
              )}
            </div>

            {/* Changed Fields */}
            <div className="flex flex-wrap gap-2 mb-3">
              {pivot.fields.slice(0, 3).map((field) => (
                <span key={field} className="inline-flex items-center gap-1">
                  <span className="text-sm">{getFieldIcon(field)}</span>
                  <span className="text-xs text-gray-600">{field.replace(/([A-Z])/g, ' $1').trim()}</span>
                </span>
              ))}
              {pivot.fields.length > 3 && (
                <span className="text-xs text-gray-500">+{pivot.fields.length - 3} more</span>
              )}
            </div>

            {/* Notes or AI Analysis */}
            {(pivot.userNotes || pivot.aiAnalysis) && (
              <div className="pt-3 border-t border-gray-100">
                <p className="text-sm text-gray-600 line-clamp-2">
                  {pivot.userNotes || pivot.aiAnalysis}
                </p>
              </div>
            )}
          </motion.div>
        ))
      )}
    </div>
  );

  // Timeline View for mobile
  const TimelineView = () => (
    <div className="p-4 pb-20">
      {pivots.length === 0 ? (
        <CardsView />
      ) : (
        <div className="relative">
          {/* Timeline line */}
          <div className="absolute left-4 top-0 bottom-0 w-0.5 bg-gray-300" />

          {pivots.map((pivot, index) => (
            <motion.div
              key={pivot.id}
              initial={{ opacity: 0, x: -20 }}
              animate={{ opacity: 1, x: 0 }}
              transition={{ delay: index * 0.1 }}
              className="relative flex items-start mb-6"
            >
              {/* Timeline node */}
              <div className={`
                absolute left-2 w-4 h-4 rounded-full border-2 bg-white
                ${pivot.magnitude === 'complete' ? 'border-red-500' :
                  pivot.magnitude === 'major' ? 'border-orange-500' :
                  'border-yellow-500'}
              `} />

              {/* Content */}
              <div
                className="ml-10 flex-1"
                onClick={() => handlePivotClick(pivot)}
              >
                <div className="bg-white rounded-lg p-3 border border-gray-200 cursor-pointer hover:shadow-sm transition-shadow">
                  <div className="flex items-center justify-between mb-2">
                    <span className={`
                      px-2 py-0.5 text-xs font-medium rounded-full border
                      ${getMagnitudeColor(pivot.magnitude)}
                    `}>
                      {pivot.magnitude}
                    </span>
                    <span className="text-xs text-gray-500">{formatDate(pivot.date)}</span>
                  </div>

                  <div className="flex flex-wrap gap-1">
                    {pivot.fields.map((field) => (
                      <span key={field} className="text-sm">
                        {getFieldIcon(field)}
                      </span>
                    ))}
                  </div>

                  {pivot.userNotes && (
                    <p className="text-xs text-gray-600 mt-2 line-clamp-1">
                      {pivot.userNotes}
                    </p>
                  )}
                </div>
              </div>
            </motion.div>
          ))}
        </div>
      )}
    </div>
  );

  return (
    <div className="h-screen bg-gray-50 flex flex-col">
      {/* Header */}
      <div className="bg-white border-b px-4 py-3">
        <div className="flex items-center justify-between">
          <div>
            <h1 className="font-semibold text-gray-800">Pivot Timeline</h1>
            <p className="text-xs text-gray-500 mt-1">
              {pivots.length} pivot{pivots.length !== 1 ? 's' : ''} tracked
            </p>
          </div>

          {/* View Toggle */}
          <div className="flex gap-1 bg-gray-100 rounded-lg p-1">
            <button
              onClick={() => setViewMode('cards')}
              className={`
                px-3 py-1 rounded text-xs font-medium transition-all
                ${viewMode === 'cards'
                  ? 'bg-white text-gray-800 shadow-sm'
                  : 'text-gray-500'
                }
              `}
            >
              Cards
            </button>
            <button
              onClick={() => setViewMode('timeline')}
              className={`
                px-3 py-1 rounded text-xs font-medium transition-all
                ${viewMode === 'timeline'
                  ? 'bg-white text-gray-800 shadow-sm'
                  : 'text-gray-500'
                }
              `}
            >
              Timeline
            </button>
          </div>
        </div>
      </div>

      {/* Content */}
      <div className="flex-1 overflow-y-auto">
        <AnimatePresence mode="wait">
          {viewMode === 'cards' ? <CardsView /> : <TimelineView />}
        </AnimatePresence>
      </div>

      {/* Pivot Detail Modal */}
      <AnimatePresence>
        {selectedPivot && (
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            className="fixed inset-0 bg-black/50 z-50 flex items-end"
            onClick={() => setSelectedPivot(null)}
          >
            <motion.div
              initial={{ y: '100%' }}
              animate={{ y: 0 }}
              exit={{ y: '100%' }}
              transition={{ type: 'spring', damping: 25, stiffness: 300 }}
              className="bg-white rounded-t-2xl w-full max-h-[80vh] overflow-hidden"
              onClick={(e) => e.stopPropagation()}
            >
              {/* Handle */}
              <div className="p-4 border-b">
                <div className="w-12 h-1 bg-gray-300 rounded-full mx-auto mb-4" />
                <div className="flex items-center justify-between">
                  <h2 className="text-lg font-semibold">Pivot Details</h2>
                  <button
                    onClick={() => setSelectedPivot(null)}
                    className="text-gray-500 hover:text-gray-700"
                  >
                    <svg className="w-6 h-6" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                      <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M6 18L18 6M6 6l12 12" />
                    </svg>
                  </button>
                </div>
              </div>

              {/* Content */}
              <div className="p-4 overflow-y-auto">
                {/* Metadata */}
                <div className="flex items-center justify-between mb-4">
                  <span className={`
                    px-3 py-1 text-sm font-medium rounded-full border
                    ${getMagnitudeColor(selectedPivot.magnitude)}
                  `}>
                    {selectedPivot.magnitude} pivot
                  </span>
                  <span className="text-sm text-gray-500">{formatDate(selectedPivot.date)}</span>
                </div>

                {/* Impact Score */}
                {selectedPivot.impactScore && (
                  <div className="mb-4">
                    <div className="flex items-center justify-between mb-2">
                      <span className="text-sm font-medium text-gray-700">Impact Score</span>
                      <span className="text-2xl font-bold text-gray-800">{selectedPivot.impactScore}/100</span>
                    </div>
                    <div className="w-full bg-gray-200 rounded-full h-2">
                      <motion.div
                        className="bg-gradient-to-r from-yellow-400 to-red-500 h-2 rounded-full"
                        initial={{ width: 0 }}
                        animate={{ width: `${selectedPivot.impactScore}%` }}
                        transition={{ duration: 0.5, ease: 'easeOut' }}
                      />
                    </div>
                  </div>
                )}

                {/* Changed Fields */}
                <div className="mb-4">
                  <h3 className="text-sm font-medium text-gray-700 mb-2">Changed Fields</h3>
                  <div className="flex flex-wrap gap-2">
                    {selectedPivot.fields.map((field) => (
                      <span key={field} className="inline-flex items-center gap-1 bg-gray-100 px-2 py-1 rounded-lg">
                        <span>{getFieldIcon(field)}</span>
                        <span className="text-sm text-gray-700">
                          {field.replace(/([A-Z])/g, ' $1').trim()}
                        </span>
                      </span>
                    ))}
                  </div>
                </div>

                {/* User Notes */}
                {selectedPivot.userNotes && (
                  <div className="mb-4">
                    <h3 className="text-sm font-medium text-gray-700 mb-2">Your Notes</h3>
                    <p className="text-sm text-gray-600">{selectedPivot.userNotes}</p>
                  </div>
                )}

                {/* AI Analysis */}
                {selectedPivot.aiAnalysis && (
                  <div className="mb-4">
                    <h3 className="text-sm font-medium text-gray-700 mb-2">AI Analysis</h3>
                    <div className="bg-blue-50 rounded-lg p-3">
                      <p className="text-sm text-gray-700">{selectedPivot.aiAnalysis}</p>
                    </div>
                  </div>
                )}
              </div>
            </motion.div>
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
};

export default PivotTimelineMobile;