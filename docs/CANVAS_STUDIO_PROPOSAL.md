# Canvas Studio: Technical Proposal

## The Core Idea

Let professors design custom canvas frameworks that students fill in. Move beyond the Business Model Canvas to support ANY structured thinking tool.

---

## Data Model

### Custom Canvas Definition

```typescript
interface CustomCanvas {
  id: string;
  code: string; // "LEAN-CANVAS-V2"

  // Metadata
  name: string; // "Lean Canvas"
  description: string;
  creatorId: string; // Professor's UID
  createdAt: Date;
  updatedAt: Date;

  // Visibility
  visibility: "private" | "workspace" | "public";
  edWorkspaceCode?: string; // If workspace-specific

  // Canvas Structure
  layout: CanvasLayout;
  blocks: CustomBlock[];
  relationships: BlockRelationship[];

  // AI Configuration
  aiConfig: CanvasAIConfig;

  // Styling
  theme: CanvasTheme;

  // Usage stats
  usageCount: number;
  rating?: number;
}

interface CanvasLayout {
  type: "grid" | "freeform" | "flowchart";
  columns?: number; // For grid layout
  rows?: number;
  areas?: GridArea[]; // CSS grid-template-areas style
}

interface GridArea {
  name: string;
  column: string; // "1 / 3" (span 2 columns)
  row: string; // "1 / 2"
}

interface CustomBlock {
  id: string;
  name: string;
  description: string; // Shows in tooltip
  placeholder: string; // Ghost text in empty block

  // Hints & Guidance
  hints: string[]; // Tips that show on hover/focus
  exampleContent?: string; // "Good example" toggle
  warningPatterns?: string[]; // Patterns to warn about

  // Requirements
  required: boolean;
  minLength?: number;
  maxLength?: number;

  // Input type
  inputType: "text" | "bullets" | "structured" | "number" | "select";
  structuredFields?: StructuredField[]; // For structured input
  selectOptions?: string[]; // For select input

  // Layout
  gridArea?: string; // Maps to GridArea.name
  color?: string; // Block accent color
  icon?: string; // Optional icon

  // Conditional display
  showIf?: {
    blockId: string;
    condition: "filled" | "contains" | "equals";
    value?: string;
  };
}

interface StructuredField {
  id: string;
  label: string;
  type: "text" | "number" | "date" | "select";
  required: boolean;
  options?: string[]; // For select type
}

interface BlockRelationship {
  fromBlock: string; // Block ID
  toBlock: string; // Block ID
  relationshipType: "supports" | "validates" | "enables" | "contradicts";
  description: string; // "Channels should reach Customer Segments"
  weight: number; // Importance for coherence scoring
}

interface CanvasAIConfig {
  enabled: boolean;
  analysisPrompts: {
    blockId: string;
    prompt: string; // What to analyze for this block
    lookFor: string[]; // Specific things to check
    redFlags: string[]; // Patterns to warn about
  }[];
  coherenceChecks: boolean; // Use relationship definitions
  customSystemPrompt?: string; // Override default AI behavior
}

interface CanvasTheme {
  backgroundColor: string;
  blockBackground: string;
  textColor: string;
  accentColor: string;
  borderStyle: "solid" | "dashed" | "none";
  borderRadius: number;
  fontFamily?: string;
}
```

### Student Canvas Instance

```typescript
interface CanvasInstance {
  id: string;
  canvasDefinitionId: string; // Links to CustomCanvas
  workspaceCode: string; // Student's project

  // Content
  blockData: Record<string, BlockContent>;

  // Versioning
  versions: CanvasVersion[];
  currentVersion: number;

  // Analysis
  lastAnalysis?: CanvasAnalysisResult;
  analysisUpdatedAt?: Date;

  // Timestamps
  createdAt: Date;
  updatedAt: Date;
}

interface BlockContent {
  value: string | StructuredValue | string[];
  updatedAt: Date;
  history: { value: string; timestamp: Date }[];
}

interface StructuredValue {
  [fieldId: string]: string | number | Date;
}

interface CanvasVersion {
  id: string;
  timestamp: Date;
  blockData: Record<string, BlockContent>;
  note?: string;
}
```

