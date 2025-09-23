import { Workspace, CanvasState, LeanCanvasData, InterviewSession, MVPPlan } from '../types';

// Tool completion criteria and workflow logic
export interface ToolCompletionStatus {
  toolId: string;
  completionPercentage: number;
  isComplete: boolean;
  completedCriteria: string[];
  missingSections: string[];
  nextSuggestions: string[];
}

export interface WorkflowPhase {
  id: string;
  name: string;
  description: string;
  icon: string;
  tools: string[];
  completionCriteria: {
    toolId: string;
    minCompletion: number;
    required: boolean;
  }[];
  unlockNextPhase: number; // percentage of phase completion required
}

export interface WorkflowSuggestion {
  type: 'next-tool' | 'complete-section' | 'validate-assumption' | 'pivot-consideration';
  priority: 'high' | 'medium' | 'low';
  title: string;
  description: string;
  actionText: string;
  toolId?: string;
  sectionId?: string;
  context?: string;
}

export const ENTREPRENEURSHIP_WORKFLOW: WorkflowPhase[] = [
  {
    id: 'discovery',
    name: 'Discover & Define',
    description: 'Define your idea and understand the market opportunity',
    icon: 'search',
    tools: ['context-setup', 'business-canvas', 'documents'],
    completionCriteria: [
      { toolId: 'context-setup', minCompletion: 100, required: true },
      { toolId: 'business-canvas', minCompletion: 40, required: true }
    ],
    unlockNextPhase: 70
  },
  {
    id: 'validation',
    name: 'Validate & Research',
    description: 'Test your assumptions through customer research',
    icon: 'target',
    tools: ['lean-canvas', 'customer-interviews', 'context-notes'],
    completionCriteria: [
      { toolId: 'lean-canvas', minCompletion: 60, required: true },
      { toolId: 'customer-interviews', minCompletion: 30, required: true }
    ],
    unlockNextPhase: 60
  },
  {
    id: 'planning',
    name: 'Plan & Design',
    description: 'Design your solution and plan your MVP',
    icon: 'clipboard',
    tools: ['mvp-planner', 'business-canvas', 'journal'],
    completionCriteria: [
      { toolId: 'mvp-planner', minCompletion: 50, required: true },
      { toolId: 'business-canvas', minCompletion: 80, required: false }
    ],
    unlockNextPhase: 70
  },
  {
    id: 'execution',
    name: 'Build & Launch',
    description: 'Execute your plan and iterate based on feedback',
    icon: 'rocket',
    tools: ['mvp-planner', 'customer-interviews', 'journal'],
    completionCriteria: [
      { toolId: 'mvp-planner', minCompletion: 80, required: true }
    ],
    unlockNextPhase: 100
  }
];

export class WorkflowService {
  // Calculate completion status for each tool
  static getToolCompletion(workspace: Workspace): Record<string, ToolCompletionStatus> {
    const completions: Record<string, ToolCompletionStatus> = {};

    // Context Setup Completion
    completions['context-setup'] = this.calculateContextSetupCompletion(workspace);
    
    // Business Model Canvas Completion
    completions['business-canvas'] = this.calculateCanvasCompletion(workspace.bmcData, 'business-canvas');
    
    // Lean Canvas Completion
    completions['lean-canvas'] = this.calculateLeanCanvasCompletion(workspace.leanCanvasData);
    
    // Customer Interviews Completion
    completions['customer-interviews'] = this.calculateInterviewsCompletion(workspace.interviews);
    
    // MVP Planner Completion
    completions['mvp-planner'] = this.calculateMVPCompletion(workspace.mvpPlan);
    
    // Journal Completion
    completions['journal'] = this.calculateJournalCompletion(workspace.journal);
    
    // Documents Completion
    completions['documents'] = this.calculateDocumentsCompletion(workspace.documents);
    
    // Context Notes Completion
    completions['context-notes'] = this.calculateContextNotesCompletion(workspace.contextNotes);

    return completions;
  }

