
import React from 'react';
import { CanvasBlock } from './CanvasBlock';
import { CANVAS_BLOCKS } from '../constants';
import type { CanvasState, CanvasBlockId } from '../types';

interface BusinessModelCanvasProps {
  canvasState: CanvasState;
  onBlockClick: (blockId: CanvasBlockId) => void;
}

const gridSpans: Record<CanvasBlockId, string> = {
    keyPartners: "col-span-2 row-span-2",
    keyActivities: "col-span-2",
    valuePropositions: "col-span-2 row-span-4",
    customerRelationships: "col-span-2",
    customerSegments: "col-span-2 row-span-2",
    keyResources: "col-span-2",
    channels: "col-span-2",
    costStructure: "col-span-5",
    revenueStreams: "col-span-5",
};

const blockOrder: CanvasBlockId[] = [
    'keyPartners', 'keyActivities', 'valuePropositions', 'customerRelationships', 'customerSegments',
    'keyResources', 'channels', 'costStructure', 'revenueStreams'
]

export const BusinessModelCanvas: React.FC<BusinessModelCanvasProps> = ({ canvasState, onBlockClick }) => {
  const blockMap = new Map(CANVAS_BLOCKS.map(block => [block.id, block]));

  return (
    <div className="p-6 bg-gray-100 rounded-lg shadow-inner">
      <div className="grid grid-cols-10 grid-rows-5 gap-4 h-[75vh]">
        <div className={`p-1 ${gridSpans.keyPartners}`}>
          <CanvasBlock {...blockMap.get('keyPartners')!} content={canvasState.keyPartners} onClick={() => onBlockClick('keyPartners')} />
        </div>
        <div className={`p-1 ${gridSpans.keyActivities}`}>
          <CanvasBlock {...blockMap.get('keyActivities')!} content={canvasState.keyActivities} onClick={() => onBlockClick('keyActivities')} />
        </div>
        <div className={`p-1 ${gridSpans.valuePropositions}`}>
          <CanvasBlock {...blockMap.get('valuePropositions')!} content={canvasState.valuePropositions} onClick={() => onBlockClick('valuePropositions')} />
        </div>
        <div className={`p-1 ${gridSpans.customerRelationships}`}>
          <CanvasBlock {...blockMap.get('customerRelationships')!} content={canvasState.customerRelationships} onClick={() => onBlockClick('customerRelationships')} />
        </div>
        <div className={`p-1 ${gridSpans.customerSegments}`}>
          <CanvasBlock {...blockMap.get('customerSegments')!} content={canvasState.customerSegments} onClick={() => onBlockClick('customerSegments')} />
        </div>
        <div className={`p-1 ${gridSpans.keyResources}`}>
          <CanvasBlock {...blockMap.get('keyResources')!} content={canvasState.keyResources} onClick={() => onBlockClick('keyResources')} />
        </div>
        <div className={`p-1 ${gridSpans.channels}`}>
          <CanvasBlock {...blockMap.get('channels')!} content={canvasState.channels} onClick={() => onBlockClick('channels')} />
        </div>
        <div className={`p-1 ${gridSpans.costStructure}`}>
          <CanvasBlock {...blockMap.get('costStructure')!} content={canvasState.costStructure} onClick={() => onBlockClick('costStructure')} />
        </div>
        <div className={`p-1 ${gridSpans.revenueStreams}`}>
          <CanvasBlock {...blockMap.get('revenueStreams')!} content={canvasState.revenueStreams} onClick={() => onBlockClick('revenueStreams')} />
        </div>
      </div>
    </div>
  );
};
