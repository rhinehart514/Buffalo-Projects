import { 
  Workspace, 
  ClassWorkspace, 
  ClassStudent, 
  Assignment, 
  StudentSubmission, 
  CanvasState, 
  Version, 
  Pivot, 
  JournalEntry,
  ProjectStage 
} from '../types';

export class MockDataService {
  // Generate realistic mock student workspaces
  static generateMockStudentWorkspaces(): Workspace[] {
    const mockWorkspaces: Workspace[] = [
      {
        code: 'BUF-A7K9',
        projectName: 'EcoSmart Campus',
        description: 'Sustainable energy monitoring system for university buildings using IoT sensors.',
        createdAt: '2024-09-01T10:30:00Z',
        lastModified: '2024-09-15T14:22:00Z',
        isPublic: true,
        classCode: 'BUF-CLASS-FAL2024-ENT',
        bmcData: {
          keyPartners: 'University facilities, IoT sensor manufacturers, local energy consultants',
          keyActivities: 'Data collection, analysis platform development, sustainability reporting',
          valuePropositions: 'Real-time energy insights, 30% cost reduction, automated sustainability reporting',
          customerRelationships: 'Self-service platform, dedicated support, community forums',
          customerSegments: 'University administrators, facilities managers, sustainability officers',
          keyResources: 'IoT sensors, data analytics platform, sustainability expertise',
          channels: 'Direct sales to universities, partner integrations, online platform',
          costStructure: 'Hardware costs (40%), software development (30%), operations (20%), sales (10%)',
          revenueStreams: 'SaaS subscriptions, hardware sales, consulting services'
        },
        projectDescription: 'EcoSmart Campus helps universities reduce energy consumption and costs through intelligent monitoring.',
        journal: [
          {
            id: 'j1',
            timestamp: '2024-09-01T10:30:00Z',
            content: 'Initial idea: Create a campus energy monitoring system after noticing huge energy waste in dorms.'
          },
          {
            id: 'j2',
            timestamp: '2024-09-05T16:45:00Z',
            content: 'Interviewed 5 facilities managers. Key insight: they want automated reporting, not just data.'
          },
          {
            id: 'j3',
            timestamp: '2024-09-10T09:15:00Z',
            content: 'Major pivot: shifting from manual reporting to AI-powered insights and recommendations.'
          }
        ],
        versions: [
          {
            id: 'v1',
            timestamp: '2024-09-01T10:30:00Z',
            bmcData: {} as CanvasState,
            projectDescription: 'Initial campus energy monitoring concept'
          },
          {
            id: 'v2',
            timestamp: '2024-09-10T09:15:00Z',
            bmcData: {} as CanvasState,
            projectDescription: 'Pivoted to AI-powered energy insights platform'
          }
        ],
        pivots: [
          {
            id: 'p1',
            date: '2024-09-10T09:15:00Z',
            fromVersion: 'v1',
            toVersion: 'v2',
            fields: ['valuePropositions', 'keyActivities'],
            magnitude: 'major',
            userNotes: 'Realized customers want insights, not just data collection',
            aiAnalysis: 'Strong pivot based on customer feedback. Focus shift from data collection to actionable insights aligns with market needs.'
          }
        ],
        chatMessages: [],
        documents: [],
        contextNotes: []
      },
      {
        code: 'BUF-B3X8',
        projectName: 'StudyBuddy AI',
        description: 'AI-powered study companion that creates personalized learning paths for college students.',
        createdAt: '2024-08-28T09:00:00Z',
        lastModified: '2024-09-16T11:30:00Z',
        isPublic: false,
        classCode: 'BUF-CLASS-FAL2024-ENT',
        bmcData: {
          keyPartners: 'Educational content providers, university libraries, AI research labs',
          keyActivities: 'AI algorithm development, content curation, student progress tracking',
          valuePropositions: 'Personalized study plans, 40% better retention, adaptive learning',
          customerRelationships: 'Freemium model, student communities, academic support',
          customerSegments: 'College students, graduate students, professional learners',
          keyResources: 'AI algorithms, educational content database, student data analytics',
          channels: 'Mobile app stores, university partnerships, social media marketing',
          costStructure: 'AI development (50%), content licensing (25%), infrastructure (15%), marketing (10%)',
          revenueStreams: 'Premium subscriptions, institutional licenses, tutoring marketplace'
        },
        projectDescription: 'StudyBuddy AI uses machine learning to create personalized study experiences that adapt to each student\'s learning style.',
        journal: [
          {
            id: 'j1',
            timestamp: '2024-08-28T09:00:00Z',
            content: 'Started with personal frustration - spent too much time creating study schedules that didn\'t work.'
          },
          {
            id: 'j2',
            timestamp: '2024-09-02T14:20:00Z',
            content: 'Surveyed 50 students. 78% struggle with study organization. 65% want AI-powered recommendations.'
          },
          {
            id: 'j3',
            timestamp: '2024-09-12T16:45:00Z',
            content: 'Built MVP with basic AI recommendations. Early users showing 35% improvement in study efficiency.'
          }
        ],
        versions: [
          {
            id: 'v1',
            timestamp: '2024-08-28T09:00:00Z',
            bmcData: {} as CanvasState,
            projectDescription: 'Basic study scheduling app concept'
          },
          {
            id: 'v2',
            timestamp: '2024-09-05T10:30:00Z',
            bmcData: {} as CanvasState,
            projectDescription: 'Added AI-powered study recommendations'
          },
          {
            id: 'v3',
            timestamp: '2024-09-12T16:45:00Z',
            bmcData: {} as CanvasState,
            projectDescription: 'Full AI study companion with adaptive learning'
          }
        ],
        pivots: [
          {
            id: 'p1',
            date: '2024-09-05T10:30:00Z',
            fromVersion: 'v1',
            toVersion: 'v2',
            fields: ['valuePropositions', 'keyResources'],
            magnitude: 'minor',
            userNotes: 'Added AI component based on user feedback',
            aiAnalysis: 'Logical evolution. AI differentiation addresses core user pain point of ineffective study planning.'
          }
        ],
        chatMessages: [],
        documents: [],
        contextNotes: []
      },
      {
        code: 'BUF-C9M2',
        projectName: 'LocalEats',
        description: 'Community-driven platform connecting local food producers with neighborhood consumers.',
        createdAt: '2024-09-03T15:20:00Z',
        lastModified: '2024-09-14T10:45:00Z',
        isPublic: true,
        classCode: 'BUF-CLASS-FAL2024-ENT',
        bmcData: {
          keyPartners: 'Local farmers, community gardens, neighborhood associations, delivery services',
          keyActivities: 'Platform development, producer onboarding, community building, logistics coordination',
          valuePropositions: 'Fresh local food, support local economy, reduce food miles, build community',
          customerRelationships: 'Community-driven marketplace, producer profiles, customer reviews',
          customerSegments: 'Health-conscious families, sustainability advocates, local food enthusiasts',
          keyResources: 'Marketplace platform, producer network, community relationships, logistics system',
          channels: 'Mobile app, neighborhood events, social media, word-of-mouth',
          costStructure: 'Platform development (35%), marketing (25%), logistics (20%), operations (20%)',
          revenueStreams: 'Transaction fees (7%), premium producer listings, sponsored content'
        },
        projectDescription: 'LocalEats creates stronger communities by connecting neighbors with local food producers.',
        journal: [
          {
            id: 'j1',
            timestamp: '2024-09-03T15:20:00Z',
            content: 'Inspired by farmer\'s market experience - why can\'t this happen year-round in neighborhoods?'
          },
          {
            id: 'j2',
            timestamp: '2024-09-08T11:30:00Z',
            content: 'Talked to 8 local producers. Main challenge: reaching customers beyond farmer\'s markets.'
          },
          {
            id: 'j3',
            timestamp: '2024-09-14T10:45:00Z',
            content: 'Prototype testing with 3 producers and 25 families. 85% want to continue using the platform.'
          }
        ],
        versions: [
          {
            id: 'v1',
            timestamp: '2024-09-03T15:20:00Z',
            bmcData: {} as CanvasState,
            projectDescription: 'Digital farmer\'s market concept'
          },
          {
            id: 'v2',
            timestamp: '2024-09-08T11:30:00Z',
            bmcData: {} as CanvasState,
            projectDescription: 'Community-focused local food marketplace'
          }
        ],
        pivots: [],
        chatMessages: [],
        documents: [],
        contextNotes: []
      },
      {
        code: 'BUF-D5R7',
        projectName: 'MindfulU',
        description: 'Mental health and wellness platform specifically designed for university students.',
        createdAt: '2024-08-25T08:15:00Z',
        lastModified: '2024-09-13T17:20:00Z',
        isPublic: false,
        classCode: 'BUF-CLASS-FAL2024-ENT',
        bmcData: {
          keyPartners: 'University counseling centers, mental health professionals, student organizations',
          keyActivities: 'App development, content creation, therapist network building, crisis intervention protocols',
          valuePropositions: 'Anonymous support, peer connections, professional resources, 24/7 availability',
          customerRelationships: 'Anonymous community, professional matching, crisis support',
          customerSegments: 'University students, graduate students, student support staff',
          keyResources: 'Mental health content, therapist network, peer support community, crisis protocols',
          channels: 'University partnerships, campus health centers, peer referrals, social media',
          costStructure: 'Professional services (40%), platform development (30%), content creation (20%), compliance (10%)',
          revenueStreams: 'University licensing, premium individual subscriptions, corporate wellness'
        },
        projectDescription: 'MindfulU provides accessible, stigma-free mental health support tailored for the unique challenges of university life.',
        journal: [
          {
            id: 'j1',
            timestamp: '2024-08-25T08:15:00Z',
            content: 'Personal experience with university mental health services - long waits, limited availability.'
          },
          {
            id: 'j2',
            timestamp: '2024-09-01T13:45:00Z',
            content: 'Student survey (200 responses): 67% experienced mental health challenges, 43% never sought help due to stigma.'
          },
          {
            id: 'j3',
            timestamp: '2024-09-10T19:30:00Z',
            content: 'Complete pivot: from general wellness to crisis prevention and early intervention focus.'
          }
        ],
        versions: [
          {
            id: 'v1',
            timestamp: '2024-08-25T08:15:00Z',
            bmcData: {} as CanvasState,
            projectDescription: 'General wellness app for students'
          },
          {
            id: 'v2',
            timestamp: '2024-09-10T19:30:00Z',
            bmcData: {} as CanvasState,
            projectDescription: 'Crisis prevention and mental health support platform'
          }
        ],
        pivots: [
          {
            id: 'p1',
            date: '2024-09-10T19:30:00Z',
            fromVersion: 'v1',
            toVersion: 'v2',
            fields: ['valuePropositions', 'keyActivities', 'customerRelationships'],
            magnitude: 'complete',
            userNotes: 'Realized general wellness isn\'t addressing the real crisis on campus',
            aiAnalysis: 'Complete business model transformation. Shift from wellness to crisis prevention addresses critical market need and regulatory requirements.'
          }
        ],
        chatMessages: [],
        documents: [],
        contextNotes: []
      },
      {
        code: 'BUF-E8K1',
        projectName: 'SkillSwap',
        description: 'Peer-to-peer skill exchange platform for college students to learn from each other.',
        createdAt: '2024-09-07T12:00:00Z',
        lastModified: '2024-09-16T09:15:00Z',
        isPublic: true,
        classCode: 'BUF-CLASS-FAL2024-ENT',
        bmcData: {
          keyPartners: 'Student organizations, university career centers, online learning platforms',
          keyActivities: 'Platform development, skill verification, matching algorithms, community moderation',
          valuePropositions: 'Free skill learning, peer connections, practical experience, resume building',
          customerRelationships: 'Peer-to-peer community, skill verification system, achievement tracking',
          customerSegments: 'College students, recent graduates, career changers',
          keyResources: 'Matching platform, skill taxonomy, user community, verification system',
          channels: 'University partnerships, student organizations, social media, referral program',
          costStructure: 'Platform development (45%), community management (25%), marketing (20%), infrastructure (10%)',
          revenueStreams: 'Premium features, skill certification, corporate recruiting partnerships'
        },
        projectDescription: 'SkillSwap democratizes learning by enabling students to teach and learn skills from their peers.',
        journal: [
          {
            id: 'j1',
            timestamp: '2024-09-07T12:00:00Z',
            content: 'Observation: students have amazing skills but no way to share them systematically with peers.'
          },
          {
            id: 'j2',
            timestamp: '2024-09-11T15:30:00Z',
            content: 'Focus group with 12 students. Everyone excited about learning from peers vs. traditional courses.'
          },
          {
            id: 'j3',
            timestamp: '2024-09-16T09:15:00Z',
            content: 'Pilot launch: 50 students, 25 skills offered. 90% completion rate for skill exchanges!'
          }
        ],
        versions: [
          {
            id: 'v1',
            timestamp: '2024-09-07T12:00:00Z',
            bmcData: {} as CanvasState,
            projectDescription: 'Peer tutoring marketplace'
          },
          {
            id: 'v2',
            timestamp: '2024-09-11T15:30:00Z',
            bmcData: {} as CanvasState,
            projectDescription: 'Comprehensive peer skill exchange platform'
          }
        ],
        pivots: [],
        chatMessages: [],
        documents: [],
        contextNotes: []
      },
      {
        code: 'BUF-F2N6',
        projectName: 'CampusRide',
        description: 'Sustainable transportation sharing app for university campuses.',
        createdAt: '2024-08-30T14:45:00Z',
        lastModified: '2024-09-09T16:30:00Z',
        isPublic: false,
        classCode: 'BUF-CLASS-FAL2024-ENT',
        bmcData: {
          keyPartners: 'University transportation, bike share companies, local transit authorities',
          keyActivities: 'App development, route optimization, safety protocols, partnership management',
          valuePropositions: 'Affordable transportation, reduced carbon footprint, campus connectivity',
          customerRelationships: 'Student community, safety ratings, rewards program',
          customerSegments: 'University students, staff, campus visitors',
          keyResources: 'Mobile platform, route algorithms, safety protocols, university partnerships',
          channels: 'Campus events, student orientation, university app integration, social media',
          costStructure: 'App development (40%), safety systems (25%), marketing (20%), operations (15%)',
          revenueStreams: 'Ride fees, university partnerships, advertising, premium memberships'
        },
        projectDescription: 'CampusRide connects students for safe, affordable, and sustainable transportation around campus and nearby areas.',
        journal: [
          {
            id: 'j1',
            timestamp: '2024-08-30T14:45:00Z',
            content: 'Personal pain point: expensive parking and limited transportation options on campus.'
          },
          {
            id: 'j2',
            timestamp: '2024-09-04T10:20:00Z',
            content: 'Safety concerns emerged as primary barrier. Need robust verification and tracking systems.'
          }
        ],
        versions: [
          {
            id: 'v1',
            timestamp: '2024-08-30T14:45:00Z',
            bmcData: {} as CanvasState,
            projectDescription: 'Basic ride sharing for campus'
          }
        ],
        pivots: [],
        chatMessages: [],
        documents: [],
        contextNotes: []
      }
    ];

    return mockWorkspaces;
  }