  // Get current workflow phase and progress
  static getCurrentWorkflowStatus(workspace: Workspace) {
    const toolCompletions = this.getToolCompletion(workspace);
    let currentPhase = ENTREPRENEURSHIP_WORKFLOW[0];
    let phaseIndex = 0;

    // Find the current phase based on completion
    for (let i = 0; i < ENTREPRENEURSHIP_WORKFLOW.length; i++) {
      const phase = ENTREPRENEURSHIP_WORKFLOW[i];
      const phaseCompletion = this.calculatePhaseCompletion(phase, toolCompletions);
      
      if (phaseCompletion.percentage < phase.unlockNextPhase) {
        currentPhase = phase;
        phaseIndex = i;
        break;
      }
      
      // If we're at the last phase or this phase isn't complete enough to unlock next
      if (i === ENTREPRENEURSHIP_WORKFLOW.length - 1) {
        currentPhase = phase;
        phaseIndex = i;
        break;
      }
    }

    const phaseCompletion = this.calculatePhaseCompletion(currentPhase, toolCompletions);
    const nextPhase = phaseIndex < ENTREPRENEURSHIP_WORKFLOW.length - 1 ? ENTREPRENEURSHIP_WORKFLOW[phaseIndex + 1] : null;

    return {
      currentPhase,
      nextPhase,
      phaseCompletion,
      overallProgress: this.calculateOverallProgress(toolCompletions),
      toolCompletions,
      suggestions: this.generateWorkflowSuggestions(workspace, currentPhase, toolCompletions)
    };
  }

  // Calculate completion for specific tools
  private static calculateContextSetupCompletion(workspace: Workspace): ToolCompletionStatus {
    const criteria = [];
    const missing = [];
    let score = 0;

    // Check if project goals are set
    if (workspace.description && workspace.description.length > 20) {
      criteria.push('Project goals defined');
      score += 25;
    } else {
      missing.push('Project goals');
    }

    // Check if context notes exist
    if (workspace.contextNotes && workspace.contextNotes.length > 0) {
      criteria.push('Context notes added');
      score += 25;
    } else {
      missing.push('Context notes');
    }

    // Check if target customer is defined (look in canvas or notes)
    const hasCustomerInfo = workspace.bmcData.customerSegments?.length > 10 || 
                           workspace.contextNotes?.some(note => 
                             note.category === 'customer' || 
                             note.content.toLowerCase().includes('customer')
                           );
    if (hasCustomerInfo) {
      criteria.push('Target customer defined');
      score += 25;
    } else {
      missing.push('Target customer');
    }

    // Check if assumptions are documented
    const hasAssumptions = workspace.contextNotes?.some(note => 
      note.content.toLowerCase().includes('assumption') || 
      note.category === 'insight'
    );
    if (hasAssumptions) {
      criteria.push('Key assumptions documented');
      score += 25;
    } else {
      missing.push('Key assumptions');
    }

    const suggestions = [];
    if (score < 100) {
      if (missing.includes('Project goals')) {
        suggestions.push('Define clear project goals and objectives');
      }
      if (missing.includes('Context notes')) {
        suggestions.push('Add context notes about your market research');
      }
      if (missing.includes('Target customer')) {
        suggestions.push('Define your target customer segments');
      }
    }

    return {
      toolId: 'context-setup',
      completionPercentage: score,
      isComplete: score >= 80,
      completedCriteria: criteria,
      missingSections: missing,
      nextSuggestions: suggestions
    };
  }

