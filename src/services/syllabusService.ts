import { Workspace } from '../types';

export interface SyllabusModule {
  id: string;
  week: number;
  title: string;
  objectives: string[];
  requiredDeliverables: string[];
  bmcSectionsRequired: string[]; // Which BMC sections should be unlocked
  toolsAvailable: string[]; // Which tools are available this week
  assessmentCriteria: EntrepreneurialMetric[];
  dueDate: string;
}

export interface EntrepreneurialMetric {
  name: string;
  weight: number;
  description: string;
  evidenceRequired: string[];
}

export interface SyllabusProgress {
  currentWeek: number;
  unlockedSections: string[];
  availableTools: string[];
  weeklyObjectives: string[];
  nextMilestone: string;
  daysInCurrentWeek: number;
}

class SyllabusService {
  private static instance: SyllabusService;

   
  private constructor() {
    // Private constructor for singleton pattern
  }

  static getInstance(): SyllabusService {
    if (!SyllabusService.instance) {
      SyllabusService.instance = new SyllabusService();
    }
    return SyllabusService.instance;
  }

  // Default entrepreneurship curriculum
  private defaultSyllabus: SyllabusModule[] = [
    {
      id: 'week-1',
      week: 1,
      title: 'Problem Discovery & Customer Development',
      objectives: [
        'Identify real problems worth solving',
        'Conduct customer discovery interviews',
        'Start documenting your assumptions'
      ],
      requiredDeliverables: [
        'Problem statement with evidence',
        'Customer segments identified',
        'Initial value proposition draft'
      ],
      bmcSectionsRequired: [
        'customerSegments',
        'valuePropositions'
      ],
      toolsAvailable: ['dashboard', 'bmc'],
      assessmentCriteria: [
        {
          name: 'Problem Clarity',
          weight: 40,
          description: 'How well-defined is the problem you\'re solving?',
          evidenceRequired: ['Customer segments filled', 'Value propositions started']
        },
        {
          name: 'Customer Focus',
          weight: 60,
          description: 'Evidence of customer discovery work',
          evidenceRequired: ['Customer segments completed', 'Journal entries about customers']
        }
      ],
      dueDate: new Date(Date.now() + 7 * 24 * 60 * 60 * 1000).toISOString()
    },
    {
      id: 'week-2',
      week: 2,
      title: 'Solution Validation & Business Model',
      objectives: [
        'Design your solution approach',
        'Map out key resources and activities',
        'Define your channels and partnerships'
      ],
      requiredDeliverables: [
        'Solution approach documented',
        'Key activities and resources mapped',
        'Channel strategy outlined'
      ],
      bmcSectionsRequired: [
        'customerSegments',
        'valuePropositions',
        'channels',
        'customerRelationships',
        'keyActivities',
        'keyResources',
        'keyPartners'
      ],
      toolsAvailable: ['dashboard', 'bmc', 'journal'],
      assessmentCriteria: [
        {
          name: 'Solution Design',
          weight: 30,
          description: 'Quality of solution approach',
          evidenceRequired: ['Key activities and resources filled']
        },
        {
          name: 'Business Model Coherence',
          weight: 40,
          description: 'How well do the pieces fit together?',
          evidenceRequired: ['Most BMC sections completed']
        },
        {
          name: 'Learning Documentation',
          weight: 30,
          description: 'Evidence of learning and iteration',
          evidenceRequired: ['Journal entries with insights']
        }
      ],
      dueDate: new Date(Date.now() + 14 * 24 * 60 * 60 * 1000).toISOString()
    },
    {
      id: 'week-3',
      week: 3,
      title: 'Financial Model & Go-to-Market',
      objectives: [
        'Complete your revenue model',
        'Calculate your cost structure',
        'Finalize your business model'
      ],
      requiredDeliverables: [
        'Complete Business Model Canvas',
        'Revenue and cost projections',
        'Final presentation ready'
      ],
      bmcSectionsRequired: [
        'customerSegments',
        'valuePropositions',
        'channels',
        'customerRelationships',
        'keyActivities',
        'keyResources',
        'keyPartners',
        'costStructure',
        'revenueStreams'
      ],
      toolsAvailable: ['dashboard', 'bmc', 'journal', 'lean', 'mvp'],
      assessmentCriteria: [
        {
          name: 'Financial Viability',
          weight: 40,
          description: 'Realistic revenue and cost projections',
          evidenceRequired: ['Revenue streams and cost structure completed']
        },
        {
          name: 'Model Completeness',
          weight: 35,
          description: 'All BMC sections filled with quality content',
          evidenceRequired: ['All 9 BMC sections completed']
        },
        {
          name: 'Strategic Thinking',
          weight: 25,
          description: 'Evidence of strategic analysis and planning',
          evidenceRequired: ['Advanced tools usage', 'Strategic journal entries']
        }
      ],
      dueDate: new Date(Date.now() + 21 * 24 * 60 * 60 * 1000).toISOString()
    }
  ];

