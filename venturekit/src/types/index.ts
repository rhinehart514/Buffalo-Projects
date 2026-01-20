// ============================================
// USER TYPES
// ============================================

export type UserRole = "professor" | "student" | "admin";

export interface User {
  id: string;
  email: string;
  name: string;
  role: UserRole;
  avatarUrl?: string;
  bio?: string;
  department?: string;
  createdAt: Date;
  updatedAt: Date;
}

// ============================================
// COURSE TYPES
// ============================================

export interface Course {
  id: string;
  code: string;
  name: string;
  description?: string;
  semester: string;
  isActive: boolean;
  instructorId: string;
  instructor?: User;
  enrollments?: CourseEnrollment[];
  tools?: Tool[];
  modules?: CourseModule[];
  createdAt: Date;
  updatedAt: Date;
}

export interface CourseModule {
  id: string;
  courseId: string;
  name: string;
  description?: string;
  order: number;
  tools?: ModuleTool[];
  createdAt: Date;
  updatedAt: Date;
}

export interface ModuleTool {
  id: string;
  moduleId: string;
  toolId: string;
  tool?: Tool;
  order: number;
  dueDate?: Date;
}

export interface CourseEnrollment {
  id: string;
  courseId: string;
  userId: string;
  user?: User;
  role: "student" | "ta";
  joinedAt: Date;
}

// ============================================
// TOOL TYPES - Core System
// ============================================

export type ToolType =
  | "canvas"
  | "calculator"
  | "rubric"
  | "template"
  | "survey"
  | "simulator";

export interface Tool {
  id: string;
  name: string;
  description?: string;
  instructions?: string;
  type: ToolType;
  isPublished: boolean;
  isTemplate: boolean;
  schema: ToolSchema;
  config?: ToolConfig;
  creatorId: string;
  creator?: User;
  courseId?: string;
  course?: Course;
  components?: ToolComponent[];
  submissions?: ToolSubmission[];
  rubric?: Rubric;
  createdAt: Date;
  updatedAt: Date;
}

export interface ToolSchema {
  version: string;
  type: ToolType;
  layout?: CanvasLayout;
  formulas?: Formula[];
  fields?: ToolField[];
}

export interface ToolConfig {
  allowMultipleSubmissions?: boolean;
  autoSave?: boolean;
  showProgress?: boolean;
  enableComments?: boolean;
  enablePeerReview?: boolean;
}

// ============================================
// TOOL COMPONENTS
// ============================================

export type ComponentType =
  | "text"
  | "textarea"
  | "number"
  | "select"
  | "canvas-block"
  | "formula"
  | "slider"
  | "checkbox"
  | "radio"
  | "file-upload"
  | "rich-text"
  | "date"
  | "url";

export interface ToolComponent {
  id: string;
  toolId: string;
  type: ComponentType;
  name: string;
  label: string;
  config: ComponentConfig | string; // JSON string in DB, object in memory
  order: number;
  required: boolean;
  createdAt: Date;
  updatedAt: Date;
}

export interface ComponentConfig {
  placeholder?: string;
  helpText?: string;
  defaultValue?: string | number | boolean;
  min?: number;
  max?: number;
  step?: number;
  options?: SelectOption[];
  formula?: string;
  variables?: FormulaVariable[];
  validation?: ValidationRule[];
  width?: "full" | "half" | "third";
  rows?: number;
  accept?: string; // For file uploads
}

export interface SelectOption {
  value: string;
  label: string;
}

export interface ValidationRule {
  type: "required" | "min" | "max" | "pattern" | "custom";
  value?: string | number;
  message: string;
}

// ============================================
// CANVAS TOOLS
// ============================================

export interface CanvasLayout {
  gridCols: number;
  gridRows: number;
  blocks: CanvasBlock[];
}

export interface CanvasBlock {
  id: string;
  name: string;
  label: string;
  description?: string;
  tooltip?: string;
  gridPosition: GridPosition;
  color?: string;
  icon?: string;
}

export interface GridPosition {
  row: number;
  col: number;
  rowSpan?: number;
  colSpan?: number;
}

// Predefined canvas templates
export const CANVAS_TEMPLATES = {
  BMC: "business-model-canvas",
  LEAN: "lean-canvas",
  VALUE_PROP: "value-proposition-canvas",
  SWOT: "swot-analysis",
  CUSTOM: "custom",
} as const;

