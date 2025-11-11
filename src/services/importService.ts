/**
 * Project Import Service
 *
 * Handles importing projects from various sources:
 * - PDF files (Business Model Canvas images/diagrams)
 * - Images (JPG, PNG of canvases or wireframes)
 * - Text files (pitch decks, business plans)
 * - JSON exports from other tools
 * - URLs (shared documents, Miro boards, etc.)
 *
 * Uses Google Gemini API for intelligent extraction and structuring.
 */

/* eslint-disable @typescript-eslint/no-unsafe-assignment, @typescript-eslint/no-unsafe-member-access, @typescript-eslint/no-unsafe-call, @typescript-eslint/no-explicit-any */

import { geminiService } from "./geminiService";

import type { CanvasState, Workspace } from "@/types";

// ━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━
// TYPES
// ━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━

export type ImportSource = "file" | "url" | "text";
export type FileType = "pdf" | "image" | "json" | "text" | "docx";
export type ExtractionMode = "auto" | "guided" | "manual";

export interface ImportOptions {
  source: ImportSource;
  fileType?: FileType;
  extractionMode?: ExtractionMode;
  enhanceWithAI?: boolean;
}

export interface ImportResult {
  // Project metadata
  projectName: string;
  description?: string;
  oneLiner?: string;
  stage?: "idea" | "building" | "testing" | "launched";
  tags: string[];

  // Business Model Canvas data
  bmcData: Partial<CanvasState>;

  // Import metadata
  confidence: number; // 0-1, how confident AI extraction was
  extractedFields: string[]; // Which BMC fields were successfully extracted
  warnings: string[]; // Any issues during extraction
  suggestions: string[]; // AI suggestions for improvement

  // Original source
  originalFile?: File;
  originalText?: string;
}

interface GeminiExtractionResponse {
  projectName?: string;
  description?: string;
  oneLiner?: string;
  stage?: string;
  tags?: string[];
  valuePropositions?: string;
  customerSegments?: string;
  channels?: string;
  customerRelationships?: string;
  revenueStreams?: string;
  keyResources?: string;
  keyActivities?: string;
  keyPartners?: string;
  costStructure?: string;
  confidence?: number;
  warnings?: string[];
  suggestions?: string[];
}

// ━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━
// CONSTANTS
// ━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━

const BMC_EXTRACTION_PROMPT = `You are an expert business analyst helping entrepreneurs structure their ideas using the Business Model Canvas framework.

Extract and structure business information from the provided content into Business Model Canvas format.

Return a JSON object with these fields:
- projectName: string (the business/project name)
- description: string (2-3 sentence overview)
- oneLiner: string (single compelling sentence pitch)
- stage: "idea" | "building" | "testing" | "launched" (current stage)
- tags: string[] (relevant industry/category tags, max 5)
- valuePropositions: string (what problem solved, unique value)
- customerSegments: string (target customers, who you serve)
- channels: string (how you reach/deliver to customers)
- customerRelationships: string (how you interact with customers)
- revenueStreams: string (how you make money)
- keyResources: string (critical assets needed)
- keyActivities: string (most important things you must do)
- keyPartners: string (key partners and suppliers)
- costStructure: string (major cost drivers)
- confidence: number (0-1, your confidence in extraction quality)
- warnings: string[] (any missing or unclear information)
- suggestions: string[] (recommendations to improve the business model)

If any field is not clearly mentioned, leave it undefined. Focus on extracting what's explicitly stated.
Buffalo, NY context: If this is a Buffalo-based business, add "Buffalo" or "Western NY" to tags.`;

const IMAGE_EXTRACTION_PROMPT = `${BMC_EXTRACTION_PROMPT}

This image may contain:
- A Business Model Canvas diagram
- A pitch deck slide
- A wireframe or mockup
- Handwritten notes
- A business plan excerpt

Extract all visible business information and structure it according to the Business Model Canvas format.`;

const TEXT_EXTRACTION_PROMPT = `${BMC_EXTRACTION_PROMPT}

The text may be:
- A pitch or elevator pitch
- Business plan sections
- Interview notes
- Customer research
- Product description

Extract the business model information and structure it accordingly.`;

