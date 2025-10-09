import type { Workspace, CanvasState, Pivot } from '../types';
import { logger } from '../utils/logger';

import GeminiService from './geminiService';

interface FieldChange {
  field: keyof CanvasState;
  oldValue: string;
  newValue: string;
  changeType: 'added' | 'removed' | 'modified' | 'major';
  significance: number; // 0-1 scale
}

interface PivotAnalysis {
  pivot: Pivot;
  fieldChanges: FieldChange[];
  aiAnalysis?: string;
  recommendations?: string[];
  impactScore: number; // 0-100
}

class PivotDetectionService {
  private static readonly MINOR_THRESHOLD = 0.2;
  private static readonly MAJOR_THRESHOLD = 0.5;
  private static readonly COMPLETE_THRESHOLD = 0.7;

  /**
   * Detect if a pivot has occurred between two canvas states
   */
  static detectPivot(
    oldState: CanvasState,
    newState: CanvasState,
    workspace: Workspace
  ): PivotAnalysis | null {
    try {
      // Analyze field changes
      const fieldChanges = this.analyzeFieldChanges(oldState, newState);

      if (fieldChanges.length === 0) {
        return null;
      }

      // Calculate pivot magnitude
      const magnitude = this.calculatePivotMagnitude(fieldChanges);

      // Determine if this qualifies as a pivot
      if (magnitude.score < this.MINOR_THRESHOLD) {
        return null; // Too minor to be considered a pivot
      }

      // Create pivot record
      const pivot: Pivot = {
        id: `pivot_${Date.now()}`,
        date: new Date().toISOString(),
        fromVersion: this.getLatestVersionId(workspace),
        toVersion: `v_${Date.now()}`,
        fields: fieldChanges.map(fc => fc.field),
        magnitude: magnitude.level,
        userNotes: this.generatePivotSummary(fieldChanges)
      };

      // Calculate impact score
      const impactScore = this.calculateImpactScore(fieldChanges, workspace);

      return {
        pivot,
        fieldChanges,
        impactScore
      };
    } catch (error) {
      logger.error('Error detecting pivot:', error);
      return null;
    }
  }

  /**
   * Analyze changes between two canvas states
   */
  private static analyzeFieldChanges(
    oldState: CanvasState,
    newState: CanvasState
  ): FieldChange[] {
    const changes: FieldChange[] = [];
    const fields = Object.keys(oldState) as Array<keyof CanvasState>;

    for (const field of fields) {
      const oldValue = oldState[field]?.trim() || '';
      const newValue = newState[field]?.trim() || '';

      if (oldValue === newValue) {continue;}

      const changeType = this.determineChangeType(oldValue, newValue);
      const significance = this.calculateFieldSignificance(field, oldValue, newValue);

      changes.push({
        field,
        oldValue,
        newValue,
        changeType,
        significance
      });
    }

    return changes;
  }

  /**
   * Determine the type of change that occurred
   */
  private static determineChangeType(
    oldValue: string,
    newValue: string
  ): 'added' | 'removed' | 'modified' | 'major' {
    if (!oldValue && newValue) {return 'added';}
    if (oldValue && !newValue) {return 'removed';}

    // Calculate similarity between old and new values
    const similarity = this.calculateTextSimilarity(oldValue, newValue);

    if (similarity < 0.3) {return 'major';} // Complete rewrite
    return 'modified';
  }

  /**
   * Calculate text similarity using Jaccard index
   */
  private static calculateTextSimilarity(text1: string, text2: string): number {
    const words1 = new Set(text1.toLowerCase().split(/\s+/));
    const words2 = new Set(text2.toLowerCase().split(/\s+/));

    const intersection = new Set([...words1].filter(w => words2.has(w)));
    const union = new Set([...words1, ...words2]);

    if (union.size === 0) {return 0;}
    return intersection.size / union.size;
  }

  /**
   * Calculate significance of change for a specific field
   */
  private static calculateFieldSignificance(
    field: keyof CanvasState,
    oldValue: string,
    newValue: string
  ): number {
    // Field weights based on business impact
    const fieldWeights: Record<keyof CanvasState, number> = {
      valuePropositions: 1.0,      // Core to business
      customerSegments: 0.9,        // Critical for market fit
      revenueStreams: 0.85,         // Financial impact
      channels: 0.7,                // Go-to-market strategy
      customerRelationships: 0.65,  // Customer experience
      keyActivities: 0.6,           // Operations
      keyResources: 0.6,            // Capabilities
      keyPartners: 0.55,            // External dependencies
      costStructure: 0.7            // Financial health
    };

    const baseWeight = fieldWeights[field] || 0.5;

    // Calculate change magnitude
    const oldLength = oldValue.length;
    const newLength = newValue.length;
    const lengthChange = Math.abs(oldLength - newLength) / Math.max(oldLength, newLength, 1);

    // Check for complete rewrites
    const similarity = this.calculateTextSimilarity(oldValue, newValue);
    const contentChange = 1 - similarity;

    // Combine factors
    const significance = baseWeight * (0.3 + (lengthChange * 0.3) + (contentChange * 0.4));

    return Math.min(significance, 1); // Cap at 1
  }

