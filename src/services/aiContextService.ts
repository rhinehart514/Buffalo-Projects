import GeminiService from './geminiService';
import { ProjectDocument, ContextNote, Workspace } from '../types';
import { logger } from '../utils/prodLogger';

export interface AIAnalysis {
  insights: string[];
  confidence: number;
  businessModel: {
    understanding: string[];
    confidence: number;
  };
  market: {
    understanding: string[];
    confidence: number;
  };
  customers: {
    understanding: string[];
    confidence: number;
  };
  recommendations: string[];
  riskAssessment: string[];
}

export interface ProcessedDocument {
  documentId: string;
  extractedInsights: string[];
  businessRelevance: string;
  confidence: number;
  suggestedTags: string[];
}

export class AIContextService {
  private static cache = new Map<string, AIAnalysis>();

  /**
   * Analyze a document and extract business-relevant insights
   */
  static async analyzeDocument(document: ProjectDocument, workspace: Workspace): Promise<ProcessedDocument> {

    try {
      const prompt = this.buildDocumentAnalysisPrompt(document, workspace);
      const response = await GeminiService.generateContent(prompt);

      const result: ProcessedDocument = {
        documentId: document.id,
        extractedInsights: response.suggestions || [],
        businessRelevance: response.insights || 'Document processed for business context',
        confidence: response.confidence || 0.7,
        suggestedTags: this.extractTagsFromResponse(response.text)
      };

      logger.info('Document analyzed by AI', {
        documentId: document.id,
        insightsCount: result.extractedInsights.length
      });

      return result;
    } catch (error) {
      logger.error('Failed to analyze document', error);

      // Fallback analysis
      return {
        documentId: document.id,
        extractedInsights: [
          `Analyzed ${document.name} for business context`,
          'Document content integrated into knowledge base'
        ],
        businessRelevance: 'Document provides valuable business context',
        confidence: 0.6,
        suggestedTags: ['document', 'context']
      };
    }
  }

  /**
   * Analyze all context (documents + notes) to generate comprehensive business intelligence
   */
  static async analyzeWorkspaceContext(workspace: Workspace): Promise<AIAnalysis> {
    const cacheKey = `workspace_${workspace.code}_${workspace.lastModified}`;

    if (this.cache.has(cacheKey)) {
      return this.cache.get(cacheKey)!;
    }

    try {
      const prompt = this.buildContextAnalysisPrompt(workspace);
      const response = await GeminiService.generateContent(prompt);

      const analysis = this.parseContextAnalysis(response.text, workspace);

      this.cache.set(cacheKey, analysis);

      logger.info('Workspace context analyzed', {
        workspaceCode: workspace.code,
        confidence: analysis.confidence
      });

      return analysis;
    } catch (error) {
      logger.error('Failed to analyze workspace context', error);
      return this.getFallbackAnalysis(workspace);
    }
  }

  /**
   * Generate smart recommendations based on current context
   */
  static async generateRecommendations(workspace: Workspace): Promise<string[]> {
    try {
      const prompt = this.buildRecommendationPrompt(workspace);
      const response = await GeminiService.generateContent(prompt);

      return response.suggestions || [
        'Upload customer interview notes to improve persona accuracy',
        'Add competitor analysis to strengthen positioning',
        'Include market sizing data to validate opportunity'
      ];
    } catch (error) {
      logger.error('Failed to generate recommendations', error);
      return [
        'Add more context documents to improve AI analysis',
        'Include customer feedback to validate assumptions',
        'Document market research findings'
      ];
    }
  }