const MAX_FILE_SIZE = 10 * 1024 * 1024; // 10MB
const SUPPORTED_IMAGE_TYPES = [
  "image/jpeg",
  "image/png",
  "image/jpg",
  "image/webp",
];
const SUPPORTED_TEXT_TYPES = ["text/plain", "text/markdown"];

// ━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━
// FILE VALIDATION
// ━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━

function validateFile(file: File): { valid: boolean; error?: string } {
  if (file.size > MAX_FILE_SIZE) {
    return {
      valid: false,
      error: `File size (${(file.size / 1024 / 1024).toFixed(1)}MB) exceeds maximum allowed size (10MB)`,
    };
  }

  const isImage = SUPPORTED_IMAGE_TYPES.includes(file.type);
  const isText = SUPPORTED_TEXT_TYPES.includes(file.type);
  const isPDF = file.type === "application/pdf";
  const isJSON = file.type === "application/json";

  if (!isImage && !isText && !isPDF && !isJSON) {
    return {
      valid: false,
      error: `Unsupported file type: ${file.type}. Supported types: Images (JPG, PNG), PDF, Text, JSON`,
    };
  }

  return { valid: true };
}

// ━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━
// STAGE MAPPING
// ━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━

/**
 * Maps ProjectStage values to ImportResult stage values
 * ProjectStage has 7 values: idea, research, planning, building, testing, launching, scaling
 * ImportResult stage has 4 values: idea, building, testing, launched
 */
function mapStageToImportStage(
  stage: string | undefined,
): ImportResult["stage"] {
  if (!stage) {
    return undefined;
  }

  const stageMap: Record<string, ImportResult["stage"]> = {
    idea: "idea",
    research: "idea", // Research phase maps to idea
    planning: "building", // Planning phase maps to building
    building: "building",
    testing: "testing",
    launching: "launched", // Launching phase maps to launched
    launched: "launched",
    scaling: "launched", // Scaling phase maps to launched
  };

  return stageMap[stage.toLowerCase()];
}

// ━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━
// FILE READING
// ━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━

async function fileToBase64(file: File): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => {
      const base64 = reader.result as string;
      // Remove data URL prefix
      const base64Data = base64.split(",")[1];
      resolve(base64Data || "");
    };
    reader.onerror = reject;
    reader.readAsDataURL(file);
  });
}

async function fileToText(file: File): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => resolve(reader.result as string);
    reader.onerror = reject;
    reader.readAsText(file);
  });
}

// ━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━
// EXTRACTION FUNCTIONS
// ━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━

async function extractFromImage(file: File): Promise<ImportResult> {
  const base64Data = await fileToBase64(file);

  try {
    const response = await geminiService.analyzeImage({
      imageData: base64Data,
      mimeType: file.type,
      prompt: IMAGE_EXTRACTION_PROMPT,
    });

    return parseGeminiResponse(response, file);
  } catch (error) {
    console.error("Image extraction failed:", error);
    throw new Error(
      `Failed to extract information from image: ${error instanceof Error ? error.message : "Unknown error"}`,
    );
  }
}

async function extractFromText(
  content: string,
  file?: File,
): Promise<ImportResult> {
  try {
    const response = await geminiService.generateStructuredContent({
      prompt: `${TEXT_EXTRACTION_PROMPT}\n\n--- CONTENT TO ANALYZE ---\n${content}`,
    });

    return parseGeminiResponse(response, file, content);
  } catch (error) {
    console.error("Text extraction failed:", error);
    throw new Error(
      `Failed to extract information from text: ${error instanceof Error ? error.message : "Unknown error"}`,
    );
  }
}

