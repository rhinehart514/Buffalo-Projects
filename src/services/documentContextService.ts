import { ContextNote, ProjectDocument, Workspace } from "../types";
import { logger } from "../utils/logger";
import DocumentService from "./documentService";

interface DocumentContext {
  summary: string;
  keyInsights: string[];
  relevantSections: Map<string, string[]>; // BMC section -> relevant insights
  tags: string[];
  embeddings?: number[]; // For future semantic search
}

interface WorkspaceDocumentContext {
  documents: DocumentContext[];
  contextNotes: ContextNote[];
  aggregatedInsights: string;
  topKeywords: string[];
  suggestedFocus: string[];
}

class DocumentContextService {
  private static contextCache = new Map<string, WorkspaceDocumentContext>();
  private static readonly CONTEXT_REFRESH_INTERVAL = 5 * 60 * 1000; // 5 minutes
  private static lastRefresh = new Map<string, number>();

  /**
   * Extract comprehensive context from all workspace documents
   */
  static async extractWorkspaceContext(
    workspace: Workspace
  ): Promise<WorkspaceDocumentContext> {
    const cacheKey = workspace.code;
    const now = Date.now();

    // Check cache freshness
    if (
      this.contextCache.has(cacheKey) &&
      this.lastRefresh.get(cacheKey)! > now - this.CONTEXT_REFRESH_INTERVAL
    ) {
      return this.contextCache.get(cacheKey)!;
    }

    try {
      // Extract context from each document
      const documentContexts = await Promise.all(
        workspace.documents.map((doc) =>
          this.extractDocumentContext(workspace.code, doc)
        )
      );

      // Aggregate insights from all documents
      const aggregatedInsights = this.aggregateInsights(
        documentContexts,
        workspace.contextNotes
      );

      // Extract top keywords for better AI prompting
      const topKeywords = this.extractTopKeywords(
        documentContexts,
        workspace.contextNotes
      );

      // Suggest focus areas based on document analysis
      const suggestedFocus = this.generateFocusAreas(
        documentContexts,
        workspace
      );

      const context: WorkspaceDocumentContext = {
        documents: documentContexts,
        contextNotes: workspace.contextNotes,
        aggregatedInsights,
        topKeywords,
        suggestedFocus,
      };

      // Update cache
      this.contextCache.set(cacheKey, context);
      this.lastRefresh.set(cacheKey, now);

      return context;
    } catch (error) {
      logger.error("Failed to extract workspace context:", error);
      return this.getEmptyContext();
    }
  }

  /**
   * Extract context from a single document
   */
  private static async extractDocumentContext(
    projectCode: string,
    document: ProjectDocument
  ): Promise<DocumentContext> {
    try {
      // Get full document content if needed
      const fullDoc = document.content
        ? document
        : DocumentService.getFullDocument(projectCode, document.id);

      if (!fullDoc || !fullDoc.content) {
        return this.getEmptyDocumentContext();
      }

      const content = fullDoc.content;

      // Extract key insights using pattern matching
      const keyInsights = this.extractKeyInsights(content);

      // Map content to relevant BMC sections
      const relevantSections = this.mapContentToBMCSections(content);

      // Generate summary if not already present
      const summary = fullDoc.summary || this.generateSmartSummary(content);

      // Extract meaningful tags
      const tags = this.extractSmartTags(content);

      return {
        summary,
        keyInsights,
        relevantSections,
        tags,
      };
    } catch (error) {
      logger.error("Failed to extract document context:", error);
      return this.getEmptyDocumentContext();
    }
  }