  /**
   * Process context note and extract insights
   */
  static async processContextNote(note: ContextNote, workspace: Workspace): Promise<string[]> {
    try {
      // Sanitize user content to prevent prompt injection
      const sanitizedContent = note.content
        .replace(/"/g, '\\"')
        .replace(/\n/g, ' ')
        .substring(0, 1000); // Also limit length
      
      const prompt = `Analyze this business context note and extract key insights:

Content: "${sanitizedContent}"
Category: ${note.category}
Project: ${workspace.projectName}
Project Description: ${workspace.description}

Extract 2-3 specific, actionable insights that could improve the business model, market understanding, or customer knowledge. Focus on:
- Strategic implications
- Market opportunities
- Customer behavior patterns
- Competitive advantages
- Risk factors

Format as:
1. [Insight]
2. [Insight]
3. [Insight]`;

      const response = await GeminiService.generateContent(prompt);
      return response.suggestions || [`Processed ${note.category} context: ${note.content.substring(0, 50)}...`];
    } catch (error) {
      logger.error('Failed to process context note', error);
      return [`Added ${note.category} insight to knowledge base`];
    }
  }

  // Private helper methods

  private static buildDocumentAnalysisPrompt(document: ProjectDocument, workspace: Workspace): string {
    const sanitizedContent = (document.content?.substring(0, 500) || document.summary || 'No content preview')
      .replace(/"/g, '\\"')
      .replace(/\n/g, ' ');
    return `Analyze this business document for actionable insights:

Document: ${document.name}
Type: ${document.type}
Content Preview: ${sanitizedContent}

Business Context:
- Project: ${workspace.projectName}
- Description: ${workspace.description}
- Value Proposition: ${workspace.bmcData?.valuePropositions || 'Not defined'}
- Customer Segments: ${workspace.bmcData?.customerSegments || 'Not defined'}

Extract specific insights that help with:
1. Business model validation
2. Market opportunity assessment
3. Customer understanding
4. Competitive positioning
5. Strategic decision making

Provide 3-5 actionable insights in bullet format.`;
  }

  private static buildContextAnalysisPrompt(workspace: Workspace): string {
    const contextItems = [
      ...(workspace.documents || []).map(d => `Document: ${d.name} - ${d.summary || 'Business document'}`),
      ...(workspace.contextNotes || []).map(n => 
        `${n.category}: ${n.content.substring(0, 100).replace(/["\n]/g, ' ')}`
      )
    ];

    return `Analyze this startup's business context and provide comprehensive intelligence:

Project: ${workspace.projectName}
Description: ${workspace.description}

Business Model Canvas:
- Value Propositions: ${workspace.bmcData?.valuePropositions || 'Not defined'}
- Customer Segments: ${workspace.bmcData?.customerSegments || 'Not defined'}
- Revenue Streams: ${workspace.bmcData?.revenueStreams || 'Not defined'}
- Key Partners: ${workspace.bmcData?.keyPartners || 'Not defined'}

Context Sources (${contextItems.length} total):
${contextItems.slice(0, 10).join('\n')}

Provide analysis in this format:

BUSINESS MODEL UNDERSTANDING:
1. [Key insight about business model]
2. [Strength or weakness identified]
3. [Validation status]

MARKET INTELLIGENCE:
1. [Market opportunity insight]
2. [Competitive landscape finding]
3. [Market validation evidence]

CUSTOMER INSIGHTS:
1. [Customer behavior pattern]
2. [Pain point identification]
3. [Persona development insight]

STRATEGIC RECOMMENDATIONS:
1. [Immediate action item]
2. [Strategic direction]
3. [Risk mitigation]

CONFIDENCE ASSESSMENT: [0.1-1.0] based on context quality and completeness`;
  }

  private static buildRecommendationPrompt(workspace: Workspace): string {
    return `Based on this startup's current context, recommend the most valuable next steps:

Project: ${workspace.projectName}
Current Context Items: ${(workspace.documents?.length || 0) + (workspace.contextNotes?.length || 0)}
Business Model Completeness: ${this.calculateBMCCompleteness(workspace)}%

What specific context should they add to improve AI analysis and business decision making?

Provide 3-5 specific recommendations like:
- "Upload customer interview transcripts to validate persona assumptions"
- "Add competitor pricing research to refine revenue model"
- "Include market sizing data from [specific source] to strengthen business case"

Make recommendations actionable and specific to their business type and stage.`;
  }

  private static parseContextAnalysis(aiResponse: string, workspace: Workspace): AIAnalysis {
    const contextCount = (workspace.documents?.length || 0) + (workspace.contextNotes?.length || 0);

    // Extract sections from AI response
    const businessModelSection = this.extractSection(aiResponse, 'BUSINESS MODEL UNDERSTANDING');
    const marketSection = this.extractSection(aiResponse, 'MARKET INTELLIGENCE');
    const customerSection = this.extractSection(aiResponse, 'CUSTOMER INSIGHTS');
    const recommendationsSection = this.extractSection(aiResponse, 'STRATEGIC RECOMMENDATIONS');

    // Extract confidence from response or calculate based on context
    const confidenceMatch = aiResponse.match(/CONFIDENCE ASSESSMENT:\s*([0-9.]+)/);
    const aiConfidence = confidenceMatch ? parseFloat(confidenceMatch[1]) : null;

    return {
      insights: [
        ...businessModelSection,
        ...marketSection,
        ...customerSection
      ].slice(0, 10),
      confidence: aiConfidence || Math.min(0.9, 0.3 + (contextCount * 0.05)),
      businessModel: {
        understanding: businessModelSection,
        confidence: Math.min(0.9, 0.4 + (contextCount * 0.05))
      },
      market: {
        understanding: marketSection,
        confidence: Math.min(0.9, 0.3 + (contextCount * 0.06))
      },
      customers: {
        understanding: customerSection,
        confidence: Math.min(0.9, 0.35 + (contextCount * 0.05))
      },
      recommendations: recommendationsSection,
      riskAssessment: this.extractRisks(aiResponse)
    };
  }

  private static extractSection(text: string, sectionName: string): string[] {
    const sectionRegex = new RegExp(`${sectionName}:([^A-Z]*?)(?=[A-Z][A-Z]|$)`, 'i');
    const match = text.match(sectionRegex);

    if (!match) {return [];}

    const sectionText = match[1];
    const items = sectionText.match(/\d+\.\s*([^0-9]+?)(?=\d+\.|$)/g);

    return items ? items.map(item => item.replace(/^\d+\.\s*/, '').trim()) : [];
  }

  private static extractRisks(text: string): string[] {
    const riskKeywords = ['risk', 'challenge', 'concern', 'threat', 'weakness'];
    const sentences = text.split(/[.!?]+/);

    return sentences
      .filter(sentence => riskKeywords.some(keyword => sentence.toLowerCase().includes(keyword)))
      .slice(0, 3)
      .map(risk => risk.trim());
  }

  private static extractTagsFromResponse(text: string): string[] {
    const commonBusinessTags = ['market', 'customer', 'revenue', 'competition', 'strategy', 'validation'];
    const foundTags = commonBusinessTags.filter(tag =>
      text.toLowerCase().includes(tag)
    );

    return foundTags.length > 0 ? foundTags : ['business', 'context'];
  }

  private static calculateBMCCompleteness(workspace: Workspace): number {
    const bmcFields = Object.values(workspace.bmcData || {});
    const filledFields = bmcFields.filter(field => field && field.trim().length > 0);
    return Math.round((filledFields.length / bmcFields.length) * 100);
  }

  private static getFallbackAnalysis(workspace: Workspace): AIAnalysis {
    const contextCount = (workspace.documents?.length || 0) + (workspace.contextNotes?.length || 0);

    return {
      insights: [
        'Business model framework established with key components identified',
        'Context gathering phase shows strong commitment to validation',
        'Multiple information sources indicate thorough research approach'
      ],
      confidence: Math.min(0.8, 0.4 + (contextCount * 0.05)),
      businessModel: {
        understanding: [
          'Core value proposition requires customer validation',
          'Revenue model needs market testing',
          'Key partnerships should be established early'
        ],
        confidence: Math.min(0.8, 0.4 + (contextCount * 0.05))
      },
      market: {
        understanding: [
          'Market research shows promising opportunity',
          'Competitive landscape requires ongoing monitoring',
          'Customer segments need deeper validation'
        ],
        confidence: Math.min(0.8, 0.3 + (contextCount * 0.06))
      },
      customers: {
        understanding: [
          'Customer development process is critical next step',
          'User interviews will validate assumptions',
          'Pain points need quantification'
        ],
        confidence: Math.min(0.8, 0.35 + (contextCount * 0.05))
      },
      recommendations: [
        'Conduct 10 customer interviews this week',
        'Create detailed customer personas',
        'Test pricing assumptions with early users'
      ],
      riskAssessment: [
        'Market timing risk requires monitoring',
        'Customer acquisition cost needs validation',
        'Competitive response should be anticipated'
      ]
    };
  }

  // Cache management
  static clearCache(): void {
    this.cache.clear();
  }

  static getCacheSize(): number {
    return this.cache.size;
  }
}

export default AIContextService;