async function extractFromJSON(file: File): Promise<ImportResult> {
  const jsonText = await fileToText(file);

  try {
    const data = JSON.parse(jsonText) as Partial<Workspace>;

    // If it's a Buffalo Projects export, use it directly
    if (data.code && data.bmcData) {
      return {
        projectName: data.projectName || "Imported Project",
        description: data.description,
        oneLiner: data.oneLiner,
        stage: mapStageToImportStage(data.stage as string | undefined),
        tags: data.tags || [],
        bmcData: data.bmcData,
        confidence: 1.0,
        extractedFields: Object.keys(data.bmcData || {}),
        warnings: [],
        suggestions: [
          "This is a Buffalo Projects export. All data imported successfully.",
        ],
        originalFile: file,
      };
    }

    // Otherwise, try to intelligently map fields
    return {
      projectName: data.projectName || "Imported Project",
      description: data.description,
      stage: mapStageToImportStage(data.stage as string | undefined),
      tags: data.tags || [],
      bmcData: {
        valuePropositions: data.bmcData?.valuePropositions || "",
        customerSegments: data.bmcData?.customerSegments || "",
        channels: data.bmcData?.channels || "",
        customerRelationships: data.bmcData?.customerRelationships || "",
        revenueStreams: data.bmcData?.revenueStreams ?? "",
        keyResources: data.bmcData?.keyResources ?? "",
        keyActivities: data.bmcData?.keyActivities ?? "",
        keyPartners: data.bmcData?.keyPartners ?? "",
        costStructure: data.bmcData?.costStructure ?? "",
      },
      confidence: 0.8,
      extractedFields: Object.keys(data.bmcData || {}),
      warnings: [
        "JSON structure may not match expected format. Please review imported data.",
      ],
      suggestions: [],
      originalFile: file,
    };
  } catch (error) {
    throw new Error(
      `Invalid JSON file: ${error instanceof Error ? error.message : "Parse error"}`,
    );
  }
}

async function extractFromPDF(file: File): Promise<ImportResult> {
  try {
    // Call server-side PDF parsing API to avoid loading 80MB pdf-parse on client
    const formData = new FormData();
    formData.append("file", file);

    const response = await fetch("/api/import/pdf", {
      method: "POST",
      body: formData,
    });

    if (!response.ok) {
      const error = await response.json();
      throw new Error(error.error || "Failed to parse PDF");
    }

    const { text: pdfText } = await response.json();

    if (!pdfText || pdfText.trim().length < 50) {
      throw new Error(
        "Could not extract meaningful text from PDF. The PDF may be image-based or encrypted.",
      );
    }

    // Use Gemini to extract structured data from PDF text
    const prompt = `Analyze this pitch deck or business document and extract Business Model Canvas information.

PDF Content:
${pdfText.slice(0, 8000)} ${pdfText.length > 8000 ? "...(truncated)" : ""}

Extract and structure the following information in JSON format:
{
  "projectName": "Name of the project/company",
  "oneLiner": "One sentence description (max 100 chars)",
  "description": "Detailed description (2-3 sentences)",
  "stage": "idea|research|planning|building|testing|launching|scaling",
  "tags": ["tag1", "tag2", "tag3"],
  "bmcData": {
    "keyPartners": "Who are the key partners?",
    "keyActivities": "What key activities does the value proposition require?",
    "keyResources": "What key resources does the value proposition require?",
    "valuePropositions": "What value do we deliver to the customer?",
    "customerRelationships": "What type of relationship does each customer segment expect?",
    "channels": "Through which channels do customer segments want to be reached?",
    "customerSegments": "For whom are we creating value? Who are our most important customers?",
    "costStructure": "What are the most important costs? Which key resources/activities are most expensive?",
    "revenueStreams": "For what value are customers willing to pay? How are they currently paying?"
  }
}

Focus on extracting concrete information from the document. If a field is not mentioned, leave it empty.`;

    const geminiResponse = await geminiService.generateContent(prompt);
    return parseGeminiResponse(geminiResponse.text, file);
  } catch (error) {
    console.error("PDF extraction failed:", error);

    // Provide helpful error messages
    if (error instanceof Error) {
      if (error.message.includes("pdf-parse")) {
        throw new Error(
          "Failed to parse PDF. The file may be corrupted or password-protected.",
        );
      } else if (error.message.includes("text")) {
        throw new Error(
          "Could not extract text from PDF. Try converting it to a text file first.",
        );
      }
    }

    throw new Error(
      `Failed to extract information from PDF: ${error instanceof Error ? error.message : "Unknown error"}`,
    );
  }
}

// ━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━
// RESPONSE PARSING
// ━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━