  /**
   * Extract key insights from document content
   */
  private static extractKeyInsights(content: string): string[] {
    const insights: string[] = [];
    const lines = content.split("\n");

    // Patterns that indicate important insights
    const insightPatterns = [
      /(?:key finding|important|critical|essential|must have|requirement|conclusion)[:.]?\s*(.+)/i,
      /(?:we learned|discovered|found that|realized)[:.]?\s*(.+)/i,
      /(?:problem|challenge|opportunity|solution)[:.]?\s*(.+)/i,
      /(?:customer.{0,20}(?:want|need|expect|require))[:.]?\s*(.+)/i,
      /(?:market.{0,20}(?:size|growth|trend|opportunity))[:.]?\s*(.+)/i,
      /(?:revenue|cost|price|budget)[:.]?\s*(.+)/i,
      /(?:competitive advantage|differentiat\w+|unique)[:.]?\s*(.+)/i,
    ];

    for (const line of lines) {
      const trimmed = line.trim();
      if (!trimmed || trimmed.length < 20) {
        continue;
      }

      for (const pattern of insightPatterns) {
        const match = trimmed.match(pattern);
        if (match && match[1]) {
          const insight = match[1].trim();
          if (insight.length > 20 && insight.length < 500) {
            insights.push(insight);
            if (insights.length >= 10) {
              break;
            } // Limit to 10 insights per document
          }
        }
      }
      if (insights.length >= 10) {
        break;
      }
    }

    // Also extract bullet points and numbered lists
    const bulletPoints = content.match(/(?:^|\n)\s*[•\-*]\s+(.+)/gm);
    if (bulletPoints) {
      bulletPoints.forEach((point) => {
        const cleaned = point.replace(/^\s*[•\-*]\s+/, "").trim();
        if (
          cleaned.length > 20 &&
          cleaned.length < 200 &&
          insights.length < 15
        ) {
          insights.push(cleaned);
        }
      });
    }

    return insights.slice(0, 15); // Max 15 insights per document
  }

  /**
   * Map document content to relevant BMC sections
   */
  private static mapContentToBMCSections(
    content: string
  ): Map<string, string[]> {
    const sectionMap = new Map<string, string[]>();

    // Section keywords mapping
    const sectionKeywords = {
      valuePropositions: [
        "value",
        "benefit",
        "solution",
        "offering",
        "product",
        "service",
        "feature",
        "advantage",
        "unique",
        "differentiat",
      ],
      customerSegments: [
        "customer",
        "user",
        "client",
        "audience",
        "market",
        "segment",
        "demographic",
        "persona",
        "target",
        "consumer",
      ],
      channels: [
        "channel",
        "distribution",
        "marketing",
        "sales",
        "reach",
        "communication",
        "platform",
        "social media",
        "website",
        "store",
      ],
      customerRelationships: [
        "relationship",
        "support",
        "service",
        "engagement",
        "retention",
        "loyalty",
        "interaction",
        "community",
        "feedback",
      ],
      revenueStreams: [
        "revenue",
        "income",
        "price",
        "pricing",
        "monetiz",
        "payment",
        "subscription",
        "fee",
        "profit",
        "margin",
      ],
      keyResources: [
        "resource",
        "asset",
        "capability",
        "skill",
        "technology",
        "equipment",
        "intellectual property",
        "patent",
        "team",
        "expertise",
      ],
      keyActivities: [
        "activity",
        "process",
        "operation",
        "development",
        "production",
        "manufacturing",
        "design",
        "marketing",
        "delivery",
      ],
      keyPartners: [
        "partner",
        "supplier",
        "vendor",
        "alliance",
        "collaboration",
        "outsource",
        "network",
        "stakeholder",
        "investor",
      ],
      costStructure: [
        "cost",
        "expense",
        "budget",
        "investment",
        "fixed cost",
        "variable cost",
        "overhead",
        "operational",
        "capital",
      ],
    };

    // Extract sentences relevant to each section
    const sentences = content.match(/[^.!?]+[.!?]+/g) || [];

    for (const [section, keywords] of Object.entries(sectionKeywords)) {
      const relevantContent: string[] = [];

      for (const sentence of sentences) {
        const lowerSentence = sentence.toLowerCase();
        const isRelevant = keywords.some((keyword) =>
          lowerSentence.includes(keyword)
        );

        if (isRelevant && sentence.length > 20 && sentence.length < 500) {
          relevantContent.push(sentence.trim());
          if (relevantContent.length >= 5) {
            break;
          } // Max 5 insights per section
        }
      }

      if (relevantContent.length > 0) {
        sectionMap.set(section, relevantContent);
      }
    }

    return sectionMap;
  }

  /**
   * Generate smart summary of content
   */
  private static generateSmartSummary(content: string): string {
    // Take first paragraph or first 200 characters
    const firstParagraph = content.split("\n\n")[0];
    const summary =
      firstParagraph.length > 200
        ? firstParagraph.substring(0, 197) + "..."
        : firstParagraph;

    return summary.trim();
  }

