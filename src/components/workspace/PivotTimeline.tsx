import React, { useState, useEffect } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import { Pivot, Workspace } from '../../types';
import PivotDetectionService from '../../services/pivotDetectionService';
import { format } from 'date-fns';
import { logger } from '../../utils/logger';

interface PivotTimelineProps {
  workspace: Workspace;
  onPivotClick?: (pivot: Pivot) => void;
  className?: string;
}

interface PivotNode {
  pivot: Pivot;
  position: { x: number; y: number };
  connections: string[];
  analysis?: string;
  impactScore?: number;
}

const PivotTimeline: React.FC<PivotTimelineProps> = ({
  workspace,
  onPivotClick,
  className = ''
}) => {
  const [pivotNodes, setPivotNodes] = useState<PivotNode[]>([]);
  const [selectedPivot, setSelectedPivot] = useState<Pivot | null>(null);
  const [viewMode, setViewMode] = useState<'timeline' | 'graph' | 'list'>('timeline');
  const [loading, setLoading] = useState(false);
  const [pivotAnalyses, setPivotAnalyses] = useState<Map<string, any>>(new Map());

  useEffect(() => {
    loadPivotData();
  }, [workspace.pivots]);

  const loadPivotData = async () => {
    setLoading(true);
    try {
      // Get all pivots with analysis
      const analyses = await PivotDetectionService.getAllPivotsWithAnalysis(workspace);

      // Create pivot nodes for visualization
      const nodes: PivotNode[] = workspace.pivots.map((pivot, index) => {
        const analysis = analyses.find(a => a.pivot.id === pivot.id);

        return {
          pivot,
          position: calculateNodePosition(index, workspace.pivots.length, viewMode),
          connections: getNodeConnections(pivot, workspace.pivots),
          analysis: analysis?.aiAnalysis,
          impactScore: analysis?.impactScore
        };
      });

      setPivotNodes(nodes);

      // Store analyses for detailed view
      const analysisMap = new Map();
      analyses.forEach(a => analysisMap.set(a.pivot.id, a));
      setPivotAnalyses(analysisMap);
    } catch (error) {
      logger.error('Error loading pivot data:', error);
    } finally {
      setLoading(false);
    }
  };

  const calculateNodePosition = (
    index: number,
    total: number,
    mode: string
  ): { x: number; y: number } => {
    if (mode === 'timeline') {
      // Linear timeline layout
      const spacing = 800 / Math.max(total - 1, 1);
      return { x: index * spacing, y: 200 };
    } else if (mode === 'graph') {
      // Circular/force-directed layout
      const angle = (index / total) * 2 * Math.PI;
      const radius = 150;
      return {
        x: 400 + radius * Math.cos(angle),
        y: 200 + radius * Math.sin(angle)
      };
    } else {
      // List view positions
      return { x: 50, y: 100 + index * 120 };
    }
  };

  const getNodeConnections = (pivot: Pivot, allPivots: Pivot[]): string[] => {
    // Find related pivots (those that share modified fields)
    const connections: string[] = [];
    const pivotFields = new Set(pivot.fields);

    allPivots.forEach(otherPivot => {
      if (otherPivot.id !== pivot.id) {
        const hasSharedFields = otherPivot.fields.some(field => pivotFields.has(field));
        if (hasSharedFields) {
          connections.push(otherPivot.id);
        }
      }
    });

    return connections;
  };

  const getMagnitudeColor = (magnitude: string): string => {
    switch (magnitude) {
      case 'complete': return 'bg-red-500';
      case 'major': return 'bg-orange-500';
      case 'minor': return 'bg-yellow-500';
      default: return 'bg-gray-500';
    }
  };

  const getMagnitudeIcon = (magnitude: string): string => {
    switch (magnitude) {
      case 'complete': return '🔄';
      case 'major': return '⚡';
      case 'minor': return '📝';
      default: return '•';
    }
  };

  const getImpactColor = (score: number): string => {
    if (score >= 70) {return 'text-red-500';}
    if (score >= 40) {return 'text-orange-500';}
    return 'text-yellow-500';
  };

  const renderTimelineView = () => (
    <div className="relative w-full h-96 overflow-x-auto">
      {/* Timeline line */}
      <div className="absolute top-1/2 left-0 right-0 h-0.5 bg-zinc-700 transform -translate-y-1/2" />

      {/* Start node */}
      <motion.div
        className="absolute left-0 top-1/2 transform -translate-y-1/2 -translate-x-1/2"
        initial={{ scale: 0 }}
        animate={{ scale: 1 }}
        transition={{ delay: 0.1 }}
      >
        <div className="w-4 h-4 bg-green-500 rounded-full" />
        <div className="absolute top-6 left-1/2 transform -translate-x-1/2 text-xs text-gray-500 whitespace-nowrap">
          Project Start
        </div>
      </motion.div>

      {/* Pivot nodes */}
      <AnimatePresence>
        {pivotNodes.map((node, index) => (
          <motion.div
            key={node.pivot.id}
            className="absolute transform -translate-x-1/2 -translate-y-1/2"
            style={{ left: node.position.x, top: node.position.y }}
            initial={{ scale: 0, opacity: 0 }}
            animate={{ scale: 1, opacity: 1 }}
            exit={{ scale: 0, opacity: 0 }}
            transition={{ delay: index * 0.1 }}
            onClick={() => {
              setSelectedPivot(node.pivot);
              onPivotClick?.(node.pivot);
            }}
          >
            {/* Pivot node */}
            <motion.div
              className={`relative cursor-pointer group`}
              whileHover={{ scale: 1.2 }}
              whileTap={{ scale: 0.95 }}
            >
              {/* Impact ring */}
              {node.impactScore && (
                <motion.div
                  className={`absolute inset-0 rounded-full ${getMagnitudeColor(node.pivot.magnitude)} opacity-20`}
                  animate={{ scale: [1, 1.5, 1] }}
                  transition={{ duration: 2, repeat: Infinity }}
                  style={{
                    width: `${20 + (node.impactScore / 5)}px`,
                    height: `${20 + (node.impactScore / 5)}px`,
                    top: '50%',
                    left: '50%',
                    transform: 'translate(-50%, -50%)'
                  }}
                />
              )}

              {/* Main node */}
              <div className={`
                w-12 h-12 rounded-full flex items-center justify-center
                ${getMagnitudeColor(node.pivot.magnitude)} text-white text-lg
                shadow-lg hover:shadow-xl transition-all duration-200
                border-2 border-white dark:border-black
              `}>
                {getMagnitudeIcon(node.pivot.magnitude)}
              </div>

              {/* Hover tooltip */}
              <div className="absolute bottom-full mb-2 left-1/2 transform -translate-x-1/2 opacity-0 group-hover:opacity-100 transition-opacity pointer-events-none z-10">
                <div className="bg-black text-white px-3 py-2 rounded-lg text-xs whitespace-nowrap">
                  <div className="font-semibold">{node.pivot.magnitude} pivot</div>
                  <div className="text-gray-300">
                    {format(new Date(node.pivot.date), 'MMM d, yyyy')}
                  </div>
                  {node.impactScore && (
                    <div className={getImpactColor(node.impactScore)}>
                      Impact: {node.impactScore}%
                    </div>
                  )}
                </div>
                <div className="absolute top-full left-1/2 transform -translate-x-1/2 -mt-1">
                  <div className="border-4 border-transparent border-t-black" />
                </div>
              </div>
            </motion.div>

            {/* Date label */}
            <div className="absolute top-full mt-2 left-1/2 transform -translate-x-1/2 text-xs text-gray-500 whitespace-nowrap">
              {format(new Date(node.pivot.date), 'MMM d')}
            </div>

            {/* Field indicators */}
            <div className="absolute top-full mt-8 left-1/2 transform -translate-x-1/2 flex gap-1">
              {node.pivot.fields.slice(0, 3).map((field, i) => (
                <div
                  key={i}
                  className="w-2 h-2 bg-blue-500 rounded-full"
                  title={field}
                />
              ))}
              {node.pivot.fields.length > 3 && (
                <div className="text-xs text-gray-500">+{node.pivot.fields.length - 3}</div>
              )}
            </div>
          </motion.div>
        ))}
      </AnimatePresence>

      {/* Current state */}
      <motion.div
        className="absolute right-0 top-1/2 transform -translate-y-1/2 translate-x-1/2"
        initial={{ scale: 0 }}
        animate={{ scale: 1 }}
        transition={{ delay: 0.2 + pivotNodes.length * 0.1 }}
      >
        <div className="w-4 h-4 bg-blue-500 rounded-full animate-pulse" />
        <div className="absolute top-6 left-1/2 transform -translate-x-1/2 text-xs text-gray-500 whitespace-nowrap">
          Current
        </div>
      </motion.div>
    </div>
  );

  const renderGraphView = () => (
    <div className="relative w-full h-96">
      <svg className="absolute inset-0 w-full h-full">
        {/* Draw connections between related pivots */}
        {pivotNodes.map(node =>
          node.connections.map(targetId => {
            const target = pivotNodes.find(n => n.pivot.id === targetId);
            if (!target) {return null;}

            return (
              <motion.line
                key={`${node.pivot.id}-${targetId}`}
                x1={node.position.x}
                y1={node.position.y}
                x2={target.position.x}
                y2={target.position.y}
                stroke="#4B5563"
                strokeWidth="1"
                strokeDasharray="5,5"
                initial={{ pathLength: 0 }}
                animate={{ pathLength: 1 }}
                transition={{ duration: 1 }}
              />
            );
          })
        )}
      </svg>

      {/* Render pivot nodes */}
      {pivotNodes.map((node, index) => (
        <motion.div
          key={node.pivot.id}
          className="absolute transform -translate-x-1/2 -translate-y-1/2 cursor-pointer"
          style={{ left: node.position.x, top: node.position.y }}
          initial={{ scale: 0 }}
          animate={{ scale: 1 }}
          transition={{ delay: index * 0.1 }}
          onClick={() => setSelectedPivot(node.pivot)}
        >
          <motion.div
            className="relative group"
            whileHover={{ scale: 1.2 }}
            drag
            dragMomentum={false}
          >
            <div className={`
              w-16 h-16 rounded-full flex items-center justify-center
              ${getMagnitudeColor(node.pivot.magnitude)} text-white text-xl
              shadow-lg hover:shadow-xl transition-all duration-200
            `}>
              {getMagnitudeIcon(node.pivot.magnitude)}
            </div>

            <div className="absolute -bottom-6 left-1/2 transform -translate-x-1/2 text-xs text-gray-400 whitespace-nowrap">
              {format(new Date(node.pivot.date), 'MMM d')}
            </div>
          </motion.div>
        </motion.div>
      ))}
    </div>
  );

  const renderListView = () => (
    <div className="space-y-4 max-h-96 overflow-y-auto">
      {pivotNodes.map((node, index) => {
        return (
          <motion.div
            key={node.pivot.id}
            initial={{ x: -50, opacity: 0 }}
            animate={{ x: 0, opacity: 1 }}
            transition={{ delay: index * 0.1 }}
            className={`
              p-4 rounded-lg border cursor-pointer transition-all
              ${selectedPivot?.id === node.pivot.id
                ? 'border-blue-500 bg-blue-500/10'
                : 'border-zinc-700 hover:border-zinc-600 bg-zinc-900/50'
              }
            `}
            onClick={() => setSelectedPivot(node.pivot)}
          >
            <div className="flex items-start justify-between">
              <div className="flex-1">
                <div className="flex items-center gap-2 mb-2">
                  <span className="text-lg">{getMagnitudeIcon(node.pivot.magnitude)}</span>
                  <span className={`
                    px-2 py-1 rounded text-xs font-medium
                    ${node.pivot.magnitude === 'complete' ? 'bg-red-500/20 text-red-400' :
                      node.pivot.magnitude === 'major' ? 'bg-orange-500/20 text-orange-400' :
                      'bg-yellow-500/20 text-yellow-400'}
                  `}>
                    {node.pivot.magnitude} pivot
                  </span>
                  <span className="text-xs text-gray-500">
                    {format(new Date(node.pivot.date), 'MMM d, yyyy')}
                  </span>
                </div>

                <p className="text-sm text-gray-300 mb-2">
                  {node.pivot.userNotes || 'No description available'}
                </p>

                <div className="flex flex-wrap gap-2">
                  {node.pivot.fields.map((field, i) => (
                    <span
                      key={i}
                      className="px-2 py-1 bg-zinc-800 rounded text-xs text-gray-400"
                    >
                      {field.replace(/([A-Z])/g, ' $1').trim()}
                    </span>
                  ))}
                </div>

                {node.analysis && (
                  <div className="mt-3 p-3 bg-black/30 rounded text-xs text-gray-400">
                    <div className="flex items-center gap-2 mb-1">
                      <span>🤖</span>
                      <span className="font-medium">AI Analysis</span>
                    </div>
                    <p className="line-clamp-2">{node.analysis}</p>
                  </div>
                )}
              </div>

              {node.impactScore && (
                <div className="ml-4">
                  <div className={`text-2xl font-bold ${getImpactColor(node.impactScore)}`}>
                    {node.impactScore}
                  </div>
                  <div className="text-xs text-gray-500">Impact</div>
                </div>
              )}
            </div>
          </motion.div>
        );
      })}
    </div>
  );

  if (loading) {
    return (
      <div className={`flex items-center justify-center h-64 ${className}`}>
        <div className="text-center">
          <div className="animate-spin rounded-full h-12 w-12 border-b-2 border-blue-500 mx-auto mb-4" />
          <p className="text-gray-500">Analyzing pivot history...</p>
        </div>
      </div>
    );
  }

  if (pivotNodes.length === 0) {
    return (
      <div className={`p-8 text-center ${className}`}>
        <div className="text-4xl mb-4">📊</div>
        <h3 className="text-lg font-semibold text-gray-300 mb-2">No Pivots Yet</h3>
        <p className="text-sm text-gray-500">
          As you make significant changes to your business model, they'll appear here as pivots.
        </p>
      </div>
    );
  }

  return (
    <div className={`${className}`}>
      {/* Header */}
      <div className="flex items-center justify-between mb-6">
        <div>
          <h2 className="text-xl font-semibold text-white">Pivot Timeline</h2>
          <p className="text-sm text-gray-500">
            {pivotNodes.length} pivot{pivotNodes.length !== 1 ? 's' : ''} tracked
          </p>
        </div>

        {/* View mode selector */}
        <div className="flex gap-2">
          {(['timeline', 'graph', 'list'] as const).map(mode => (
            <button
              key={mode}
              onClick={() => setViewMode(mode)}
              className={`
                px-3 py-1 rounded text-sm transition-colors
                ${viewMode === mode
                  ? 'bg-blue-500 text-white'
                  : 'bg-zinc-800 text-gray-400 hover:text-white'
                }
              `}
            >
              {mode.charAt(0).toUpperCase() + mode.slice(1)}
            </button>
          ))}
        </div>
      </div>

      {/* Visualization */}
      <div className="bg-zinc-900/50 rounded-lg p-6">
        {viewMode === 'timeline' && renderTimelineView()}
        {viewMode === 'graph' && renderGraphView()}
        {viewMode === 'list' && renderListView()}
      </div>

      {/* Selected pivot details */}
      <AnimatePresence>
        {selectedPivot && (
          <motion.div
            initial={{ opacity: 0, y: 20 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: 20 }}
            className="mt-6 p-6 bg-zinc-900 rounded-lg border border-zinc-700"
          >
            <div className="flex items-start justify-between mb-4">
              <div>
                <h3 className="text-lg font-semibold text-white">Pivot Details</h3>
                <p className="text-sm text-gray-500">
                  {format(new Date(selectedPivot.date), 'MMMM d, yyyy')}
                </p>
              </div>
              <button
                onClick={() => setSelectedPivot(null)}
                className="text-gray-500 hover:text-white"
              >
                ✕
              </button>
            </div>

            <div className="space-y-4">
              {selectedPivot.userNotes && (
                <div>
                  <h4 className="text-sm font-medium text-gray-400 mb-1">Description</h4>
                  <p className="text-white">{selectedPivot.userNotes}</p>
                </div>
              )}

              {selectedPivot.aiAnalysis && (
                <div>
                  <h4 className="text-sm font-medium text-gray-400 mb-1">AI Analysis</h4>
                  <p className="text-gray-300">{selectedPivot.aiAnalysis}</p>
                </div>
              )}

              <div>
                <h4 className="text-sm font-medium text-gray-400 mb-2">Changed Fields</h4>
                <div className="flex flex-wrap gap-2">
                  {selectedPivot.fields.map((field, i) => (
                    <span
                      key={i}
                      className="px-3 py-1 bg-blue-500/20 text-blue-400 rounded text-sm"
                    >
                      {field.replace(/([A-Z])/g, ' $1').trim()}
                    </span>
                  ))}
                </div>
              </div>

              {pivotAnalyses.get(selectedPivot.id)?.recommendations && (
                <div>
                  <h4 className="text-sm font-medium text-gray-400 mb-2">Recommendations</h4>
                  <ul className="space-y-2">
                    {pivotAnalyses.get(selectedPivot.id).recommendations.map((rec: string, i: number) => (
                      <li key={i} className="flex items-start gap-2 text-sm text-gray-300">
                        <span className="text-blue-400 mt-0.5">→</span>
                        <span>{rec}</span>
                      </li>
                    ))}
                  </ul>
                </div>
              )}
            </div>
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
};

export default PivotTimeline;