  // Generate mock class students data
  static generateMockClassStudents(): ClassStudent[] {
    return [
      {
        projectCode: 'BUF-A7K9',
        studentName: 'Alex Chen',
        joinedAt: '2024-09-01T10:30:00Z',
        lastActive: '2024-09-15T14:22:00Z',
        projectCount: 1,
        currentStage: 'building',
        completedAssignments: ['assign1', 'assign2'],
        isActive: true
      },
      {
        projectCode: 'BUF-B3X8',
        studentName: 'Maria Rodriguez',
        joinedAt: '2024-08-28T09:00:00Z',
        lastActive: '2024-09-16T11:30:00Z',
        projectCount: 1,
        currentStage: 'testing',
        completedAssignments: ['assign1', 'assign2'],
        isActive: true
      },
      {
        projectCode: 'BUF-C9M2',
        studentName: 'Jordan Thompson',
        joinedAt: '2024-09-03T15:20:00Z',
        lastActive: '2024-09-14T10:45:00Z',
        projectCount: 1,
        currentStage: 'planning',
        completedAssignments: ['assign1'],
        isActive: true
      },
      {
        projectCode: 'BUF-D5R7',
        joinedAt: '2024-08-25T08:15:00Z',
        lastActive: '2024-09-13T17:20:00Z',
        projectCount: 1,
        currentStage: 'research',
        completedAssignments: ['assign1', 'assign2'],
        isActive: true
      },
      {
        projectCode: 'BUF-E8K1',
        studentName: 'Sam Patel',
        joinedAt: '2024-09-07T12:00:00Z',
        lastActive: '2024-09-16T09:15:00Z',
        projectCount: 1,
        currentStage: 'launching',
        completedAssignments: ['assign1', 'assign2'],
        isActive: true
      },
      {
        projectCode: 'BUF-F2N6',
        studentName: 'Casey Williams',
        joinedAt: '2024-08-30T14:45:00Z',
        lastActive: '2024-09-09T16:30:00Z',
        projectCount: 1,
        currentStage: 'idea',
        completedAssignments: ['assign1'],
        isActive: false
      }
    ];
  }