  /**
   * Extract smart tags from content
   */
  private static extractSmartTags(content: string): string[] {
    const tags = new Set<string>();
    const lowerContent = content.toLowerCase();

    // Industry tags
    const industries = [
      "tech",
      "saas",
      "fintech",
      "edtech",
      "healthtech",
      "ecommerce",
      "marketplace",
    ];
    industries.forEach((industry) => {
      if (lowerContent.includes(industry)) {
        tags.add(industry);
      }
    });

    // Stage tags
    if (lowerContent.includes("mvp") || lowerContent.includes("prototype")) {
      tags.add("mvp");
    }
    if (lowerContent.includes("launch")) {
      tags.add("launch");
    }
    if (lowerContent.includes("growth") || lowerContent.includes("scale")) {
      tags.add("growth");
    }

    // Topic tags
    if (lowerContent.includes("b2b")) {
      tags.add("b2b");
    }
    if (lowerContent.includes("b2c")) {
      tags.add("b2c");
    }
    if (lowerContent.includes("subscription")) {
      tags.add("subscription");
    }
    if (lowerContent.includes("freemium")) {
      tags.add("freemium");
    }

    return Array.from(tags).slice(0, 10); // Max 10 tags
  }

  /**
   * Aggregate insights from all documents and context notes
   */
  private static aggregateInsights(
    documentContexts: DocumentContext[],
    contextNotes: ContextNote[]
  ): string {
    const allInsights: string[] = [];

    // Collect all document insights
    documentContexts.forEach((doc) => {
      allInsights.push(...doc.keyInsights);
    });

    // Add context notes
    contextNotes.forEach((note) => {
      if (note.content.length > 20) {
        allInsights.push(`${note.title}: ${note.content.substring(0, 200)}`);
      }
    });

    // Create a summary paragraph
    if (allInsights.length === 0) {
      return "No document insights available yet.";
    }

    const topInsights = allInsights.slice(0, 5);
    return `Key insights from project documents: ${topInsights.join("; ")}`;
  }

  /**
   * Extract top keywords from all content
   */
  private static extractTopKeywords(
    documentContexts: DocumentContext[],
    contextNotes: ContextNote[]
  ): string[] {
    const wordFreq = new Map<string, number>();

    // Common words to exclude
    const stopWords = new Set([
      "the",
      "a",
      "an",
      "and",
      "or",
      "but",
      "in",
      "on",
      "at",
      "to",
      "for",
      "of",
      "with",
      "by",
      "from",
      "as",
      "is",
      "was",
      "are",
      "were",
      "been",
      "be",
      "have",
      "has",
      "had",
      "do",
      "does",
      "did",
      "will",
      "would",
      "could",
      "should",
      "may",
      "might",
      "must",
      "can",
      "could",
      "shall",
      "should",
      "that",
      "this",
      "these",
      "those",
      "what",
      "which",
      "who",
      "when",
      "where",
      "why",
      "how",
      "it",
      "its",
      "they",
      "them",
      "their",
      "we",
      "us",
      "our",
    ]);

    // Process document insights
    documentContexts.forEach((doc) => {
      const allText = [...doc.keyInsights, doc.summary].join(" ");
      const words = allText.toLowerCase().match(/\b[a-z]+\b/g) || [];

      words.forEach((word) => {
        if (word.length > 3 && !stopWords.has(word)) {
          wordFreq.set(word, (wordFreq.get(word) || 0) + 1);
        }
      });
    });

    // Process context notes
    contextNotes.forEach((note) => {
      const words = note.content.toLowerCase().match(/\b[a-z]+\b/g) || [];
      words.forEach((word) => {
        if (word.length > 3 && !stopWords.has(word)) {
          wordFreq.set(word, (wordFreq.get(word) || 0) + 2); // Weight context notes higher
        }
      });
    });

    // Sort by frequency and return top keywords
    const sorted = Array.from(wordFreq.entries())
      .sort((a, b) => b[1] - a[1])
      .map(([word]) => word)
      .slice(0, 20);

    return sorted;
  }