// Business Model Canvas blocks
export const BMC_BLOCKS: CanvasBlock[] = [
  {
    id: "key_partners",
    name: "keyPartners",
    label: "Key Partners",
    description: "Who are your key partners and suppliers?",
    tooltip:
      "Network of suppliers and partners that make the business model work",
    gridPosition: { row: 0, col: 0, rowSpan: 2 },
    color: "#E3F2FD",
  },
  {
    id: "key_activities",
    name: "keyActivities",
    label: "Key Activities",
    description: "What key activities does your value proposition require?",
    tooltip:
      "The most important things a company must do to make its business model work",
    gridPosition: { row: 0, col: 1 },
    color: "#E8F5E9",
  },
  {
    id: "key_resources",
    name: "keyResources",
    label: "Key Resources",
    description: "What key resources does your value proposition require?",
    tooltip: "The most important assets required to make a business model work",
    gridPosition: { row: 1, col: 1 },
    color: "#E8F5E9",
  },
  {
    id: "value_propositions",
    name: "valuePropositions",
    label: "Value Propositions",
    description: "What value do you deliver to the customer?",
    tooltip:
      "The bundle of products and services that create value for a specific Customer Segment",
    gridPosition: { row: 0, col: 2, rowSpan: 2 },
    color: "#FFF3E0",
  },
  {
    id: "customer_relationships",
    name: "customerRelationships",
    label: "Customer Relationships",
    description: "What type of relationship does each customer segment expect?",
    tooltip:
      "Types of relationships a company establishes with specific Customer Segments",
    gridPosition: { row: 0, col: 3 },
    color: "#FCE4EC",
  },
  {
    id: "channels",
    name: "channels",
    label: "Channels",
    description: "Through which channels do your customers want to be reached?",
    tooltip:
      "How a company communicates with and reaches its Customer Segments",
    gridPosition: { row: 1, col: 3 },
    color: "#FCE4EC",
  },
  {
    id: "customer_segments",
    name: "customerSegments",
    label: "Customer Segments",
    description: "For whom are you creating value?",
    tooltip:
      "The different groups of people or organizations an enterprise aims to reach",
    gridPosition: { row: 0, col: 4, rowSpan: 2 },
    color: "#F3E5F5",
  },
  {
    id: "cost_structure",
    name: "costStructure",
    label: "Cost Structure",
    description:
      "What are the most important costs inherent in your business model?",
    tooltip: "All costs incurred to operate a business model",
    gridPosition: { row: 2, col: 0, colSpan: 2 },
    color: "#ECEFF1",
  },
  {
    id: "revenue_streams",
    name: "revenueStreams",
    label: "Revenue Streams",
    description: "For what value are your customers willing to pay?",
    tooltip: "The cash a company generates from each Customer Segment",
    gridPosition: { row: 2, col: 2, colSpan: 3 },
    color: "#E0F7FA",
  },
];

