import type {
  CanvasBlockData,
  CanvasState,
} from "@/types/accelerator";

export const CANVAS_BLOCKS: CanvasBlockData[] = [
  {
    id: "keyPartners",
    title: "Key Partners",
    description: "Who are our key partners and suppliers?",
    layoutClassName: "col-span-2 row-span-2",
  },
  {
    id: "keyActivities",
    title: "Key Activities",
    description: "What key activities do our value propositions require?",
    layoutClassName: "col-span-2",
  },
  {
    id: "keyResources",
    title: "Key Resources",
    description: "What key resources do our value propositions require?",
    layoutClassName: "col-span-2",
  },
  {
    id: "valuePropositions",
    title: "Value Propositions",
    description: "What value do we deliver to the customer?",
    layoutClassName: "col-span-2 row-span-4",
  },
  {
    id: "customerRelationships",
    title: "Customer Relationships",
    description: "What type of relationship does each customer segment expect?",
    layoutClassName: "col-span-2",
  },
  {
    id: "channels",
    title: "Channels",
    description:
      "Through which channels do our customer segments want to be reached?",
    layoutClassName: "col-span-2",
  },
  {
    id: "customerSegments",
    title: "Customer Segments",
    description:
      "For whom are we creating value? Who are our most important customers?",
    layoutClassName: "col-span-2 row-span-2",
  },
  {
    id: "costStructure",
    title: "Cost Structure",
    description:
      "What are the most important costs inherent in our business model?",
    layoutClassName: "col-span-5",
  },
  {
    id: "revenueStreams",
    title: "Revenue Streams",
    description: "For what value are our customers willing to pay?",
    layoutClassName: "col-span-5",
  },
];

export const INITIAL_CANVAS_STATE: CanvasState = {
  keyPartners: "",
  keyActivities: "",
  keyResources: "",
  valuePropositions: "",
  customerRelationships: "",
  channels: "",
  customerSegments: "",
  costStructure: "",
  revenueStreams: "",
};