  // Generate mock assignments
  static generateMockAssignments(): Assignment[] {
    return [
      {
        id: 'assign1',
        title: 'Business Model Canvas Completion',
        description: 'Complete your initial Business Model Canvas with all 9 sections filled out. Focus on your value proposition and customer segments.',
        dueDate: '2024-09-15T23:59:00Z',
        createdAt: '2024-09-01T09:00:00Z',
        requirements: [
          {
            id: 'req1',
            type: 'canvas_completion',
            description: 'All 9 canvas sections must have content',
            criteria: { minimumSections: 9 }
          }
        ],
        submissions: [
          {
            studentCode: 'BUF-A7K9',
            submittedAt: '2024-09-14T16:30:00Z',
            status: 'completed',
            grade: 95,
            feedback: 'Excellent work on value proposition. Consider expanding on key partnerships.'
          },
          {
            studentCode: 'BUF-B3X8',
            submittedAt: '2024-09-13T14:20:00Z',
            status: 'completed',
            grade: 88,
            feedback: 'Good foundation. Revenue streams section needs more detail.'
          },
          {
            studentCode: 'BUF-C9M2',
            submittedAt: '2024-09-15T10:45:00Z',
            status: 'completed',
            grade: 92,
            feedback: 'Strong community focus. Well-defined customer segments.'
          },
          {
            studentCode: 'BUF-D5R7',
            submittedAt: '2024-09-12T19:15:00Z',
            status: 'completed',
            grade: 90,
            feedback: 'Important problem addressed. Consider scalability challenges.'
          },
          {
            studentCode: 'BUF-E8K1',
            submittedAt: '2024-09-14T22:30:00Z',
            status: 'completed',
            grade: 85,
            feedback: 'Creative peer-to-peer approach. Monetization strategy needs work.'
          },
          {
            studentCode: 'BUF-F2N6',
            submittedAt: '2024-09-16T12:00:00Z',
            status: 'late',
            grade: 78,
            feedback: 'Late submission. Good safety focus but limited market analysis.'
          }
        ],
        isRequired: true,
        maxScore: 100
      },
      {
        id: 'assign2',
        title: 'Customer Interview Summary',
        description: 'Conduct at least 3 customer interviews and document your findings. Include key insights and how they might impact your business model.',
        dueDate: '2024-09-30T23:59:00Z',
        createdAt: '2024-09-15T09:00:00Z',
        requirements: [
          {
            id: 'req2',
            type: 'journal_entry',
            description: 'Document at least 3 customer interviews in your project journal',
            criteria: { minimumEntries: 3, keywords: ['interview', 'customer'] }
          }
        ],
        submissions: [
          {
            studentCode: 'BUF-A7K9',
            submittedAt: '2024-09-28T15:45:00Z',
            status: 'completed',
            grade: 93,
            feedback: 'Thorough interviews with facilities managers. Great insights on automation needs.'
          },
          {
            studentCode: 'BUF-B3X8',
            submittedAt: '2024-09-29T11:20:00Z',
            status: 'completed',
            grade: 89,
            feedback: 'Good student feedback. Consider interviewing academic advisors too.'
          },
          {
            studentCode: 'BUF-D5R7',
            submittedAt: '2024-09-27T20:10:00Z',
            status: 'completed',
            grade: 91,
            feedback: 'Sensitive handling of mental health topic. Important insights gathered.'
          },
          {
            studentCode: 'BUF-E8K1',
            submittedAt: '2024-09-30T14:30:00Z',
            status: 'completed',
            grade: 87,
            feedback: 'Strong peer feedback. Document specific skill demands more clearly.'
          },
          {
            studentCode: 'BUF-C9M2',
            submittedAt: new Date().toISOString(),
            status: 'pending'
          },
          {
            studentCode: 'BUF-F2N6',
            submittedAt: new Date().toISOString(),
            status: 'missing'
          }
        ],
        isRequired: true,
        maxScore: 100
      }
    ];
  }