---

## Example: Lean Canvas Definition

```typescript
const leanCanvasDefinition: CustomCanvas = {
  id: "lean-canvas-standard",
  code: "LEAN-CANVAS",
  name: "Lean Canvas",
  description:
    "One-page business model for startups, adapted from Business Model Canvas",
  creatorId: "system",
  visibility: "public",

  layout: {
    type: "grid",
    columns: 5,
    rows: 3,
    areas: [
      { name: "problem", column: "1", row: "1 / 3" },
      { name: "solution", column: "2", row: "1 / 2" },
      { name: "uvp", column: "3", row: "1 / 2" },
      { name: "unfair", column: "4", row: "1 / 2" },
      { name: "segments", column: "5", row: "1 / 3" },
      { name: "metrics", column: "2", row: "2 / 3" },
      { name: "channels", column: "3 / 5", row: "2 / 3" },
      { name: "costs", column: "1 / 3", row: "3" },
      { name: "revenue", column: "3 / 6", row: "3" },
    ],
  },

  blocks: [
    {
      id: "problem",
      name: "Problem",
      description: "Top 3 problems your customers face",
      placeholder: "List the top 1-3 problems...",
      hints: [
        "Be specific - 'saves time' is too vague",
        "Describe the problem from customer's perspective",
        "Rank by severity",
      ],
      inputType: "bullets",
      required: true,
      minLength: 50,
      gridArea: "problem",
      color: "#ef4444",
    },
    {
      id: "solution",
      name: "Solution",
      description: "Top 3 features that solve the problems",
      placeholder: "List your solutions...",
      hints: [
        "Map each solution to a specific problem",
        "Focus on outcomes, not features",
      ],
      inputType: "bullets",
      required: true,
      gridArea: "solution",
      color: "#22c55e",
    },
    {
      id: "uvp",
      name: "Unique Value Proposition",
      description: "Single, clear message that states why you're different",
      placeholder:
        "Clear, compelling message that states why you are different and worth buying",
      hints: [
        "Should be understandable in 5 seconds",
        "Focus on the end result for customer",
        "What makes you unique?",
      ],
      exampleContent: "Uber: The smartest way to get around",
      inputType: "text",
      required: true,
      maxLength: 280,
      gridArea: "uvp",
      color: "#3b82f6",
    },
    {
      id: "unfairAdvantage",
      name: "Unfair Advantage",
      description: "Something that cannot be easily copied or bought",
      placeholder: "What do you have that competitors can't copy?",
      hints: [
        "This is often the hardest box to fill",
        "Examples: insider info, expert endorsements, existing audience",
        "It's OK if you don't have one yet",
      ],
      warningPatterns: ["first mover", "we work harder", "our team"],
      inputType: "text",
      required: false,
      gridArea: "unfair",
      color: "#a855f7",
    },
    {
      id: "customerSegments",
      name: "Customer Segments",
      description: "Target customers and users",
      placeholder: "Who are your ideal customers?",
      hints: [
        "Identify early adopters specifically",
        "Be narrow - you can expand later",
        "Distinguish customers (pay) from users (use)",
      ],
      inputType: "bullets",
      required: true,
      gridArea: "segments",
      color: "#f59e0b",
    },
    {
      id: "keyMetrics",
      name: "Key Metrics",
      description: "Key numbers that tell you how your business is doing",
      placeholder: "What metrics matter most?",
      hints: [
        "Focus on actionable metrics",
        "Avoid vanity metrics",
        "What would you check daily?",
      ],
      inputType: "bullets",
      required: true,
      gridArea: "metrics",
      color: "#06b6d4",
    },
    {
      id: "channels",
      name: "Channels",
      description: "Path to customers",
      placeholder: "How will customers find you?",
      hints: [
        "Consider free vs paid channels",
        "Where do your customers already spend time?",
        "How will you reach early adopters?",
      ],
      inputType: "bullets",
      required: true,
      gridArea: "channels",
      color: "#84cc16",
    },
    {
      id: "costStructure",
      name: "Cost Structure",
      description:
        "Customer acquisition costs, distribution costs, people, etc.",
      placeholder: "What are your main costs?",
      hints: [
        "List your fixed and variable costs",
        "What does it cost to acquire a customer?",
        "What are your hosting/infrastructure costs?",
      ],
      inputType: "bullets",
      required: true,
      gridArea: "costs",
      color: "#64748b",
    },
    {
      id: "revenueStreams",
      name: "Revenue Streams",
      description: "Sources of revenue",
      placeholder: "How will you make money?",
      hints: [
        "What value are customers paying for?",
        "How are they currently paying to solve this problem?",
        "What's your pricing model?",
      ],
      inputType: "bullets",
      required: true,
      gridArea: "revenue",
      color: "#10b981",
    },
  ],

  relationships: [
    {
      fromBlock: "problem",
      toBlock: "solution",
      relationshipType: "validates",
      description: "Each solution should address a specific problem",
      weight: 1.0,
    },
    {
      fromBlock: "customerSegments",
      toBlock: "channels",
      relationshipType: "supports",
      description: "Channels should effectively reach the customer segments",
      weight: 0.9,
    },
    {
      fromBlock: "uvp",
      toBlock: "customerSegments",
      relationshipType: "supports",
      description: "UVP should resonate with target segments",
      weight: 0.8,
    },
    {
      fromBlock: "revenueStreams",
      toBlock: "customerSegments",
      relationshipType: "enables",
      description: "Revenue model should match customer willingness to pay",
      weight: 0.9,
    },
  ],

  aiConfig: {
    enabled: true,
    analysisPrompts: [
      {
        blockId: "problem",
        prompt: "Analyze if the problems are specific and customer-centric",
        lookFor: ["specificity", "customer language", "severity ranking"],
        redFlags: ["too vague", "solution disguised as problem"],
      },
      {
        blockId: "unfairAdvantage",
        prompt: "Evaluate if the advantage is truly defensible",
        lookFor: ["unique assets", "network effects", "expertise"],
        redFlags: ["first mover advantage", "we work harder"],
      },
    ],
    coherenceChecks: true,
  },

  theme: {
    backgroundColor: "#0a0a0a",
    blockBackground: "#171717",
    textColor: "#fafafa",
    accentColor: "#3b82f6",
    borderStyle: "solid",
    borderRadius: 8,
  },
};
```