  /**
   * Generate focus areas based on document analysis
   */
  private static generateFocusAreas(
    documentContexts: DocumentContext[],
    workspace: Workspace
  ): string[] {
    const focusAreas: string[] = [];

    // Check which BMC sections have the most relevant content
    const sectionCoverage = new Map<string, number>();
    documentContexts.forEach((doc) => {
      doc.relevantSections.forEach((insights, section) => {
        sectionCoverage.set(
          section,
          (sectionCoverage.get(section) || 0) + insights.length
        );
      });
    });

    // Find sections with good documentation
    const wellDocumented = Array.from(sectionCoverage.entries())
      .filter(([_, count]) => count > 3)
      .map(([section]) => section);

    // Find empty BMC sections that need attention
    const emptyBMCSections = Object.entries(workspace.bmcData)
      .filter(([_, content]) => !content || content.trim().length < 10)
      .map(([section]) => section);

    // Generate recommendations
    if (wellDocumented.length > 0) {
      focusAreas.push(
        `Strong documentation for: ${wellDocumented.slice(0, 3).join(", ")}`
      );
    }

    if (emptyBMCSections.length > 0) {
      focusAreas.push(
        `Consider completing: ${emptyBMCSections.slice(0, 3).join(", ")}`
      );
    }

    // Check for specific patterns in documents
    const hasCustomerResearch = documentContexts.some((doc) =>
      doc.keyInsights.some(
        (insight) =>
          insight.toLowerCase().includes("customer") ||
          insight.toLowerCase().includes("interview")
      )
    );

    if (hasCustomerResearch) {
      focusAreas.push(
        "Customer research documented - use insights for value proposition"
      );
    }

    const hasFinancialData = documentContexts.some((doc) =>
      doc.keyInsights.some(
        (insight) =>
          insight.toLowerCase().includes("revenue") ||
          insight.toLowerCase().includes("cost") ||
          insight.toLowerCase().includes("price")
      )
    );

    if (hasFinancialData) {
      focusAreas.push(
        "Financial data available - refine revenue streams and cost structure"
      );
    }

    return focusAreas.slice(0, 5); // Max 5 focus areas
  }

  /**
   * Build AI context string from workspace documents
   */
  static async buildAIContext(workspace: Workspace): Promise<string> {
    const context = await this.extractWorkspaceContext(workspace);

    const contextString = `
=== DOCUMENT CONTEXT ===
Project has ${workspace.documents.length} documents and ${
      workspace.contextNotes.length
    } context notes.

Key Insights from Documents:
${context.aggregatedInsights}

Top Keywords: ${context.topKeywords.slice(0, 10).join(", ")}

Suggested Focus Areas:
${context.suggestedFocus.map((area) => `- ${area}`).join("\n")}

Document Summaries:
${context.documents
  .slice(0, 3)
  .map((doc) => `- ${doc.summary}`)
  .join("\n")}
=== END DOCUMENT CONTEXT ===
`;

    return contextString;
  }

  /**
   * Get insights relevant to a specific BMC section
   */
  static async getSectionRelevantInsights(
    workspace: Workspace,
    bmcSection: string
  ): Promise<string[]> {
    const context = await this.extractWorkspaceContext(workspace);
    const insights: string[] = [];

    // Collect insights from all documents for this section
    context.documents.forEach((doc) => {
      const sectionInsights = doc.relevantSections.get(bmcSection);
      if (sectionInsights) {
        insights.push(...sectionInsights);
      }
    });

    // Add relevant context notes
    const sectionKeywords = this.getSectionKeywords(bmcSection);
    context.contextNotes.forEach((note) => {
      const noteRelevant = sectionKeywords.some(
        (keyword) =>
          note.content.toLowerCase().includes(keyword) ||
          note.title.toLowerCase().includes(keyword)
      );

      if (noteRelevant) {
        insights.push(`${note.title}: ${note.content.substring(0, 150)}`);
      }
    });

    return insights.slice(0, 10); // Return top 10 most relevant insights
  }

  private static getSectionKeywords(section: string): string[] {
    const keywordMap: Record<string, string[]> = {
      valuePropositions: ["value", "benefit", "solution", "feature"],
      customerSegments: ["customer", "user", "market", "audience"],
      channels: ["channel", "marketing", "distribution", "sales"],
      customerRelationships: ["relationship", "support", "engagement"],
      revenueStreams: ["revenue", "price", "monetiz", "payment"],
      keyResources: ["resource", "asset", "capability", "skill"],
      keyActivities: ["activity", "process", "operation", "production"],
      keyPartners: ["partner", "supplier", "vendor", "alliance"],
      costStructure: ["cost", "expense", "budget", "investment"],
    };

    return keywordMap[section] || [];
  }

  private static getEmptyContext(): WorkspaceDocumentContext {
    return {
      documents: [],
      contextNotes: [],
      aggregatedInsights: "",
      topKeywords: [],
      suggestedFocus: [],
    };
  }

  private static getEmptyDocumentContext(): DocumentContext {
    return {
      summary: "",
      keyInsights: [],
      relevantSections: new Map(),
      tags: [],
    };
  }

  /**
   * Clear context cache for a workspace
   */
  static clearCache(workspaceCode: string): void {
    this.contextCache.delete(workspaceCode);
    this.lastRefresh.delete(workspaceCode);
  }
}

export default DocumentContextService;
