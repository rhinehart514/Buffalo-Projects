import { Workspace, CanvasState } from '../../types';
import { Card } from '../ui/Card';
import { Button } from '../ui/Button';
import { motion } from 'framer-motion';

interface CanvasPreviewProps {
  workspace: Workspace;
  compact?: boolean;
  onExpand?: () => void;
}

const CanvasPreview = ({ workspace, compact = false, onExpand }: CanvasPreviewProps) => {
  const canvas = workspace.bmcData;

  const canvasBlocks = [
    {
      id: 'keyPartners',
      title: 'Key Partners',
      icon: '🤝',
      gridArea: 'partners',
      color: 'bg-purple-500/10 border-purple-500/20'
    },
    {
      id: 'keyActivities',
      title: 'Key Activities',
      icon: '⚡',
      gridArea: 'activities',
      color: 'bg-blue-500/10 border-blue-500/20'
    },
    {
      id: 'keyResources',
      title: 'Key Resources',
      icon: '💎',
      gridArea: 'resources',
      color: 'bg-cyan-500/10 border-cyan-500/20'
    },
    {
      id: 'valuePropositions',
      title: 'Value Propositions',
      icon: '🎯',
      gridArea: 'value',
      color: 'bg-yellow-500/10 border-yellow-500/20'
    },
    {
      id: 'customerRelationships',
      title: 'Customer Relationships',
      icon: '💬',
      gridArea: 'relationships',
      color: 'bg-pink-500/10 border-pink-500/20'
    },
    {
      id: 'channels',
      title: 'Channels',
      icon: '📡',
      gridArea: 'channels',
      color: 'bg-indigo-500/10 border-indigo-500/20'
    },
    {
      id: 'customerSegments',
      title: 'Customer Segments',
      icon: '👥',
      gridArea: 'segments',
      color: 'bg-green-500/10 border-green-500/20'
    },
    {
      id: 'costStructure',
      title: 'Cost Structure',
      icon: '💰',
      gridArea: 'costs',
      color: 'bg-red-500/10 border-red-500/20'
    },
    {
      id: 'revenueStreams',
      title: 'Revenue Streams',
      icon: '💵',
      gridArea: 'revenue',
      color: 'bg-emerald-500/10 border-emerald-500/20'
    }
  ];

  const formatContent = (content: string) => {
    if (!content) {
      return [];
    }
    return content.split('\n').filter(line => line.trim());
  };

  if (compact) {
    // Compact view for overview page
    return (
      <Card className="p-6">
        <div className="grid grid-cols-3 gap-4">
          {canvasBlocks.slice(0, 6).map(block => {
            const content = canvas[block.id as keyof CanvasState] || '';
            const hasContent = content.trim().length > 0;

            return (
              <div
                key={block.id}
                className={`p-3 rounded-lg border ${block.color} ${
                  hasContent ? 'opacity-100' : 'opacity-50'
                }`}
              >
                <div className="flex items-center gap-2 mb-2">
                  <span className="text-lg">{block.icon}</span>
                  <h4 className="text-xs font-medium text-gray-300">{block.title}</h4>
                </div>
                {hasContent ? (
                  <p className="text-xs text-gray-400 line-clamp-2">{content}</p>
                ) : (
                  <p className="text-xs text-gray-600 italic">Not defined</p>
                )}
              </div>
            );
          })}
        </div>
        {onExpand && (
          <div className="mt-4 text-center">
            <Button variant="outline" size="sm" onClick={onExpand}>
              View Full Canvas
            </Button>
          </div>
        )}
      </Card>
    );
  }

  // Full canvas view
  return (
    <div className="space-y-6">
      {/* Canvas Grid */}
      <div
        className="grid gap-4"
        style={{
          gridTemplateColumns: 'repeat(5, 1fr)',
          gridTemplateRows: 'repeat(3, minmax(200px, auto))',
          gridTemplateAreas: `
            "partners activities value relationships segments"
            "partners resources value channels segments"
            "costs costs revenue revenue revenue"
          `
        }}
      >
        {canvasBlocks.map((block, index) => {
          const content = canvas[block.id as keyof CanvasState] || '';
          const items = formatContent(content);
          const hasContent = items.length > 0;

          return (
            <motion.div
              key={block.id}
              initial={{ opacity: 0, scale: 0.95 }}
              animate={{ opacity: 1, scale: 1 }}
              transition={{ delay: index * 0.05 }}
              style={{ gridArea: block.gridArea }}
            >
              <Card className={`h-full p-4 border ${block.color} ${
                hasContent ? '' : 'opacity-60'
              }`}>
                <div className="flex items-center gap-2 mb-3">
                  <span className="text-xl">{block.icon}</span>
                  <h3 className="text-sm font-semibold text-white">{block.title}</h3>
                </div>

                {hasContent ? (
                  <ul className="space-y-2">
                    {items.slice(0, 5).map((item, idx) => (
                      <li key={idx} className="text-sm text-gray-300 flex items-start gap-2">
                        <span className="text-gray-500 mt-0.5">•</span>
                        <span className="flex-1">{item}</span>
                      </li>
                    ))}
                    {items.length > 5 && (
                      <li className="text-sm text-gray-500 italic">
                        +{items.length - 5} more...
                      </li>
                    )}
                  </ul>
                ) : (
                  <p className="text-sm text-gray-600 italic">Not yet defined</p>
                )}
              </Card>
            </motion.div>
          );
        })}
      </div>

      {/* Canvas Statistics */}
      <Card className="p-6">
        <h3 className="text-lg font-semibold text-white mb-4">Canvas Analysis</h3>
        <div className="grid grid-cols-2 md:grid-cols-4 gap-6">
          <div>
            <div className="text-sm text-gray-400 mb-1">Completion</div>
            <div className="text-2xl font-bold text-white">
              {Math.round((canvasBlocks.filter(b =>
                (canvas[b.id as keyof CanvasState] || '').trim().length > 0
              ).length / canvasBlocks.length) * 100)}%
            </div>
          </div>
          <div>
            <div className="text-sm text-gray-400 mb-1">Key Focus</div>
            <div className="text-lg font-medium text-white">
              {canvas.valuePropositions ? 'Value Defined' : 'Needs Value Prop'}
            </div>
          </div>
          <div>
            <div className="text-sm text-gray-400 mb-1">Customer</div>
            <div className="text-lg font-medium text-white">
              {canvas.customerSegments ? 'Identified' : 'Not Defined'}
            </div>
          </div>
          <div>
            <div className="text-sm text-gray-400 mb-1">Revenue Model</div>
            <div className="text-lg font-medium text-white">
              {canvas.revenueStreams ? 'Established' : 'Not Defined'}
            </div>
          </div>
        </div>
      </Card>
    </div>
  );
};

export default CanvasPreview;