---

## Canvas Studio UI Components

### 1. Block Editor Component

```typescript
interface BlockEditorProps {
  block: CustomBlock;
  onChange: (block: CustomBlock) => void;
  onDelete: () => void;
  availableBlocks: string[];      // For relationship references
}

// Visual editor for a single block definition
function BlockEditor({ block, onChange, onDelete, availableBlocks }: BlockEditorProps) {
  return (
    <div className="border border-white/10 rounded-lg p-4 space-y-4">
      {/* Basic Info */}
      <div className="grid grid-cols-2 gap-4">
        <Input
          label="Block Name"
          value={block.name}
          onChange={(e) => onChange({ ...block, name: e.target.value })}
        />
        <Select
          label="Input Type"
          value={block.inputType}
          options={["text", "bullets", "structured", "number", "select"]}
          onChange={(v) => onChange({ ...block, inputType: v })}
        />
      </div>

      {/* Description & Placeholder */}
      <Textarea
        label="Description (shows in tooltip)"
        value={block.description}
        onChange={(e) => onChange({ ...block, description: e.target.value })}
      />

      {/* Hints */}
      <div>
        <Label>Hints (shown to students)</Label>
        <TagInput
          tags={block.hints}
          onTagsChange={(hints) => onChange({ ...block, hints })}
          placeholder="Add hint..."
        />
      </div>

      {/* Requirements */}
      <div className="flex gap-4">
        <Checkbox
          label="Required"
          checked={block.required}
          onChange={(c) => onChange({ ...block, required: c })}
        />
        <Input
          type="number"
          label="Min Length"
          value={block.minLength}
          onChange={(e) => onChange({ ...block, minLength: parseInt(e.target.value) })}
        />
      </div>

      {/* Styling */}
      <div className="flex gap-4">
        <ColorPicker
          label="Accent Color"
          value={block.color}
          onChange={(c) => onChange({ ...block, color: c })}
        />
        <IconPicker
          label="Icon"
          value={block.icon}
          onChange={(i) => onChange({ ...block, icon: i })}
        />
      </div>

      <Button variant="destructive" size="sm" onClick={onDelete}>
        Delete Block
      </Button>
    </div>
  );
}
```