  private static calculateCanvasCompletion(canvasData: CanvasState, toolId: string): ToolCompletionStatus {
    const sections = Object.entries(canvasData);
    const completedSections = sections.filter(([_, value]) => value && value.trim().length > 0);
    const completionPercentage = Math.round((completedSections.length / sections.length) * 100);
    
    const completedCriteria = completedSections.map(([key]) => this.formatSectionName(key));
    const missingSections = sections
      .filter(([_, value]) => !value || value.trim().length === 0)
      .map(([key]) => this.formatSectionName(key));

    const suggestions = [];
    if (completionPercentage < 100) {
      // Prioritize core sections
      const coreSections = ['valuePropositions', 'customerSegments', 'keyActivities'];
      const missingCore = coreSections.filter(section => !canvasData[section as keyof CanvasState]?.trim());
      
      if (missingCore.length > 0) {
        suggestions.push(`Focus on core sections: ${missingCore.map(s => this.formatSectionName(s)).join(', ')}`);
      } else {
        suggestions.push('Complete remaining canvas sections for full business model');
      }
    }

    return {
      toolId,
      completionPercentage,
      isComplete: completionPercentage >= 70,
      completedCriteria,
      missingSections,
      nextSuggestions: suggestions
    };
  }

  private static calculateLeanCanvasCompletion(leanCanvasData?: LeanCanvasData): ToolCompletionStatus {
    if (!leanCanvasData) {
      return {
        toolId: 'lean-canvas',
        completionPercentage: 0,
        isComplete: false,
        completedCriteria: [],
        missingSections: ['Problem', 'Solution', 'Key Metrics', 'Unique Value Proposition', 'Unfair Advantage', 'Channels', 'Customer Segments', 'Cost Structure', 'Revenue Streams'],
        nextSuggestions: ['Start with Problem and Solution sections', 'Define your Unique Value Proposition']
      };
    }

    const sections = Object.entries(leanCanvasData);
    const completedSections = sections.filter(([_, value]) => value && value.trim().length > 0);
    const completionPercentage = Math.round((completedSections.length / sections.length) * 100);

    const suggestions = [];
    if (completionPercentage < 60) {
      suggestions.push('Focus on Problem, Solution, and Unique Value Proposition first');
    } else if (completionPercentage < 100) {
      suggestions.push('Complete revenue model and customer acquisition strategy');
    }

    return {
      toolId: 'lean-canvas',
      completionPercentage,
      isComplete: completionPercentage >= 60,
      completedCriteria: completedSections.map(([key]) => this.formatSectionName(key)),
      missingSections: sections
        .filter(([_, value]) => !value || value.trim().length === 0)
        .map(([key]) => this.formatSectionName(key)),
      nextSuggestions: suggestions
    };
  }

  private static calculateInterviewsCompletion(interviews?: InterviewSession[]): ToolCompletionStatus {
    const interviewCount = interviews?.length || 0;
    const completionPercentage = Math.min(Math.round((interviewCount / 5) * 100), 100);
    
    const avgRating = interviews?.length ? 
      interviews.reduce((sum, interview) => sum + interview.rating, 0) / interviews.length : 0;

    const suggestions = [];
    if (interviewCount === 0) {
      suggestions.push('Conduct your first customer interview');
      suggestions.push('Start with friends or potential users');
    } else if (interviewCount < 3) {
      suggestions.push(`Conduct ${3 - interviewCount} more interviews for better insights`);
    } else if (avgRating < 3) {
      suggestions.push('Low validation scores - consider pivoting your approach');
    }

    return {
      toolId: 'customer-interviews',
      completionPercentage,
      isComplete: interviewCount >= 3 && avgRating >= 3,
      completedCriteria: interviewCount > 0 ? [`${interviewCount} interviews completed`] : [],
      missingSections: interviewCount < 5 ? [`${5 - interviewCount} more interviews recommended`] : [],
      nextSuggestions: suggestions
    };
  }

