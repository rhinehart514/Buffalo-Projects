import { Workspace, CanvasState, Pivot } from '../types';
import { ProjectService } from './projectService';
import PivotDetectionService from './pivotDetectionService';
import DocumentContextService from './documentContextService';
import { logger } from '../utils/logger';

/**
 * Enhanced Project Service with Pivot Detection and Document Context
 */
export class EnhancedProjectService extends ProjectService {
  /**
   * Update BMC data with automatic pivot detection and AI analysis
   */
  static async updateBMCDataWithPivotDetection(
    code: string,
    newBMCData: CanvasState
  ): Promise<{
    workspace: Workspace | null;
    pivotDetected: boolean;
    pivotAnalysis?: any;
  }> {
    try {
      const workspace = await this.getWorkspace(code);
      if (!workspace) {
        return { workspace: null, pivotDetected: false };
      }

      const oldBMCData = { ...workspace.bmcData };

      // Update the BMC data
      const updatedWorkspace = this.updateBMCData(code, newBMCData, true);
      if (!updatedWorkspace) {
        return { workspace: null, pivotDetected: false };
      }

      // Detect pivot
      const pivotAnalysis = PivotDetectionService.detectPivot(
        oldBMCData,
        newBMCData,
        updatedWorkspace
      );

      if (pivotAnalysis) {
        // Get AI analysis for the pivot
        const aiAnalysis = await PivotDetectionService.analyzePivotWithAI(
          pivotAnalysis,
          updatedWorkspace
        );

        // Add AI analysis to the pivot
        pivotAnalysis.pivot.aiAnalysis = aiAnalysis.analysis;
        pivotAnalysis.aiAnalysis = aiAnalysis.analysis;
        pivotAnalysis.recommendations = aiAnalysis.recommendations;

        // Add pivot to workspace
        updatedWorkspace.pivots.push(pivotAnalysis.pivot);
        this.saveWorkspace(updatedWorkspace);

        // Clear document context cache to force refresh
        DocumentContextService.clearCache(updatedWorkspace.code);

        return {
          workspace: updatedWorkspace,
          pivotDetected: true,
          pivotAnalysis
        };
      }

      return {
        workspace: updatedWorkspace,
        pivotDetected: false
      };
    } catch (error) {
      logger.error('Error in updateBMCDataWithPivotDetection:', error);
      return {
        workspace: null,
        pivotDetected: false
      };
    }
  }

  /**
   * Get AI-enhanced workspace context
   */
  static async getEnhancedWorkspaceContext(code: string): Promise<{
    workspace: Workspace | null;
    documentContext?: any;
    sectionInsights: Map<string, string[]>;
  }> {
    try {
      const workspace = await this.getWorkspace(code);
      if (!workspace) {
        return {
          workspace: null,
          sectionInsights: new Map()
        };
      }

      // Extract document context
      const documentContext = await DocumentContextService.extractWorkspaceContext(workspace);

      // Get section-specific insights
      const sectionInsights = new Map<string, string[]>();
      const bmcSections = [
        'valuePropositions',
        'customerSegments',
        'channels',
        'customerRelationships',
        'revenueStreams',
        'keyResources',
        'keyActivities',
        'keyPartners',
        'costStructure'
      ];

      for (const section of bmcSections) {
        const insights = await DocumentContextService.getSectionRelevantInsights(
          workspace,
          section
        );
        sectionInsights.set(section, insights);
      }

      return {
        workspace,
        documentContext,
        sectionInsights
      };
    } catch (error) {
      logger.error('Error in getEnhancedWorkspaceContext:', error);
      return {
        workspace: null,
        sectionInsights: new Map()
      };
    }
  }