### 2. Canvas Layout Editor

```typescript
interface LayoutEditorProps {
  layout: CanvasLayout;
  blocks: CustomBlock[];
  onChange: (layout: CanvasLayout) => void;
}

// Visual drag-and-drop layout editor
function LayoutEditor({ layout, blocks, onChange }: LayoutEditorProps) {
  return (
    <div className="space-y-4">
      {/* Layout Type */}
      <Select
        label="Layout Type"
        value={layout.type}
        options={["grid", "freeform"]}
        onChange={(type) => onChange({ ...layout, type })}
      />

      {layout.type === "grid" && (
        <>
          {/* Grid Size */}
          <div className="flex gap-4">
            <Input
              type="number"
              label="Columns"
              value={layout.columns}
              min={1}
              max={6}
              onChange={(e) => onChange({ ...layout, columns: parseInt(e.target.value) })}
            />
            <Input
              type="number"
              label="Rows"
              value={layout.rows}
              min={1}
              max={6}
              onChange={(e) => onChange({ ...layout, rows: parseInt(e.target.value) })}
            />
          </div>

          {/* Visual Grid Editor */}
          <div
            className="border border-white/20 rounded-lg p-4"
            style={{
              display: "grid",
              gridTemplateColumns: `repeat(${layout.columns}, 1fr)`,
              gridTemplateRows: `repeat(${layout.rows}, 100px)`,
              gap: "8px",
            }}
          >
            {/* Render blocks in their grid positions */}
            {blocks.map((block) => (
              <DraggableBlock
                key={block.id}
                block={block}
                gridArea={block.gridArea}
                onGridAreaChange={(area) => {
                  // Update block's grid position
                }}
              />
            ))}

            {/* Empty cells for dropping */}
            {/* ... */}
          </div>
        </>
      )}
    </div>
  );
}
```

### 3. Relationship Editor

```typescript
interface RelationshipEditorProps {
  relationships: BlockRelationship[];
  blocks: CustomBlock[];
  onChange: (relationships: BlockRelationship[]) => void;
}

function RelationshipEditor({ relationships, blocks, onChange }: RelationshipEditorProps) {
  return (
    <div className="space-y-4">
      <div className="flex justify-between items-center">
        <h3>Block Relationships</h3>
        <Button size="sm" onClick={() => {/* Add new relationship */}}>
          + Add Relationship
        </Button>
      </div>

      {relationships.map((rel, i) => (
        <div key={i} className="flex gap-4 items-center">
          <Select
            value={rel.fromBlock}
            options={blocks.map(b => ({ value: b.id, label: b.name }))}
            onChange={(v) => {/* Update from */}}
          />

          <Select
            value={rel.relationshipType}
            options={["supports", "validates", "enables", "contradicts"]}
            onChange={(v) => {/* Update type */}}
          />

          <Select
            value={rel.toBlock}
            options={blocks.map(b => ({ value: b.id, label: b.name }))}
            onChange={(v) => {/* Update to */}}
          />

          <Input
            placeholder="Description"
            value={rel.description}
            onChange={(e) => {/* Update description */}}
          />

          <Button variant="ghost" size="icon" onClick={() => {/* Delete */}}>
            <Trash className="w-4 h-4" />
          </Button>
        </div>
      ))}

      <p className="text-sm text-muted-foreground">
        Relationships are used by AI to check coherence between blocks.
      </p>
    </div>
  );
}
```

### 4. Preview Mode