  private static calculateMVPCompletion(mvpPlan?: MVPPlan): ToolCompletionStatus {
    if (!mvpPlan || !mvpPlan.features) {
      return {
        toolId: 'mvp-planner',
        completionPercentage: 0,
        isComplete: false,
        completedCriteria: [],
        missingSections: ['Features', 'Timeline', 'Resources'],
        nextSuggestions: ['Define must-have features for your MVP', 'Set realistic timeline and budget']
      };
    }

    let score = 0;
    const criteria = [];
    const missing = [];

    // Check features
    const mustHaveFeatures = mvpPlan.features.filter(f => f.priority === 'must-have');
    if (mustHaveFeatures.length > 0) {
      criteria.push(`${mustHaveFeatures.length} must-have features defined`);
      score += 40;
    } else {
      missing.push('Must-have features');
    }

    // Check timeline
    if (mvpPlan.timeline && mvpPlan.timeline.length > 0) {
      criteria.push('Development timeline planned');
      score += 30;
    } else {
      missing.push('Timeline');
    }

    // Check resources
    if (mvpPlan.resources && mvpPlan.resources.team.length > 0) {
      criteria.push('Team and resources planned');
      score += 30;
    } else {
      missing.push('Resources');
    }

    const suggestions = [];
    if (score < 70) {
      suggestions.push('Focus on defining core MVP features first');
      suggestions.push('Keep initial feature set small and focused');
    }

    return {
      toolId: 'mvp-planner',
      completionPercentage: score,
      isComplete: score >= 70,
      completedCriteria: criteria,
      missingSections: missing,
      nextSuggestions: suggestions
    };
  }

  private static calculateJournalCompletion(journal: any[]): ToolCompletionStatus {
    const entryCount = journal.length;
    const completionPercentage = Math.min(Math.round((entryCount / 3) * 100), 100);

    const suggestions = [];
    if (entryCount === 0) {
      suggestions.push('Start documenting your entrepreneurial journey');
    } else if (entryCount < 3) {
      suggestions.push('Regular journaling helps track insights and pivots');
    }

    return {
      toolId: 'journal',
      completionPercentage,
      isComplete: entryCount >= 3,
      completedCriteria: entryCount > 0 ? [`${entryCount} journal entries`] : [],
      missingSections: entryCount < 5 ? ['More regular entries recommended'] : [],
      nextSuggestions: suggestions
    };
  }

  private static calculateDocumentsCompletion(documents: any[]): ToolCompletionStatus {
    const docCount = documents.length;
    const completionPercentage = docCount > 0 ? 100 : 0;

    return {
      toolId: 'documents',
      completionPercentage,
      isComplete: docCount > 0,
      completedCriteria: docCount > 0 ? [`${docCount} documents uploaded`] : [],
      missingSections: docCount === 0 ? ['Research documents'] : [],
      nextSuggestions: docCount === 0 ? ['Upload relevant business or research documents'] : []
    };
  }

  private static calculateContextNotesCompletion(contextNotes: any[]): ToolCompletionStatus {
    const noteCount = contextNotes.length;
    const completionPercentage = Math.min(Math.round((noteCount / 3) * 100), 100);

    return {
      toolId: 'context-notes',
      completionPercentage,
      isComplete: noteCount >= 2,
      completedCriteria: noteCount > 0 ? [`${noteCount} context notes`] : [],
      missingSections: noteCount < 3 ? ['More insights and notes'] : [],
      nextSuggestions: noteCount < 2 ? ['Add key insights and market research notes'] : []
    };
  }

  // Calculate overall workflow progress
  private static calculateOverallProgress(toolCompletions: Record<string, ToolCompletionStatus>): number {
    const weights = {
      'context-setup': 0.15,
      'business-canvas': 0.25,
      'lean-canvas': 0.20,
      'customer-interviews': 0.20,
      'mvp-planner': 0.15,
      'journal': 0.03,
      'documents': 0.01,
      'context-notes': 0.01
    };

    let totalScore = 0;
    let totalWeight = 0;

    Object.entries(weights).forEach(([toolId, weight]) => {
      const completion = toolCompletions[toolId];
      if (completion) {
        totalScore += completion.completionPercentage * weight;
        totalWeight += weight;
      }
    });

    return totalWeight > 0 ? Math.round(totalScore / totalWeight) : 0;
  }