function parseGeminiResponse(
  response: string,
  file?: File,
  originalText?: string,
): ImportResult {
  try {
    // Extract JSON from markdown code blocks if present
    const jsonMatch = response.match(/```(?:json)?\s*(\{[\s\S]*?\})\s*```/);
    const jsonStr = jsonMatch ? jsonMatch[1]! : response;

    const data = JSON.parse(jsonStr) as GeminiExtractionResponse;

    const bmcData: Partial<CanvasState> = {};
    const extractedFields: string[] = [];

    // Map extracted fields to BMC structure
    if (data.valuePropositions) {
      bmcData.valuePropositions = data.valuePropositions;
      extractedFields.push("valuePropositions");
    }
    if (data.customerSegments) {
      bmcData.customerSegments = data.customerSegments;
      extractedFields.push("customerSegments");
    }
    if (data.channels) {
      bmcData.channels = data.channels;
      extractedFields.push("channels");
    }
    if (data.customerRelationships) {
      bmcData.customerRelationships = data.customerRelationships;
      extractedFields.push("customerRelationships");
    }
    if (data.revenueStreams) {
      bmcData.revenueStreams = data.revenueStreams;
      extractedFields.push("revenueStreams");
    }
    if (data.keyResources) {
      bmcData.keyResources = data.keyResources;
      extractedFields.push("keyResources");
    }
    if (data.keyActivities) {
      bmcData.keyActivities = data.keyActivities;
      extractedFields.push("keyActivities");
    }
    if (data.keyPartners) {
      bmcData.keyPartners = data.keyPartners;
      extractedFields.push("keyPartners");
    }
    if (data.costStructure) {
      bmcData.costStructure = data.costStructure;
      extractedFields.push("costStructure");
    }

    return {
      projectName: data.projectName || "Imported Project",
      description: data.description,
      oneLiner: data.oneLiner,
      stage: mapStageToImportStage(data.stage),
      tags: data.tags || [],
      bmcData,
      confidence: data.confidence || 0.7,
      extractedFields,
      warnings: data.warnings || [],
      suggestions: data.suggestions || [],
      originalFile: file,
      originalText,
    };
  } catch (error) {
    console.error("Failed to parse Gemini response:", error);
    console.error("Response was:", response);

    throw new Error(
      `Failed to parse AI response. The AI may have returned unexpected format. Please try again or use manual entry.`,
    );
  }
}

// ━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━
// PUBLIC API
// ━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━

/**
 * Import a project from a file
 */
export async function importFromFile(
  file: File,
  _options: Partial<ImportOptions> = {},
): Promise<ImportResult> {
  // Validate file
  const validation = validateFile(file);
  if (!validation.valid) {
    throw new Error(validation.error);
  }

  // Determine file type and extract accordingly
  if (SUPPORTED_IMAGE_TYPES.includes(file.type)) {
    return extractFromImage(file);
  }

  if (SUPPORTED_TEXT_TYPES.includes(file.type)) {
    const text = await fileToText(file);
    return extractFromText(text, file);
  }

  if (file.type === "application/pdf") {
    return extractFromPDF(file);
  }

  if (file.type === "application/json") {
    return extractFromJSON(file);
  }

  throw new Error(`Unsupported file type: ${file.type}`);
}

/**
 * Import a project from text content
 */
export async function importFromText(
  text: string,
  _options: Partial<ImportOptions> = {},
): Promise<ImportResult> {
  if (!text || text.trim().length === 0) {
    throw new Error("Text content is empty");
  }

  return extractFromText(text);
}

/**
 * Import a project from a URL
 */
export function importFromURL(
  _url: string,
  _options: Partial<ImportOptions> = {},
): Promise<ImportResult> {
  // This would fetch the URL content and extract
  // For now, throw not implemented
  return Promise.reject(
    new Error(
      "URL import is not yet implemented. Please copy and paste the content instead.",
    ),
  );
}

/**
 * Get supported file types for import
 */
export function getSupportedFileTypes(): {
  types: string[];
  accept: string;
  description: string;
} {
  return {
    types: [
      ...SUPPORTED_IMAGE_TYPES,
      ...SUPPORTED_TEXT_TYPES,
      "application/pdf",
      "application/json",
    ],
    accept: "image/*,.pdf,.txt,.md,.json",
    description: "Images (JPG, PNG), PDF, Text, Markdown, or JSON",
  };
}

export const importService = {
  importFromFile,
  importFromText,
  importFromURL,
  getSupportedFileTypes,
};