  getCurrentSyllabusProgress(workspace: Workspace): SyllabusProgress {
    // For class assignments, determine current week based on creation date
    if (workspace.category !== 'class') {
      // Non-class workspaces get full access
      return {
        currentWeek: 3,
        unlockedSections: [
          'customerSegments', 'valuePropositions', 'channels',
          'customerRelationships', 'keyActivities', 'keyResources',
          'keyPartners', 'costStructure', 'revenueStreams'
        ],
        availableTools: ['dashboard', 'bmc', 'journal', 'lean', 'mvp'],
        weeklyObjectives: [],
        nextMilestone: '',
        daysInCurrentWeek: 0
      };
    }

    const createdDate = new Date(workspace.createdAt);
    const currentDate = new Date();
    const daysSinceCreation = Math.floor((currentDate.getTime() - createdDate.getTime()) / (1000 * 60 * 60 * 24));

    // Determine current week (1-3, with each week being 7 days)
    let currentWeek = Math.min(3, Math.floor(daysSinceCreation / 7) + 1);

    // Allow students to advance early if they complete requirements
    const currentModule = this.defaultSyllabus.find(m => m.week === currentWeek);
    if (currentModule && this.hasCompletedModule(workspace, currentModule) && currentWeek < 3) {
      currentWeek = Math.min(3, currentWeek + 1);
    }

    const activeModule = this.defaultSyllabus.find(m => m.week === currentWeek) || this.defaultSyllabus[0];
    const daysInCurrentWeek = daysSinceCreation % 7;

    return {
      currentWeek,
      unlockedSections: activeModule.bmcSectionsRequired,
      availableTools: activeModule.toolsAvailable,
      weeklyObjectives: activeModule.objectives,
      nextMilestone: activeModule.title,
      daysInCurrentWeek
    };
  }

  private hasCompletedModule(workspace: Workspace, module: SyllabusModule): boolean {
    // Check if student has completed the required BMC sections for this module
    const bmcData = workspace.bmcData || {};
    const requiredSections = module.bmcSectionsRequired;

    const completedSections = requiredSections.filter(section => {
      const sectionKey = section as keyof typeof bmcData;
      return bmcData[sectionKey] && bmcData[sectionKey].trim().length > 0;
    });

    // Consider module complete if 80% of required sections are filled
    return completedSections.length >= Math.ceil(requiredSections.length * 0.8);
  }

  getSyllabusModule(week: number): SyllabusModule | null {
    return this.defaultSyllabus.find(m => m.week === week) || null;
  }

  getAllModules(): SyllabusModule[] {
    return this.defaultSyllabus;
  }

  getStudentGuidance(workspace: Workspace): {
    currentFocus: string;
    nextSteps: string[];
    encouragement: string;
  } {
    const progress = this.getCurrentSyllabusProgress(workspace);
    const module = this.getSyllabusModule(progress.currentWeek);

    if (!module) {
      return {
        currentFocus: 'Complete your business model',
        nextSteps: ['Fill in remaining sections'],
        encouragement: 'You\'re making great progress!'
      };
    }

    // const _completedSections = (module.bmcSectionsRequired || []).filter(section => {
    //   const bmcData = workspace.bmcData || {};
    //   const sectionKey = section as keyof typeof bmcData;
    //   return bmcData[sectionKey] && bmcData[sectionKey].trim().length > 0;
    // });

    const remainingSections = module.bmcSectionsRequired.filter(section => {
      const bmcData = workspace.bmcData || {};
      const sectionKey = section as keyof typeof bmcData;
      return !bmcData[sectionKey] || bmcData[sectionKey].trim().length === 0;
    });

    let currentFocus = '';
    let nextSteps: string[] = [];
    let encouragement = '';

    if (progress.currentWeek === 1) {
      currentFocus = 'Focus on understanding your customers and their problems';
      nextSteps = [
        'Complete the Customer Segments section',
        'Draft your Value Propositions',
        'Start documenting customer insights in your journal'
      ];
      encouragement = 'Great start! Customer discovery is the foundation of every successful venture.';
    } else if (progress.currentWeek === 2) {
      currentFocus = 'Design your solution and business model';
      nextSteps = [
        'Map out your Key Activities and Resources',
        'Define your Channels and Customer Relationships',
        'Document your learning in the journal'
      ];
      encouragement = 'You\'re building a solid foundation! Keep connecting the dots.';
    } else {
      currentFocus = 'Finalize your business model and financials';
      nextSteps = [
        'Complete your Revenue Streams',
        'Detail your Cost Structure',
        'Validate your complete business model'
      ];
      encouragement = 'Almost there! You\'re ready to present a complete business model.';
    }

    // Customize based on actual progress
    if (remainingSections.length > 0) {
      const sectionNames = remainingSections.map(section => {
        const nameMap: Record<string, string> = {
          customerSegments: 'Customer Segments',
          valuePropositions: 'Value Propositions',
          channels: 'Channels',
          customerRelationships: 'Customer Relationships',
          keyActivities: 'Key Activities',
          keyResources: 'Key Resources',
          keyPartners: 'Key Partners',
          costStructure: 'Cost Structure',
          revenueStreams: 'Revenue Streams'
        };
        return nameMap[section] || section;
      });

      nextSteps = [
        `Complete the ${sectionNames[0]} section`,
        ...nextSteps.slice(1)
      ];
    }

    return { currentFocus, nextSteps, encouragement };
  }
}

export const syllabusService = SyllabusService.getInstance();
export default syllabusService;