  // Calculate phase completion
  private static calculatePhaseCompletion(phase: WorkflowPhase, toolCompletions: Record<string, ToolCompletionStatus>) {
    let totalScore = 0;
    let maxScore = 0;
    const details: any[] = [];

    phase.completionCriteria.forEach(criteria => {
      const toolCompletion = toolCompletions[criteria.toolId];
      if (toolCompletion) {
        const score = Math.min(toolCompletion.completionPercentage, criteria.minCompletion);
        totalScore += score;
        maxScore += criteria.minCompletion;
        
        details.push({
          toolId: criteria.toolId,
          required: criteria.required,
          current: toolCompletion.completionPercentage,
          target: criteria.minCompletion,
          score
        });
      }
    });

    return {
      percentage: maxScore > 0 ? Math.round((totalScore / maxScore) * 100) : 0,
      details
    };
  }

  // Generate workflow suggestions
  private static generateWorkflowSuggestions(
    workspace: Workspace, 
    currentPhase: WorkflowPhase, 
    toolCompletions: Record<string, ToolCompletionStatus>
  ): WorkflowSuggestion[] {
    const suggestions: WorkflowSuggestion[] = [];

    // Check for incomplete required tools in current phase
    currentPhase.completionCriteria
      .filter(criteria => criteria.required)
      .forEach(criteria => {
        const completion = toolCompletions[criteria.toolId];
        if (completion && completion.completionPercentage < criteria.minCompletion) {
          suggestions.push({
            type: 'complete-section',
            priority: 'high',
            title: `Complete ${this.formatToolName(criteria.toolId)}`,
            description: `${criteria.minCompletion - completion.completionPercentage}% more needed`,
            actionText: 'Continue Work',
            toolId: criteria.toolId
          });
        }
      });

    // Add tool-specific suggestions
    Object.values(toolCompletions).forEach(completion => {
      if (completion.nextSuggestions.length > 0) {
        completion.nextSuggestions.forEach(suggestion => {
          suggestions.push({
            type: 'next-tool',
            priority: 'medium',
            title: suggestion,
            description: `Improve ${this.formatToolName(completion.toolId)}`,
            actionText: 'Open Tool',
            toolId: completion.toolId
          });
        });
      }
    });

    // Pivot suggestions based on interview feedback
    if (workspace.interviews && workspace.interviews.length >= 3) {
      const avgRating = workspace.interviews.reduce((sum, i) => sum + i.rating, 0) / workspace.interviews.length;
      if (avgRating < 2.5) {
        suggestions.push({
          type: 'pivot-consideration',
          priority: 'high',
          title: 'Consider Pivoting',
          description: 'Low customer validation scores suggest exploring new directions',
          actionText: 'Review Feedback',
          context: 'customer-interviews'
        });
      }
    }

    return suggestions.slice(0, 5); // Limit to top 5 suggestions
  }

  // Helper methods
  private static formatSectionName(key: string): string {
    return key.replace(/([A-Z])/g, ' $1').replace(/^./, str => str.toUpperCase());
  }

  private static formatToolName(toolId: string): string {
    const toolNames = {
      'context-setup': 'Context Setup',
      'business-canvas': 'Business Model Canvas',
      'lean-canvas': 'Lean Canvas',
      'customer-interviews': 'Customer Interviews',
      'mvp-planner': 'MVP Planner',
      'journal': 'Project Journal',
      'documents': 'Documents',
      'context-notes': 'Context Notes'
    };
    return toolNames[toolId as keyof typeof toolNames] || toolId;
  }

  // Get next recommended tool
  static getNextRecommendedTool(workspace: Workspace): string | null {
    const status = this.getCurrentWorkflowStatus(workspace);
    const highPrioritySuggestions = status.suggestions.filter(s => s.priority === 'high');
    
    if (highPrioritySuggestions.length > 0 && highPrioritySuggestions[0].toolId) {
      return highPrioritySuggestions[0].toolId;
    }

    // Default progression based on current phase
    const toolProgression = [
      'context-setup',
      'business-canvas', 
      'lean-canvas',
      'customer-interviews',
      'mvp-planner'
    ];

    const completions = status.toolCompletions;
    for (const toolId of toolProgression) {
      if (!completions[toolId]?.isComplete) {
        return toolId;
      }
    }

    return null;
  }
}

export default WorkflowService;