  // Initialize mock data in localStorage
  static initializeMockData(): ClassWorkspace {
    const mockStudentWorkspaces = this.generateMockStudentWorkspaces();
    const mockStudents = this.generateMockClassStudents();
    const mockAssignments = this.generateMockAssignments();

    // Create enhanced demo class workspace
    const demoClassWorkspace: ClassWorkspace = {
      id: 'demo_class_rich',
      classCode: 'BUF-CLASS-FAL2024-ENT',
      teacherCode: 'BUF-TEACH-DEMO01',
      name: 'Entrepreneurship 101 - Fall 2024',
      instructor: 'Dr. Sarah Johnson',
      semester: 'Fall',
      year: 2024,
      isActive: true,
      allowPublicProjects: true,
      requireProjectSubmission: true,
      startDate: '2024-08-25T00:00:00Z',
      endDate: '2024-12-15T23:59:59Z',
      createdAt: '2024-08-20T09:00:00Z',
      permissions: {
        canViewAllStudentWork: true,
        canEditStudentProjects: false,
        canCreateAssignments: true,
        canExportClassData: true,
        canManageStudentAccess: true,
        canViewPrivateNotes: true,
      },
      studentWorkspaces: mockStudentWorkspaces.map(w => w.code),
      assignments: mockAssignments,
    };

    // Store mock data in localStorage
    const existingWorkspaces = JSON.parse(localStorage.getItem('buffalo-projects-workspaces') || '[]');
    const mergedWorkspaces = [...existingWorkspaces.filter((w: Workspace) => !mockStudentWorkspaces.find(m => m.code === w.code)), ...mockStudentWorkspaces];
    localStorage.setItem('buffalo-projects-workspaces', JSON.stringify(mergedWorkspaces));

    const existingClassWorkspaces = JSON.parse(localStorage.getItem('buffalo-projects-class-workspaces') || '[]');
    const mergedClassWorkspaces = [...existingClassWorkspaces.filter((c: ClassWorkspace) => c.id !== demoClassWorkspace.id), demoClassWorkspace];
    localStorage.setItem('buffalo-projects-class-workspaces', JSON.stringify(mergedClassWorkspaces));

    localStorage.setItem(`buffalo-projects-class-students-${demoClassWorkspace.classCode}`, JSON.stringify(mockStudents));

    return demoClassWorkspace;
  }