  /**
   * Calculate overall pivot magnitude
   */
  private static calculatePivotMagnitude(
    changes: FieldChange[]
  ): { score: number; level: 'minor' | 'major' | 'complete' } {
    if (changes.length === 0) {
      return { score: 0, level: 'minor' };
    }

    // Calculate weighted average of all changes
    const totalSignificance = changes.reduce((sum, change) => sum + change.significance, 0);
    const avgSignificance = totalSignificance / changes.length;

    // Factor in the number of fields changed
    const fieldCoverage = changes.length / 9; // 9 BMC fields
    const score = (avgSignificance * 0.7) + (fieldCoverage * 0.3);

    let level: 'minor' | 'major' | 'complete';
    if (score >= this.COMPLETE_THRESHOLD) {
      level = 'complete';
    } else if (score >= this.MAJOR_THRESHOLD) {
      level = 'major';
    } else {
      level = 'minor';
    }

    return { score, level };
  }

  /**
   * Calculate the business impact score of a pivot
   */
  private static calculateImpactScore(
    changes: FieldChange[],
    workspace: Workspace
  ): number {
    let score = 0;

    // High impact fields
    const highImpactFields = ['valuePropositions', 'customerSegments', 'revenueStreams'];
    const highImpactChanges = changes.filter(c => highImpactFields.includes(c.field));

    if (highImpactChanges.length > 0) {
      score += highImpactChanges.length * 20;
    }

    // Complete rewrites
    const majorChanges = changes.filter(c => c.changeType === 'major');
    score += majorChanges.length * 15;

    // Multiple field changes indicate strategic shift
    if (changes.length >= 4) {
      score += 20;
    }

    // Check if pivot aligns with documented insights
    if (workspace.journal.length > 5) {
      score += 10; // Well-documented pivot
    }

    if (workspace.documents.length > 0) {
      score += 5; // Research-backed pivot
    }

    return Math.min(score, 100); // Cap at 100
  }

  /**
   * Generate AI analysis of the pivot
   */
  static async analyzePivotWithAI(
    pivotAnalysis: PivotAnalysis,
    workspace: Workspace
  ): Promise<{ analysis: string; recommendations: string[] }> {
    try {
      const prompt = this.buildPivotAnalysisPrompt(pivotAnalysis, workspace);
      const response = await GeminiService.generateContent(prompt);

      // Parse AI response
      const analysis = this.extractAnalysis(response.text);
      const recommendations = this.extractRecommendations(response.text);

      return { analysis, recommendations };
    } catch (error) {
      logger.error('Error analyzing pivot with AI:', error);
      return this.getFallbackAnalysis(pivotAnalysis);
    }
  }

  /**
   * Build prompt for AI pivot analysis
   */
  private static buildPivotAnalysisPrompt(
    pivotAnalysis: PivotAnalysis,
    workspace: Workspace
  ): string {
    const changedFields = pivotAnalysis.fieldChanges
      .map(fc => `${fc.field}: ${fc.changeType} (${fc.oldValue.substring(0, 50)}... → ${fc.newValue.substring(0, 50)}...)`)
      .join('\n');

    return `Analyze this business pivot for project "${workspace.projectName}":

Pivot Magnitude: ${pivotAnalysis.pivot.magnitude}
Impact Score: ${pivotAnalysis.impactScore}/100

Changed Fields:
${changedFields}

Project Context:
- Description: ${workspace.description}
- Stage: ${workspace.versions.length} versions created
- Documents: ${workspace.documents.length} research documents
- Journal Entries: ${workspace.journal.length} entries

Provide:
1. A concise analysis of why this pivot occurred (2-3 sentences)
2. The strategic implications of these changes
3. Three specific recommendations for next steps

Format your response as:
ANALYSIS: [your analysis]
IMPLICATIONS: [strategic implications]
RECOMMENDATIONS:
1. [recommendation 1]
2. [recommendation 2]
3. [recommendation 3]`;
  }