  /**
   * Analyze workspace pivot patterns
   */
  static analyzePivotPatterns(workspace: Workspace): {
    totalPivots: number;
    pivotFrequency: string;
    mostChangedFields: string[];
    pivotTrend: 'increasing' | 'stable' | 'decreasing';
    recommendations: string[];
  } {
    const pivots = workspace.pivots;

    if (pivots.length === 0) {
      return {
        totalPivots: 0,
        pivotFrequency: 'No pivots yet',
        mostChangedFields: [],
        pivotTrend: 'stable',
        recommendations: [
          'Continue validating your business model with customers',
          'Document key learnings in your project journal',
          'Consider running customer interviews to validate assumptions'
        ]
      };
    }

    // Calculate frequency
    const firstPivot = new Date(pivots[0].date);
    const lastPivot = new Date(pivots[pivots.length - 1].date);
    const daysDiff = Math.ceil((lastPivot.getTime() - firstPivot.getTime()) / (1000 * 60 * 60 * 24));
    const frequency = daysDiff > 0 ? (pivots.length / daysDiff) * 30 : pivots.length; // Per month

    let frequencyText = '';
    if (frequency < 1) {
      frequencyText = 'Less than once per month';
    } else if (frequency < 4) {
      frequencyText = 'A few times per month';
    } else {
      frequencyText = 'Frequently (weekly or more)';
    }

    // Find most changed fields
    const fieldCounts = new Map<string, number>();
    pivots.forEach(pivot => {
      pivot.fields.forEach(field => {
        fieldCounts.set(field, (fieldCounts.get(field) || 0) + 1);
      });
    });

    const mostChangedFields = Array.from(fieldCounts.entries())
      .sort((a, b) => b[1] - a[1])
      .slice(0, 3)
      .map(([field]) => field);

    // Analyze trend
    let pivotTrend: 'increasing' | 'stable' | 'decreasing' = 'stable';
    if (pivots.length >= 3) {
      const recentPivots = pivots.slice(-3);
      const recentDates = recentPivots.map(p => new Date(p.date).getTime());
      const intervals = [];
      for (let i = 1; i < recentDates.length; i++) {
        intervals.push(recentDates[i] - recentDates[i - 1]);
      }

      if (intervals[1] < intervals[0] * 0.7) {
        pivotTrend = 'increasing';
      } else if (intervals[1] > intervals[0] * 1.3) {
        pivotTrend = 'decreasing';
      }
    }

    // Generate recommendations
    const recommendations: string[] = [];

    if (pivotTrend === 'increasing') {
      recommendations.push('Your pivot frequency is increasing - ensure changes are data-driven');
      recommendations.push('Consider longer validation cycles before making changes');
    } else if (pivotTrend === 'decreasing') {
      recommendations.push('Your model is stabilizing - focus on execution and growth');
      recommendations.push('Continue monitoring key metrics for validation');
    }

    if (mostChangedFields.includes('valuePropositions')) {
      recommendations.push('Value proposition changes detected - validate with target customers');
    }

    if (mostChangedFields.includes('customerSegments')) {
      recommendations.push('Customer segment pivots detected - ensure product-market fit');
    }

    if (frequency > 4) {
      recommendations.push('High pivot frequency - consider more thorough validation before changes');
    }

    return {
      totalPivots: pivots.length,
      pivotFrequency: frequencyText,
      mostChangedFields,
      pivotTrend,
      recommendations: recommendations.slice(0, 3)
    };
  }

  /**
   * Get pivot insights for display
   */
  static async getPivotInsights(workspace: Workspace): Promise<{
    recentPivots: Pivot[];
    upcomingMilestones: string[];
    suggestedValidations: string[];
  }> {
    const recentPivots = workspace.pivots.slice(-3).reverse();

    // Analyze current state for potential upcoming pivots
    const upcomingMilestones: string[] = [];
    const suggestedValidations: string[] = [];

    // Check BMC completion
    const emptyFields = Object.entries(workspace.bmcData)
      .filter(([_, value]) => !value || value.trim().length < 10)
      .map(([field]) => field);

    if (emptyFields.length > 0) {
      upcomingMilestones.push(`Complete ${emptyFields[0]} section`);
      suggestedValidations.push(`Research needed for ${emptyFields[0]}`);
    }

    // Check interview status
    if (!workspace.interviews || workspace.interviews.length < 5) {
      upcomingMilestones.push('Conduct 5 customer interviews');
      suggestedValidations.push('Schedule customer discovery calls');
    }

    // Check document status
    if (workspace.documents.length === 0) {
      upcomingMilestones.push('Upload market research documents');
      suggestedValidations.push('Document competitive analysis');
    }

    // Check MVP status
    if (workspace.mvpPlan && workspace.mvpPlan.features) {
      const inProgress = workspace.mvpPlan.features.filter(f => f.status === 'in-progress');
      if (inProgress.length > 0) {
        upcomingMilestones.push(`Complete MVP feature: ${inProgress[0].name}`);
      }
    }

    return {
      recentPivots,
      upcomingMilestones: upcomingMilestones.slice(0, 3),
      suggestedValidations: suggestedValidations.slice(0, 3)
    };
  }

  /**
   * Generate pivot report for workspace
   */
  static async generatePivotReport(workspace: Workspace): Promise<string> {
    const patterns = this.analyzePivotPatterns(workspace);
    const insights = await this.getPivotInsights(workspace);

    const report = `
# Pivot Analysis Report
## Project: ${workspace.projectName}

### Summary
- **Total Pivots**: ${patterns.totalPivots}
- **Frequency**: ${patterns.pivotFrequency}
- **Trend**: ${patterns.pivotTrend}
- **Most Changed Areas**: ${patterns.mostChangedFields.join(', ')}

### Recent Pivots
${insights.recentPivots.map(pivot =>
  `- **${pivot.magnitude} pivot** (${new Date(pivot.date).toLocaleDateString()})
   ${pivot.userNotes || 'No description'}
   Fields: ${pivot.fields.join(', ')}
   ${pivot.aiAnalysis ? `AI Analysis: ${pivot.aiAnalysis}` : ''}`
).join('\n')}

### Recommendations
${patterns.recommendations.map(rec => `- ${rec}`).join('\n')}

### Next Steps
${insights.upcomingMilestones.map(milestone => `- [ ] ${milestone}`).join('\n')}

### Validation Tasks
${insights.suggestedValidations.map(task => `- ${task}`).join('\n')}

---
*Generated: ${new Date().toLocaleString()}*
`;

    return report;
  }
}

export default EnhancedProjectService;