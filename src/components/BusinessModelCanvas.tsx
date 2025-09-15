import React from 'react';
import { CanvasBlock } from './CanvasBlock';
import { CANVAS_BLOCKS, CANVAS_LAYOUT_CONFIG } from '../constants';
import type { CanvasState, CanvasBlockId } from '../types/index';

interface BusinessModelCanvasProps {
  canvasState: CanvasState;
  onBlockClick: (blockId: CanvasBlockId) => void;
}

export const BusinessModelCanvas: React.FC<BusinessModelCanvasProps> = ({ canvasState, onBlockClick }) => {
  const blockMap = new Map(CANVAS_BLOCKS.map(block => [block.id, block]));

  return (
    <div className="p-6 bg-gray-100 rounded-lg shadow-inner">
      {/* 
        This grid uses a 10-column by 5-row layout to position the Business Model Canvas blocks.
        The layout is defined in `constants.ts` and mapped to CanvasBlock components below.
      */}
      <div className="grid grid-cols-10 grid-rows-5 gap-4 h-[75vh]">
        {CANVAS_LAYOUT_CONFIG.map(({ id, className }) => {
          const blockData = blockMap.get(id);
          if (!blockData) {
            console.warn(`Could not find block data for id: ${id}`);
            return null;
          }
          return (
            <div key={id} className={`p-1 ${className}`}>
              <CanvasBlock
                id={blockData.id}
                title={blockData.title}
                description={blockData.description}
                content={canvasState[id]}
                onClick={() => onBlockClick(id)}
              />
            </div>
          );
        })}
      </div>
    </div>
  );
};