  /**
   * Extract analysis from AI response
   */
  private static extractAnalysis(text: string): string {
    const analysisMatch = text.match(/ANALYSIS:\s*(.+?)(?:\n|IMPLICATIONS:|$)/si);
    if (analysisMatch && typeof analysisMatch[1] === 'string') {
      return analysisMatch[1].trim();
    }

    // Fallback: take first paragraph
    const firstParagraph = text.split('\n\n')[0] ?? '';
    return firstParagraph.substring(0, 300);
  }

  /**
   * Extract recommendations from AI response
   */
  private static extractRecommendations(text: string): string[] {
    const recommendations: string[] = [];

    // Look for numbered recommendations
    const numberedMatches = text.match(/\d+\.\s*([^\n]+)/g);
    if (numberedMatches) {
      numberedMatches.forEach(match => {
        const rec = match.replace(/^\d+\.\s*/, '').trim();
        if (rec.length > 10) {
          recommendations.push(rec);
        }
      });
    }

    return recommendations.slice(0, 5);
  }

  /**
   * Generate pivot summary for user notes
   */
  private static generatePivotSummary(changes: FieldChange[]): string {
    const majorFields = changes
      .filter(c => c.significance > 0.5)
      .map(c => this.formatFieldName(c.field));

    if (majorFields.length === 0) {
      return 'Minor adjustments to business model';
    }

    return `Significant changes to ${majorFields.join(', ')}`;
  }

  /**
   * Format field name for display
   */
  private static formatFieldName(field: string): string {
    const names: Record<string, string> = {
      valuePropositions: 'Value Propositions',
      customerSegments: 'Customer Segments',
      channels: 'Channels',
      customerRelationships: 'Customer Relationships',
      revenueStreams: 'Revenue Streams',
      keyResources: 'Key Resources',
      keyActivities: 'Key Activities',
      keyPartners: 'Key Partners',
      costStructure: 'Cost Structure'
    };
    return names[field] || field;
  }

  /**
   * Get latest version ID from workspace
   */
  private static getLatestVersionId(workspace: Workspace): string {
    if (workspace.versions.length === 0) {
      return 'initial';
    }
    return workspace.versions[workspace.versions.length - 1]!.id;
  }

  /**
   * Get fallback analysis when AI is unavailable
   */
  private static getFallbackAnalysis(
    pivotAnalysis: PivotAnalysis
  ): { analysis: string; recommendations: string[] } {
    const fieldCount = pivotAnalysis.fieldChanges.length;
    const majorChanges = pivotAnalysis.fieldChanges.filter(c => c.changeType === 'major');

    let analysis = '';
    if (pivotAnalysis.pivot.magnitude === 'complete') {
      analysis = 'This represents a fundamental shift in the business model, affecting core value propositions and target markets.';
    } else if (pivotAnalysis.pivot.magnitude === 'major') {
      analysis = `Significant strategic adjustments across ${fieldCount} key areas of the business model.`;
    } else {
      analysis = 'Incremental improvements and refinements to the existing business model.';
    }

    const recommendations = [
      'Document the reasons for this pivot in your project journal',
      'Review customer feedback to validate these changes',
      'Update your MVP plan to reflect the new direction'
    ];

    if (majorChanges.length > 0) {
      recommendations[0] = 'Conduct customer interviews to validate the new value proposition';
    }

    return { analysis, recommendations };
  }

  /**
   * Get all pivots for a workspace with analysis
   */
  static getAllPivotsWithAnalysis(workspace: Workspace): Promise<PivotAnalysis[]> {
    const analyses: PivotAnalysis[] = [];

    for (const pivot of workspace.pivots) {
      try {
        // Reconstruct field changes if possible
        const fromVersion = workspace.versions.find(v => v.id === pivot.fromVersion);
        const toVersion = workspace.versions.find(v => v.id === pivot.toVersion);

        if (fromVersion && toVersion) {
          const fieldChanges = this.analyzeFieldChanges(
            fromVersion.bmcData,
            toVersion.bmcData
          );

          const impactScore = this.calculateImpactScore(fieldChanges, workspace);

          analyses.push({
            pivot,
            fieldChanges,
            ...(pivot.aiAnalysis ? { aiAnalysis: pivot.aiAnalysis } : {}),
            impactScore
          });
        }
      } catch (error) {
        logger.error('Error analyzing historical pivot:', error);
      }
    }

    return Promise.resolve(analyses);
  }
}

export default PivotDetectionService;