  // Generate realistic project stage distribution
  static getStageDistribution(): Record<ProjectStage, number> {
    return {
      idea: 1,
      research: 1,
      planning: 1,
      building: 1,
      testing: 1,
      launching: 1,
      scaling: 0
    };
  }

  // Generate mock class analytics
  static generateMockAnalytics(): any {
    const students = this.generateMockClassStudents();
    const workspaces = this.generateMockStudentWorkspaces();
    const weekAgo = new Date(Date.now() - 7 * 24 * 60 * 60 * 1000).toISOString();

    return {
      totalStudents: students.length,
      activeStudents: students.filter(s => s.lastActive > weekAgo).length,
      totalProjects: workspaces.length,
      activeProjects: workspaces.filter(w => w.lastModified > weekAgo).length,
      averagePivots: workspaces.reduce((sum, w) => sum + w.pivots.length, 0) / workspaces.length,
      averageVersions: workspaces.reduce((sum, w) => sum + w.versions.length, 0) / workspaces.length,
      engagementScore: 85,
      completionRates: {
        'Business Model Canvas': 100,
        'Customer Interviews': 67
      },
      stageDistribution: this.getStageDistribution(),
      lastWeekActivity: 5,
      commonChallenges: [
        'Customer validation difficulties',
        'Revenue model uncertainty',
        'Market size estimation',
        'Competition analysis'
      ]
    };
  }
}