// Lean Canvas blocks
export const LEAN_CANVAS_BLOCKS: CanvasBlock[] = [
  {
    id: "problem",
    name: "problem",
    label: "Problem",
    description: "Top 3 problems your customers face",
    gridPosition: { row: 0, col: 0 },
    color: "#FFEBEE",
  },
  {
    id: "solution",
    name: "solution",
    label: "Solution",
    description: "Top 3 features that solve the problems",
    gridPosition: { row: 0, col: 1 },
    color: "#E8F5E9",
  },
  {
    id: "unique_value",
    name: "uniqueValue",
    label: "Unique Value Proposition",
    description: "Single, clear, compelling message",
    gridPosition: { row: 0, col: 2 },
    color: "#FFF3E0",
  },
  {
    id: "unfair_advantage",
    name: "unfairAdvantage",
    label: "Unfair Advantage",
    description: "Can't be easily copied or bought",
    gridPosition: { row: 0, col: 3 },
    color: "#E3F2FD",
  },
  {
    id: "customer_segments",
    name: "customerSegments",
    label: "Customer Segments",
    description: "Target customers and users",
    gridPosition: { row: 0, col: 4 },
    color: "#F3E5F5",
  },
  {
    id: "existing_alternatives",
    name: "existingAlternatives",
    label: "Existing Alternatives",
    description: "How problems are solved today",
    gridPosition: { row: 1, col: 0 },
    color: "#FFEBEE",
  },
  {
    id: "key_metrics",
    name: "keyMetrics",
    label: "Key Metrics",
    description: "Key numbers that tell you how your business is doing",
    gridPosition: { row: 1, col: 1 },
    color: "#E8F5E9",
  },
  {
    id: "high_level_concept",
    name: "highLevelConcept",
    label: "High-Level Concept",
    description: "X for Y analogy",
    gridPosition: { row: 1, col: 2 },
    color: "#FFF3E0",
  },
  {
    id: "channels",
    name: "channels",
    label: "Channels",
    description: "Path to customers",
    gridPosition: { row: 1, col: 3 },
    color: "#E3F2FD",
  },
  {
    id: "early_adopters",
    name: "earlyAdopters",
    label: "Early Adopters",
    description: "Characteristics of ideal customers",
    gridPosition: { row: 1, col: 4 },
    color: "#F3E5F5",
  },
  {
    id: "cost_structure",
    name: "costStructure",
    label: "Cost Structure",
    description: "Customer acquisition, distribution, hosting, etc.",
    gridPosition: { row: 2, col: 0, colSpan: 2 },
    color: "#ECEFF1",
  },
  {
    id: "revenue_streams",
    name: "revenueStreams",
    label: "Revenue Streams",
    description: "Revenue model, lifetime value, revenue, gross margin",
    gridPosition: { row: 2, col: 2, colSpan: 3 },
    color: "#E0F7FA",
  },
];

// ============================================
// CALCULATOR TOOLS
// ============================================

export interface Formula {
  id: string;
  name: string;
  expression: string;
  variables: FormulaVariable[];
  description?: string;
  resultFormat?: "number" | "currency" | "percentage";
}

export interface FormulaVariable {
  id: string;
  name: string;
  label: string;
  type: "number" | "currency" | "percentage";
  defaultValue?: number;
  min?: number;
  max?: number;
  step?: number;
  helpText?: string;
}

export interface ToolField {
  id: string;
  name: string;
  label: string;
  type: ComponentType;
  config: ComponentConfig;
  order: number;
  required: boolean;
}

// Common financial formulas
export const FINANCIAL_FORMULAS = {
  TAM_SAM_SOM: {
    tam: {
      expression: "marketSize * targetPopulation",
      name: "Total Addressable Market",
    },
    sam: {
      expression: "tam * serviceablePercentage",
      name: "Serviceable Addressable Market",
    },
    som: {
      expression: "sam * realisticCapture",
      name: "Serviceable Obtainable Market",
    },
  },
  UNIT_ECONOMICS: {
    ltv: { expression: "arpu * avgLifespan", name: "Lifetime Value" },
    cac: {
      expression: "marketingCost / newCustomers",
      name: "Customer Acquisition Cost",
    },
    ltvCacRatio: { expression: "ltv / cac", name: "LTV:CAC Ratio" },
  },
  BREAK_EVEN: {
    breakEvenUnits: {
      expression: "fixedCosts / (pricePerUnit - variableCostPerUnit)",
      name: "Break-Even Units",
    },
    breakEvenRevenue: {
      expression: "breakEvenUnits * pricePerUnit",
      name: "Break-Even Revenue",
    },
  },
};

// ============================================
// RUBRIC/ASSESSMENT TYPES
// ============================================

export interface Rubric {
  id: string;
  toolId: string;
  name: string;
  description?: string;
  maxScore: number;
  criteria: RubricCriterion[];
  createdAt: Date;
  updatedAt: Date;
}

export interface RubricCriterion {
  id: string;
  rubricId: string;
  name: string;
  description?: string;
  weight: number;
  maxPoints: number;
  order: number;
  levels: RubricLevel[];
}

export interface RubricLevel {
  id: string;
  criterionId: string;
  name: string;
  description?: string;
  points: number;
  order: number;
}

// ============================================
// SUBMISSION TYPES
// ============================================

export type SubmissionStatus = "draft" | "submitted" | "graded";