```typescript
interface CanvasPreviewProps {
  canvas: CustomCanvas;
  sampleData?: Record<string, string>;
}

function CanvasPreview({ canvas, sampleData }: CanvasPreviewProps) {
  return (
    <div className="space-y-4">
      <div className="flex justify-between items-center">
        <h3>Preview</h3>
        <div className="flex gap-2">
          <Button variant="outline" size="sm" onClick={() => {/* Load sample */}}>
            Load Sample Data
          </Button>
          <Button variant="outline" size="sm" onClick={() => {/* Clear */}}>
            Clear
          </Button>
        </div>
      </div>

      <div
        className="border border-white/10 rounded-lg p-6"
        style={{
          backgroundColor: canvas.theme.backgroundColor,
          display: "grid",
          gridTemplateColumns: `repeat(${canvas.layout.columns}, 1fr)`,
          gridTemplateRows: `repeat(${canvas.layout.rows}, minmax(120px, auto))`,
          gap: "12px",
        }}
      >
        {canvas.blocks.map((block) => (
          <div
            key={block.id}
            className="p-4 rounded-lg border"
            style={{
              gridArea: block.gridArea,
              backgroundColor: canvas.theme.blockBackground,
              borderColor: block.color,
              borderLeftWidth: "4px",
            }}
          >
            <h4 className="font-medium text-sm mb-2" style={{ color: block.color }}>
              {block.name}
            </h4>
            <p className="text-xs text-muted-foreground mb-2">
              {block.description}
            </p>
            <div className="text-sm" style={{ color: canvas.theme.textColor }}>
              {sampleData?.[block.id] || (
                <span className="text-muted-foreground italic">
                  {block.placeholder}
                </span>
              )}
            </div>
          </div>
        ))}
      </div>
    </div>
  );
}
```

---

## API Endpoints

```typescript
// Create/Update Canvas Definition
POST /api/educator/canvas
Body: Partial<CustomCanvas>
Response: { canvas: CustomCanvas }

// Get Canvas Definitions for Educator
GET /api/educator/canvas
Response: { canvases: CustomCanvas[] }

// Get Single Canvas Definition
GET /api/educator/canvas/{id}
Response: { canvas: CustomCanvas }

// Delete Canvas
DELETE /api/educator/canvas/{id}
Response: { success: boolean }

// Publish Canvas to Workspace
POST /api/educator/canvas/{id}/publish
Body: { edWorkspaceCode: string }
Response: { success: boolean }

// Student: Get Canvas to Fill
GET /api/canvas/{canvasId}/instance/{workspaceCode}
Response: {
  definition: CustomCanvas,
  instance: CanvasInstance | null
}

// Student: Save Canvas Data
PUT /api/canvas/instance/{instanceId}
Body: { blockData: Record<string, BlockContent> }
Response: { instance: CanvasInstance }

// Analyze Custom Canvas
POST /api/ai/analyze-custom-canvas
Body: { instanceId: string }
Response: { analysis: CustomCanvasAnalysis }
```

---

## Firestore Collections

```
/customCanvases/{canvasId}
  - Canvas definition document

/canvasInstances/{instanceId}
  - Student-filled canvas instance
  - Indexed by: workspaceCode, canvasDefinitionId

/canvasAnalyses/{instanceId}
  - Cached AI analysis of instance
```

---

## Implementation Phases

### Phase 1: Core Canvas Builder (3 weeks)

- Block editor with basic properties
- Grid layout editor
- Theme customization
- Save/load canvas definitions

### Phase 2: Student Experience (2 weeks)

- Canvas renderer for students
- Block input components
- Auto-save functionality
- Version history

### Phase 3: AI Integration (2 weeks)

- Analysis based on custom relationships
- Custom prompts per block
- Coherence checking

### Phase 4: Sharing & Templates (2 weeks)

- Workspace-level publishing
- Template library
- Clone/fork functionality

### Phase 5: Marketplace Prep (3 weeks)

- Public sharing
- Ratings/reviews
- Featured canvases
- (Payment integration later)

---

## Success Metrics

| Metric             | Target                        | Measurement      |
| ------------------ | ----------------------------- | ---------------- |
| Canvases Created   | 100+ in first semester        | Database count   |
| Canvas Utilization | >50% of workspaces use custom | Instance count   |
| Professor NPS      | >40                           | Survey           |
| Time to Create     | <30 min for basic canvas      | User testing     |
| Student Completion | Higher than BMC default       | Comparison study |
