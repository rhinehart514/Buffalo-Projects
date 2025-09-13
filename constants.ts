
import type { CanvasBlockData, CanvasState, CanvasBlockId } from './types';

export const CANVAS_BLOCKS: CanvasBlockData[] = [
  {
    id: 'keyPartners',
    title: 'Key Partners',
    description: 'Who are our key partners and suppliers?',
  },
  {
    id: 'keyActivities',
    title: 'Key Activities',
    description: 'What key activities do our value propositions require?',
  },
  {
    id: 'keyResources',
    title: 'Key Resources',
    description: 'What key resources do our value propositions require?',
  },
  {
    id: 'valuePropositions',
    title: 'Value Propositions',
    description: 'What value do we deliver to the customer?',
  },
  {
    id: 'customerRelationships',
    title: 'Customer Relationships',
    description: 'What type of relationship does each customer segment expect?',
  },
  {
    id: 'channels',
    title: 'Channels',
    description: 'Through which channels do our customer segments want to be reached?',
  },
  {
    id: 'customerSegments',
    title: 'Customer Segments',
    description: 'For whom are we creating value? Who are our most important customers?',
  },
  {
    id: 'costStructure',
    title: 'Cost Structure',
    description: 'What are the most important costs inherent in our business model?',
  },
  {
    id: 'revenueStreams',
    title: 'Revenue Streams',
    description: 'For what value are our customers willing to pay?',
  },
];

export const INITIAL_CANVAS_STATE: CanvasState = {
  keyPartners: '',
  keyActivities: '',
  keyResources: '',
  valuePropositions: '',
  customerRelationships: '',
  channels: '',
  customerSegments: '',
  costStructure: '',
  revenueStreams: '',
};

export const CANVAS_GRID_LAYOUT: CanvasBlockId[][] = [
    ['keyPartners', 'keyActivities', 'valuePropositions', 'customerRelationships', 'customerSegments'],
    ['keyPartners', 'keyResources', 'valuePropositions', 'channels', 'customerSegments'],
];

// Re-structuring for a 2-row, 5-column and 1-row, 2-column layout for visual representation
export const CANVAS_LAYOUT: { id: CanvasBlockId; colSpan: number; rowSpan: number }[] = [
    { id: 'keyPartners', colSpan: 1, rowSpan: 2 },
    { id: 'keyActivities', colSpan: 1, rowSpan: 1 },
    { id: 'valuePropositions', colSpan: 1, rowSpan: 2 },
    { id: 'customerRelationships', colSpan: 1, rowSpan: 1 },
    { id: 'customerSegments', colSpan: 1, rowSpan: 2 },
    { id: 'keyResources', colSpan: 1, rowSpan: 1 },
    { id: 'channels', colSpan: 1, rowSpan: 1 },
    { id: 'costStructure', colSpan: 2, rowSpan: 1 },
    { id: 'revenueStreams', colSpan: 3, rowSpan: 1 },
];