export interface ToolSubmission {
  id: string;
  toolId: string;
  tool?: Tool;
  userId: string;
  user?: User;
  data: Record<string, unknown>;
  status: SubmissionStatus;
  submittedAt?: Date;
  grades?: Grade[];
  comments?: Comment[];
  versions?: SubmissionVersion[];
  createdAt: Date;
  updatedAt: Date;
}

export interface SubmissionVersion {
  id: string;
  submissionId: string;
  data: Record<string, unknown>;
  createdAt: Date;
}

export interface Grade {
  id: string;
  submissionId: string;
  graderId: string;
  grader?: User;
  totalScore: number;
  feedback?: string;
  criterionGrades?: CriterionGrade[];
  gradedAt: Date;
}

export interface CriterionGrade {
  id: string;
  gradeId: string;
  criterionId: string;
  criterion?: RubricCriterion;
  score: number;
  feedback?: string;
}

export interface Comment {
  id: string;
  submissionId: string;
  userId: string;
  user?: User;
  content: string;
  parentId?: string;
  parent?: Comment;
  replies?: Comment[];
  createdAt: Date;
  updatedAt: Date;
}

// ============================================
// TOOL BUILDER DRAG & DROP
// ============================================

export interface DraggableComponent {
  id: string;
  type: ComponentType;
  label: string;
  icon: string;
  description: string;
  defaultConfig: Partial<ComponentConfig>;
}

export const DRAGGABLE_COMPONENTS: DraggableComponent[] = [
  {
    id: "text",
    type: "text",
    label: "Text Input",
    icon: "Type",
    description: "Single line text input",
    defaultConfig: { placeholder: "Enter text...", width: "full" },
  },
  {
    id: "textarea",
    type: "textarea",
    label: "Text Area",
    icon: "AlignLeft",
    description: "Multi-line text input",
    defaultConfig: { placeholder: "Enter details...", rows: 4, width: "full" },
  },
  {
    id: "number",
    type: "number",
    label: "Number",
    icon: "Hash",
    description: "Numeric input with optional range",
    defaultConfig: { min: 0, step: 1, width: "half" },
  },
  {
    id: "select",
    type: "select",
    label: "Dropdown",
    icon: "ChevronDown",
    description: "Select from predefined options",
    defaultConfig: { options: [], width: "half" },
  },
  {
    id: "slider",
    type: "slider",
    label: "Slider",
    icon: "Sliders",
    description: "Visual range selector",
    defaultConfig: { min: 0, max: 100, step: 1, width: "full" },
  },
  {
    id: "checkbox",
    type: "checkbox",
    label: "Checkbox",
    icon: "CheckSquare",
    description: "Yes/No toggle",
    defaultConfig: { defaultValue: false, width: "half" },
  },
  {
    id: "radio",
    type: "radio",
    label: "Radio Group",
    icon: "Circle",
    description: "Single selection from options",
    defaultConfig: { options: [], width: "full" },
  },
  {
    id: "formula",
    type: "formula",
    label: "Formula",
    icon: "Calculator",
    description: "Calculated field based on other inputs",
    defaultConfig: { formula: "", variables: [], width: "full" },
  },
  {
    id: "rich-text",
    type: "rich-text",
    label: "Rich Text",
    icon: "FileText",
    description: "Formatted text editor",
    defaultConfig: { rows: 6, width: "full" },
  },
  {
    id: "file-upload",
    type: "file-upload",
    label: "File Upload",
    icon: "Upload",
    description: "Document or image upload",
    defaultConfig: { accept: ".pdf,.doc,.docx,.png,.jpg", width: "full" },
  },
  {
    id: "date",
    type: "date",
    label: "Date Picker",
    icon: "Calendar",
    description: "Date selection",
    defaultConfig: { width: "half" },
  },
  {
    id: "url",
    type: "url",
    label: "URL Input",
    icon: "Link",
    description: "Website link input",
    defaultConfig: { placeholder: "https://...", width: "full" },
  },
];

// ============================================
// API RESPONSE TYPES
// ============================================

export interface ApiResponse<T = unknown> {
  success: boolean;
  data?: T;
  error?: string;
  message?: string;
}

export interface PaginatedResponse<T> {
  items: T[];
  total: number;
  page: number;
  pageSize: number;
  totalPages: number;
}
