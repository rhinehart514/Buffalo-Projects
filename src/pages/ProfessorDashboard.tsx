import React, { useState, useEffect } from 'react';
import { useNavigate } from 'react-router-dom';
import { ClassService } from '../services/classService';
import { ProjectService } from '../services/projectService';
import { Card } from '../components/ui/Card';
import { Button } from '../components/ui/Button';
import { Workspace, ClassWorkspace, ClassStudent, ClassAnalytics } from '../types';
import InterventionPanel from '../components/professor/InterventionPanel';
import { InterventionService, StudentRisk } from '../services/interventionService';
import { formatDate } from '../lib/utils';
import { logger } from '../utils/logger';

// Integration with existing BUF-XXXX code system
// Professor gets a special PROF-XXXX code that links to their class
// Students add class code when creating projects

// Syllabus Integration Types
interface SyllabusModule {
  id: string;
  week: number;
  title: string;
  objectives: string[];
  requiredDeliverables: string[];
  assessmentCriteria: EntrepreneurialMetric[];
  readings?: string[];
  dueDate: string;
}

interface EntrepreneurialMetric {
  name: string;
  weight: number;
  description: string;
  evidenceRequired: string[];
}

interface StudentInsight {
  studentName: string;
  projectCode: string;
  pivotVelocity: number; // pivots per week
  hypothesisTesting: number; // % of assumptions validated
  customerEngagement: number; // interactions logged
  iterationSpeed: number; // versions per week
  completionPercentage: number; // % of overall project completion
  riskScore: 'low' | 'medium' | 'high' | 'critical';
  recommendation: string;
}

interface ProfessorDashboardProps {
  professorCode?: string; // PROF-XXXX code
  onBack?: () => void;
}

const ProfessorDashboard: React.FC<ProfessorDashboardProps> = ({ professorCode, onBack }) => {
  const navigate = useNavigate();
  const [activeView, setActiveView] = useState<'overview' | 'syllabus' | 'canvas' | 'interventions'>('overview');
  const [classCode, setClassCode] = useState<string>('');
  const [classWorkspace, setClassWorkspace] = useState<ClassWorkspace | null>(null);
  const [studentWorkspaces, setStudentWorkspaces] = useState<Workspace[]>([]);
  const [students, setStudents] = useState<ClassStudent[]>([]);
  const [analytics, setAnalytics] = useState<ClassAnalytics | null>(null);
  const [studentInsights, setStudentInsights] = useState<StudentInsight[]>([]);
  const [syllabusModules, setSyllabusModules] = useState<SyllabusModule[]>([]);
  const [studentRisks, setStudentRisks] = useState<StudentRisk[]>([]);
  const [loading, setLoading] = useState(true);
  const [showClassCodeEntry, setShowClassCodeEntry] = useState(false);
  const [_selectedStudent, setSelectedStudent] = useState<string | null>(null);

  // Default Entrepreneurship Syllabus
  const defaultSyllabus: SyllabusModule[] = [
    {
      id: 'module-1',
      week: 1,
      title: 'Problem Discovery & Customer Development',
      objectives: [
        'Identify real problems worth solving',
        'Conduct 10+ customer discovery interviews',
        'Document assumptions and hypotheses'
      ],
      requiredDeliverables: [
        'Problem statement with evidence',
        'Interview transcripts/notes',
        'Initial Business Model Canvas'
      ],
      assessmentCriteria: [
        {
          name: 'Problem Clarity',
          weight: 30,
          description: 'How well-defined and validated is the problem?',
          evidenceRequired: ['Customer quotes', 'Market size data', 'Pain point severity']
        },
        {
          name: 'Customer Understanding',
          weight: 40,
          description: 'Depth of customer insight and empathy',
          evidenceRequired: ['Interview count', 'Persona development', 'Journey mapping']
        },
        {
          name: 'Pivot Readiness',
          weight: 30,
          description: 'Willingness to change based on evidence',
          evidenceRequired: ['Documented pivots', 'Hypothesis changes', 'Learning logs']
        }
      ],
      dueDate: new Date(Date.now() + 7 * 24 * 60 * 60 * 1000).toISOString()
    },
    {
      id: 'module-2',
      week: 2,
      title: 'Solution Validation & MVP Design',
      objectives: [
        'Design minimal viable product',
        'Test core value proposition',
        'Gather quantitative validation metrics'
      ],
      requiredDeliverables: [
        'MVP specification',
        'Validation metrics dashboard',
        'Pivot decision documentation'
      ],
      assessmentCriteria: [
        {
          name: 'Solution-Problem Fit',
          weight: 35,
          description: 'Evidence that solution addresses the problem',
          evidenceRequired: ['User feedback', 'Prototype tests', 'Validation metrics']
        },
        {
          name: 'Resource Efficiency',
          weight: 35,
          description: 'Achieving validation with minimal resources',
          evidenceRequired: ['Cost analysis', 'Time to validation', 'Learning per dollar']
        },
        {
          name: 'Iteration Quality',
          weight: 30,
          description: 'Speed and quality of iterations',
          evidenceRequired: ['Version history', 'Change rationale', 'Test results']
        }
      ],
      dueDate: new Date(Date.now() + 14 * 24 * 60 * 60 * 1000).toISOString()
    },
    {
      id: 'module-3',
      week: 3,
      title: 'Business Model & Go-to-Market',
      objectives: [
        'Complete full Business Model Canvas',
        'Define go-to-market strategy',
        'Calculate unit economics'
      ],
      requiredDeliverables: [
        'Complete BMC with evidence',
        'GTM strategy document',
        'Financial projections'
      ],
      assessmentCriteria: [
        {
          name: 'Model Coherence',
          weight: 40,
          description: 'How well do all pieces fit together?',
          evidenceRequired: ['BMC completeness', 'Internal consistency', 'Assumption testing']
        },
        {
          name: 'Market Strategy',
          weight: 30,
          description: 'Viability of go-to-market approach',
          evidenceRequired: ['Channel analysis', 'CAC/LTV projections', 'Competition analysis']
        },
        {
          name: 'Financial Viability',
          weight: 30,
          description: 'Path to sustainability',
          evidenceRequired: ['Unit economics', 'Break-even analysis', 'Funding requirements']
        }
      ],
      dueDate: new Date(Date.now() + 21 * 24 * 60 * 60 * 1000).toISOString()
    }
  ];

  useEffect(() => {
    // Check if professor has a saved class code
    const savedClassCode = localStorage.getItem(`professor_class_${professorCode || 'default'}`);
    if (savedClassCode) {
      setClassCode(savedClassCode);
      loadProfessorData(savedClassCode);
    } else {
      setShowClassCodeEntry(true);
      setLoading(false);
    }
    setSyllabusModules(defaultSyllabus);
  }, [professorCode]);

  const loadProfessorData = async (code: string) => {
    try {
      setLoading(true);

      // Get or create class
      let classWs = ClassService.getClassByCode(code);
      if (!classWs) {
        classWs = ClassService.createClass({
          code: code,
          name: 'Entrepreneurship & Innovation',
          instructor: 'Professor',
          institution: 'University at Buffalo',
          semester: 'Spring',
          year: 2024,
          students: [],
          isActive: true
        });
      }

      // Get all workspaces that have this class code
      const allWorkspaces = ProjectService.getAllWorkspaces();
      const classWorkspaces = allWorkspaces.filter(w => w.classCode === code);

      // Create ClassWorkspace from ClassInfo
      const workspace: ClassWorkspace = {
        ...classWs,
        year: classWs.year || new Date().getFullYear(),
        isActive: classWs.isActive !== undefined ? classWs.isActive : true,
        allowPublicProjects: classWs.allowPublicProjects !== undefined ? classWs.allowPublicProjects : true,
        requireProjectSubmission: classWs.requireProjectSubmission !== undefined ? classWs.requireProjectSubmission : false,
        startDate: classWs.startDate || new Date().toISOString(),
        endDate: classWs.endDate || new Date(Date.now() + 90 * 24 * 60 * 60 * 1000).toISOString(), // 90 days from now
        classCode: classWs.code,
        teacherCode: `TEACH-${classWs.code}`,
        studentWorkspaces: [],
        assignments: [],
        permissions: {
          canViewAllStudentWork: true,
          canEditStudentProjects: true,
          canCreateAssignments: true,
          canExportClassData: true,
          canManageStudentAccess: true,
          canViewPrivateNotes: true
        }
      };

      setClassWorkspace(workspace);

      // Set student workspaces
      setStudentWorkspaces(classWorkspaces);

      // Load students
      const classStudents = ClassService.getClassStudents(classWs.code);
      setStudents(classStudents);

      // Generate analytics
      const classAnalytics = ClassService.generateClassAnalytics(classWs.code);
      setAnalytics(classAnalytics);

      // Generate student insights
      const insights = generateStudentInsights(classWorkspaces, classStudents);
      setStudentInsights(insights);

      // Analyze student risks for interventions
      const risks = classWorkspaces.map(ws => InterventionService.analyzeStudentRisk(ws));
      setStudentRisks(risks);

    } catch (err) {
      logger.error('Error loading professor data:', err);
    } finally {
      setLoading(false);
    }
  };

  const generateStudentInsights = (workspaces: Workspace[], students: ClassStudent[]): StudentInsight[] => {
    return workspaces.map(workspace => {
      const student = students.find(s => s.projectCode === workspace.code);
      const weeksSinceStart = Math.max(1, Math.floor((Date.now() - new Date(workspace.createdAt).getTime()) / (1000 * 60 * 60 * 24 * 7)));

      const pivotVelocity = workspace.pivots.length / weeksSinceStart;
      const iterationSpeed = workspace.versions.length / weeksSinceStart;

      // Calculate hypothesis testing (mock for now)
      const hypothesisTesting = Math.min(100, (workspace.pivots.length * 25));

      // Calculate customer engagement (based on journal entries)
      const customerEngagement = workspace.journal?.filter(j =>
        j.content.toLowerCase().includes('customer') ||
        j.content.toLowerCase().includes('interview') ||
        j.content.toLowerCase().includes('user')
      ).length || 0;

      // Determine risk score
      let riskScore: 'low' | 'medium' | 'high' | 'critical' = 'low';
      let recommendation = '';

      if (pivotVelocity < 0.5 && iterationSpeed < 2) {
        riskScore = 'critical';
        recommendation = 'Student appears stuck. Immediate intervention needed.';
      } else if (pivotVelocity > 3) {
        riskScore = 'high';
        recommendation = 'Too many pivots. Help student focus on validation.';
      } else if (customerEngagement < 3) {
        riskScore = 'medium';
        recommendation = 'Encourage more customer discovery interviews.';
      } else {
        riskScore = 'low';
        recommendation = 'On track. Continue monitoring progress.';
      }

      // Calculate completion percentage based on various factors
      const completionPercentage = Math.min(100, Math.round(
        (hypothesisTesting * 0.3) +
        (Math.min(customerEngagement * 10, 30)) +
        (Math.min(iterationSpeed * 10, 20)) +
        (workspace.pivots.length > 0 ? 20 : 0)
      ));

      return {
        studentName: student?.studentName || 'Unknown',
        projectCode: workspace.code,
        pivotVelocity,
        hypothesisTesting,
        customerEngagement,
        iterationSpeed,
        completionPercentage,
        riskScore,
        recommendation
      };
    });
  };

  const getRiskColor = (risk: string) => {
    switch (risk) {
      case 'critical': return 'bg-red-500 text-white';
      case 'high': return 'bg-orange-500 text-white';
      case 'medium': return 'bg-yellow-500 text-black';
      case 'low': return 'bg-green-500 text-white';
      default: return 'bg-gray-500 text-white';
    }
  };

  const assessStudentProgress = (workspace: Workspace, module: SyllabusModule): number => {
    let score = 0;
    let totalWeight = 0;

    module.assessmentCriteria.forEach(criterion => {
      let criterionScore = 0;

      // Assess based on actual BMC data
      if (criterion.name === 'Problem Clarity') {
        criterionScore = workspace.bmcData?.customerSegments ? 70 : 30;
      } else if (criterion.name === 'Customer Understanding') {
        const customerMentions = workspace.journal?.filter(j =>
          j.content.toLowerCase().includes('customer')
        ).length || 0;
        criterionScore = Math.min(100, customerMentions * 20);
      } else if (criterion.name === 'Pivot Readiness') {
        criterionScore = workspace.pivots.length > 0 ? 80 : 40;
      } else if (criterion.name === 'Solution-Problem Fit') {
        criterionScore = workspace.bmcData?.valuePropositions ? 60 : 20;
      } else if (criterion.name === 'Resource Efficiency') {
        criterionScore = workspace.bmcData?.keyResources ? 50 : 20;
      } else if (criterion.name === 'Iteration Quality') {
        criterionScore = Math.min(100, workspace.versions.length * 15);
      }

      score += (criterionScore * criterion.weight) / 100;
      totalWeight += criterion.weight;
    });

    return totalWeight > 0 ? Math.round((score / totalWeight) * 100) : 0;
  };

  const handleClassCodeSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (classCode.length >= 3) {
      localStorage.setItem(`professor_class_${professorCode || 'default'}`, classCode);
      setShowClassCodeEntry(false);
      setLoading(true);
      loadProfessorData(classCode);
    }
  };

  if (showClassCodeEntry) {
    return (
      <div className="min-h-screen bg-black flex items-center justify-center">
        <Card className="max-w-md w-full mx-4 p-8 bg-zinc-900">
          <h2 className="text-2xl font-bold text-white mb-2">Professor Dashboard</h2>
          <p className="text-gray-400 mb-6">
            Enter your class code to view student projects
          </p>
          <form onSubmit={handleClassCodeSubmit} className="space-y-4">
            <div>
              <label className="block text-sm font-medium text-gray-300 mb-2">
                Class Code (e.g., ENT-101)
              </label>
              <input
                type="text"
                value={classCode}
                onChange={(e) => setClassCode(e.target.value.toUpperCase())}
                placeholder="ENT-101"
                className="w-full px-4 py-3 bg-black border border-zinc-700 rounded-lg focus:border-blue-500 focus:outline-none text-white font-mono"
                pattern="[A-Z]{3,4}-\d{3}"
              />
              <p className="text-xs text-gray-500 mt-2">
                Students will use this code when creating their projects
              </p>
            </div>
            <Button type="submit" variant="primary" className="w-full">
              Access Dashboard
            </Button>
            {onBack && (
              <Button type="button" onClick={onBack} variant="outline" className="w-full">
                Back
              </Button>
            )}
          </form>
        </Card>
      </div>
    );
  }

  if (loading) {
    return (
      <div className="min-h-screen bg-black flex items-center justify-center">
        <div className="animate-spin rounded-full h-12 w-12 border-b-2 border-blue-500"></div>
      </div>
    );
  }

  if (!classWorkspace || studentWorkspaces.length === 0) {
    return (
      <div className="min-h-screen bg-black text-white">
        <header className="border-b border-zinc-800 bg-black/80 backdrop-blur-md sticky top-0 z-50">
          <div className="max-w-7xl mx-auto px-6 py-4">
            <div className="flex justify-between items-center">
              <div>
                <h1 className="text-2xl font-bold">Professor Dashboard</h1>
                <p className="text-gray-400 text-sm">
                  Class Code: <span className="font-mono font-bold text-blue-500">{classCode}</span>
                </p>
              </div>
              <Button onClick={() => {
                setShowClassCodeEntry(true);
                setClassCode('');
                localStorage.removeItem(`professor_class_${professorCode || 'default'}`);
              }} variant="outline">
                Change Class
              </Button>
            </div>
          </div>
        </header>
        <div className="max-w-7xl mx-auto px-6 py-16 text-center">
          <div className="text-6xl mb-4">📚</div>
          <h2 className="text-2xl font-bold mb-2">No Student Projects Yet</h2>
          <p className="text-gray-400 mb-8">
            Students can join your class by entering the class code <span className="font-mono font-bold text-blue-500">{classCode}</span>
            <br />when creating their projects.
          </p>
          <div className="max-w-2xl mx-auto p-6 bg-zinc-900 rounded-lg text-left">
            <h3 className="font-bold mb-3">How students join your class:</h3>
            <ol className="list-decimal list-inside space-y-2 text-gray-400">
              <li>Students go to buffaloprojects.com</li>
              <li>Click "Start Project" to create their workspace</li>
              <li>Select "Class Assignment" as project type</li>
              <li>Enter your class code: <span className="font-mono text-blue-500">{classCode}</span></li>
              <li>Their project will appear in your dashboard automatically</li>
            </ol>
          </div>
        </div>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-black text-white">
      {/* Header */}
      <header className="border-b border-zinc-800 bg-black/80 backdrop-blur-md sticky top-0 z-50">
        <div className="max-w-7xl mx-auto px-6 py-4">
          <div className="flex justify-between items-center">
            <div>
              <h1 className="text-2xl font-bold">Professor Dashboard</h1>
              <p className="text-gray-400 text-sm">
                {classWorkspace?.name} • {classWorkspace?.semester} {classWorkspace?.year}
              </p>
            </div>
            <div className="flex items-center gap-4">
              <span className="text-sm text-gray-400">
                Class Code: <span className="font-mono font-bold text-blue-500">{classWorkspace?.classCode}</span>
              </span>
              <Button onClick={() => navigate('/')} variant="outline">
                Exit Dashboard
              </Button>
            </div>
          </div>

          {/* Navigation Tabs */}
          <nav className="flex gap-8 mt-6">
            {[
              { key: 'overview', label: 'Overview', icon: '📊' },
              { key: 'syllabus', label: 'Syllabus Tracking', icon: '📚' },
              { key: 'canvas', label: 'Live Canvases', icon: '🎯' },
              { key: 'interventions', label: 'Interventions', icon: '⚠️' }
            ].map(tab => (
              <button
                key={tab.key}
                onClick={() => setActiveView(tab.key as any)}
                className={`pb-3 px-1 border-b-2 transition-all ${
                  activeView === tab.key
                    ? 'border-blue-500 text-blue-500'
                    : 'border-transparent text-gray-400 hover:text-white'
                }`}
              >
                <span className="mr-2">{tab.icon}</span>
                {tab.label}
              </button>
            ))}
          </nav>
        </div>
      </header>

      <div className="max-w-7xl mx-auto px-6 py-8">
        {/* Overview Tab */}
        {activeView === 'overview' && (
          <div className="space-y-6">
            {/* Key Metrics */}
            <div className="grid grid-cols-1 md:grid-cols-4 gap-4">
              <Card className="p-6 bg-gradient-to-br from-blue-600 to-blue-700">
                <div className="text-3xl font-bold">{studentWorkspaces.length}</div>
                <div className="text-blue-100">Active Students</div>
                <div className="text-xs text-blue-200 mt-1">
                  {analytics?.activeStudents || 0} submitted this week
                </div>
              </Card>

              <Card className="p-6 bg-gradient-to-br from-green-600 to-green-700">
                <div className="text-3xl font-bold">
                  {Math.round((analytics?.averagePivots || 0) * 10) / 10}
                </div>
                <div className="text-green-100">Avg Pivots</div>
                <div className="text-xs text-green-200 mt-1">
                  Learning iterations per student
                </div>
              </Card>

              <Card className="p-6 bg-gradient-to-br from-purple-600 to-purple-700">
                <div className="text-3xl font-bold">
                  {studentInsights.filter(s => s.customerEngagement >= 5).length}
                </div>
                <div className="text-purple-100">Customer Validated</div>
                <div className="text-xs text-purple-200 mt-1">
                  Students with 5+ interviews
                </div>
              </Card>

              <Card className="p-6 bg-gradient-to-br from-orange-600 to-orange-700">
                <div className="text-3xl font-bold">
                  {studentInsights.filter(s => s.riskScore === 'high' || s.riskScore === 'critical').length}
                </div>
                <div className="text-orange-100">Need Attention</div>
                <div className="text-xs text-orange-200 mt-1">
                  Students at risk
                </div>
              </Card>
            </div>

            {/* Student Leaderboard */}
            <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
              <Card className="p-6 bg-zinc-900">
                <h3 className="text-lg font-bold mb-4 text-green-400">🏆 Top Performers</h3>
                <div className="space-y-3">
                  {studentInsights
                    .sort((a, b) => {
                      const aScore = a.completionPercentage + (a.pivotVelocity * 10) + (a.customerEngagement * 5);
                      const bScore = b.completionPercentage + (b.pivotVelocity * 10) + (b.customerEngagement * 5);
                      return bScore - aScore;
                    })
                    .slice(0, 3)
                    .map((insight, idx) => {
                      const workspace = studentWorkspaces.find(w => w.code === insight.projectCode);
                      const trophies = ['🥇', '🥈', '🥉'];
                      return (
                        <div key={insight.projectCode} className="flex items-center justify-between p-3 bg-black rounded-lg">
                          <div className="flex items-center gap-3">
                            <span className="text-xl">{trophies[idx]}</span>
                            <div>
                              <div className="font-medium">{workspace?.projectName}</div>
                              <div className="text-sm text-gray-400">{insight.studentName}</div>
                            </div>
                          </div>
                          <div className="text-right">
                            <div className="text-sm font-medium text-green-400">{insight.completionPercentage}% complete</div>
                            <div className="text-xs text-gray-400">{insight.pivotVelocity.toFixed(1)} pivots/week</div>
                          </div>
                        </div>
                      );
                    })}
                </div>
              </Card>

              <Card className="p-6 bg-zinc-900">
                <h3 className="text-lg font-bold mb-4 text-red-400">🚨 Needs Support</h3>
                <div className="space-y-3">
                  {studentRisks
                    .filter(risk => risk.riskLevel === 'CRITICAL' || risk.riskLevel === 'HIGH')
                    .slice(0, 3)
                    .map(risk => (
                      <div key={risk.workspaceCode} className="flex items-center justify-between p-3 bg-black rounded-lg border border-red-500/20">
                        <div className="flex items-center gap-3">
                          <span className="text-xl">⚠️</span>
                          <div>
                            <div className="font-medium">{risk.studentName}</div>
                            <div className="text-sm text-gray-400">
                              {risk.daysInactive} days inactive
                            </div>
                          </div>
                        </div>
                        <div className="text-right">
                          <div className={`text-sm font-medium ${risk.riskLevel === 'CRITICAL' ? 'text-red-400' : 'text-orange-400'}`}>
                            {risk.riskLevel}
                          </div>
                          <div className="text-xs text-gray-400">{risk.completionPercentage}% complete</div>
                        </div>
                      </div>
                    ))}
                  {studentRisks.filter(risk => risk.riskLevel === 'CRITICAL' || risk.riskLevel === 'HIGH').length === 0 && (
                    <div className="text-center py-6 text-gray-400">
                      <div className="text-2xl mb-2">✅</div>
                      <div>All students on track!</div>
                    </div>
                  )}
                </div>
              </Card>
            </div>

            {/* Student Grid with Insights */}
            <Card className="p-6 bg-zinc-900">
              <h3 className="text-xl font-bold mb-4">Student Progress & Risk Assessment</h3>
              <div className="space-y-3">
                {studentInsights.map(insight => {
                  const workspace = studentWorkspaces.find(w => w.code === insight.projectCode);
                  return (
                    <div
                      key={insight.projectCode}
                      className="p-4 bg-black rounded-lg border border-zinc-800 hover:border-zinc-600 transition-all cursor-pointer"
                      onClick={() => setSelectedStudent(insight.projectCode)}
                    >
                      <div className="flex justify-between items-start">
                        <div className="flex-1">
                          <div className="flex items-center gap-3">
                            <h4 className="font-semibold">
                              {workspace?.projectName || 'Untitled Project'}
                            </h4>
                            <span className="text-sm text-gray-400">
                              by {insight.studentName}
                            </span>
                            <span className={`px-2 py-1 rounded text-xs font-medium ${getRiskColor(insight.riskScore)}`}>
                              {insight.riskScore.toUpperCase()}
                            </span>
                          </div>
                          <p className="text-gray-400 text-sm mt-1">
                            {workspace?.description || 'No description'}
                          </p>
                        </div>
                      </div>

                      <div className="grid grid-cols-4 gap-4 mt-4">
                        <div>
                          <div className="text-xs text-gray-500">Pivot Velocity</div>
                          <div className="font-semibold">
                            {insight.pivotVelocity.toFixed(1)}/week
                          </div>
                        </div>
                        <div>
                          <div className="text-xs text-gray-500">Hypothesis Testing</div>
                          <div className="font-semibold">{insight.hypothesisTesting}%</div>
                        </div>
                        <div>
                          <div className="text-xs text-gray-500">Customer Interviews</div>
                          <div className="font-semibold">{insight.customerEngagement}</div>
                        </div>
                        <div>
                          <div className="text-xs text-gray-500">Iteration Speed</div>
                          <div className="font-semibold">
                            {insight.iterationSpeed.toFixed(1)}/week
                          </div>
                        </div>
                      </div>

                      {insight.recommendation && (
                        <div className="mt-3 p-2 bg-zinc-800 rounded text-sm">
                          <span className="text-yellow-400">💡 Recommendation:</span> {insight.recommendation}
                        </div>
                      )}
                    </div>
                  );
                })}
              </div>
            </Card>
          </div>
        )}

        {/* Syllabus Tracking Tab */}
        {activeView === 'syllabus' && (
          <div className="space-y-6">
            {syllabusModules.map(module => {
              const currentDate = new Date();
              const dueDate = new Date(module.dueDate);
              const daysUntilDue = Math.ceil((dueDate.getTime() - currentDate.getTime()) / (1000 * 60 * 60 * 24));

              return (
                <Card key={module.id} className="p-6 bg-zinc-900">
                  <div className="flex justify-between items-start mb-4">
                    <div>
                      <h3 className="text-xl font-bold">
                        Week {module.week}: {module.title}
                      </h3>
                      <p className="text-gray-400 text-sm">
                        Due: {formatDate(module.dueDate)} ({daysUntilDue} days remaining)
                      </p>
                    </div>
                    <span className={`px-3 py-1 rounded text-sm font-medium ${
                      daysUntilDue < 0 ? 'bg-red-500 text-white' :
                      daysUntilDue <= 2 ? 'bg-yellow-500 text-black' :
                      'bg-green-500 text-white'
                    }`}>
                      {daysUntilDue < 0 ? 'Overdue' : daysUntilDue === 0 ? 'Due Today' : `${daysUntilDue} days`}
                    </span>
                  </div>

                  <div className="mb-4">
                    <h4 className="font-semibold text-sm mb-2">Learning Objectives:</h4>
                    <ul className="list-disc list-inside text-gray-400 text-sm space-y-1">
                      {module.objectives.map((obj, i) => (
                        <li key={i}>{obj}</li>
                      ))}
                    </ul>
                  </div>

                  <div className="mb-4">
                    <h4 className="font-semibold text-sm mb-2">Assessment Criteria:</h4>
                    <div className="space-y-2">
                      {module.assessmentCriteria.map(criterion => (
                        <div key={criterion.name} className="p-3 bg-black rounded">
                          <div className="flex justify-between items-center mb-1">
                            <span className="font-medium">{criterion.name}</span>
                            <span className="text-sm text-gray-400">{criterion.weight}% weight</span>
                          </div>
                          <p className="text-sm text-gray-400 mb-2">{criterion.description}</p>
                          <div className="flex flex-wrap gap-2">
                            {criterion.evidenceRequired.map((evidence, i) => (
                              <span key={i} className="text-xs px-2 py-1 bg-zinc-800 rounded">
                                {evidence}
                              </span>
                            ))}
                          </div>
                        </div>
                      ))}
                    </div>
                  </div>

                  {/* Student Progress for this Module */}
                  <div>
                    <h4 className="font-semibold text-sm mb-2">Student Completion:</h4>
                    <div className="grid grid-cols-2 md:grid-cols-4 gap-2">
                      {studentWorkspaces.slice(0, 8).map(workspace => {
                        const progress = assessStudentProgress(workspace, module);
                        return (
                          <div key={workspace.code} className="p-2 bg-black rounded">
                            <div className="text-xs text-gray-400 truncate">
                              {workspace.projectName}
                            </div>
                            <div className="mt-1">
                              <div className="flex items-center gap-2">
                                <div className="flex-1 h-2 bg-zinc-800 rounded">
                                  <div
                                    className={`h-2 rounded transition-all ${
                                      progress >= 80 ? 'bg-green-500' :
                                      progress >= 60 ? 'bg-yellow-500' :
                                      progress >= 40 ? 'bg-orange-500' :
                                      'bg-red-500'
                                    }`}
                                    style={{ width: `${progress}%` }}
                                  />
                                </div>
                                <span className="text-xs font-medium">{progress}%</span>
                              </div>
                            </div>
                          </div>
                        );
                      })}
                    </div>
                  </div>
                </Card>
              );
            })}
          </div>
        )}

        {/* Live Canvas View Tab */}
        {activeView === 'canvas' && (
          <div className="space-y-6">
            <Card className="p-6 bg-zinc-900">
              <h3 className="text-xl font-bold mb-4">Live Business Model Canvases</h3>
              <p className="text-gray-400 mb-6">
                Real-time view of student progress on their Business Model Canvas
              </p>
              <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
                {studentWorkspaces.map(workspace => {
                  const student = students.find(s => s.projectCode === workspace.code);
                  const completedSections = Object.values(workspace.bmcData || {}).filter(v => v).length;
                  const totalSections = 9; // BMC has 9 sections
                  const completionPercentage = Math.round((completedSections / totalSections) * 100);

                  return (
                    <div key={workspace.code} className="p-4 bg-black rounded-lg border border-zinc-800">
                      <div className="flex justify-between items-start mb-3">
                        <div>
                          <h4 className="font-semibold">{workspace.projectName || 'Untitled'}</h4>
                          <p className="text-sm text-gray-400">
                            {student?.studentName || 'Unknown'} • {workspace.code}
                          </p>
                        </div>
                        <span className={`px-2 py-1 rounded text-xs font-medium ${
                          completionPercentage >= 80 ? 'bg-green-500 text-white' :
                          completionPercentage >= 50 ? 'bg-yellow-500 text-black' :
                          'bg-red-500 text-white'
                        }`}>
                          {completionPercentage}% Complete
                        </span>
                      </div>

                      {/* Mini BMC View */}
                      <div className="grid grid-cols-3 gap-2 text-xs">
                        <div className={`p-2 rounded ${
                          workspace.bmcData?.keyPartners ? 'bg-green-900/30 border border-green-500/30' : 'bg-zinc-800'
                        }`}>
                          <div className="font-medium mb-1">Key Partners</div>
                          <div className="text-gray-400 line-clamp-2">
                            {workspace.bmcData?.keyPartners || 'Empty'}
                          </div>
                        </div>
                        <div className={`p-2 rounded ${
                          workspace.bmcData?.keyActivities ? 'bg-green-900/30 border border-green-500/30' : 'bg-zinc-800'
                        }`}>
                          <div className="font-medium mb-1">Key Activities</div>
                          <div className="text-gray-400 line-clamp-2">
                            {workspace.bmcData?.keyActivities || 'Empty'}
                          </div>
                        </div>
                        <div className={`p-2 rounded ${
                          workspace.bmcData?.valuePropositions ? 'bg-green-900/30 border border-green-500/30' : 'bg-zinc-800'
                        }`}>
                          <div className="font-medium mb-1">Value Props</div>
                          <div className="text-gray-400 line-clamp-2">
                            {workspace.bmcData?.valuePropositions || 'Empty'}
                          </div>
                        </div>
                        <div className={`p-2 rounded ${
                          workspace.bmcData?.customerRelationships ? 'bg-green-900/30 border border-green-500/30' : 'bg-zinc-800'
                        }`}>
                          <div className="font-medium mb-1">Customer Relations</div>
                          <div className="text-gray-400 line-clamp-2">
                            {workspace.bmcData?.customerRelationships || 'Empty'}
                          </div>
                        </div>
                        <div className={`p-2 rounded ${
                          workspace.bmcData?.channels ? 'bg-green-900/30 border border-green-500/30' : 'bg-zinc-800'
                        }`}>
                          <div className="font-medium mb-1">Channels</div>
                          <div className="text-gray-400 line-clamp-2">
                            {workspace.bmcData?.channels || 'Empty'}
                          </div>
                        </div>
                        <div className={`p-2 rounded ${
                          workspace.bmcData?.customerSegments ? 'bg-green-900/30 border border-green-500/30' : 'bg-zinc-800'
                        }`}>
                          <div className="font-medium mb-1">Customers</div>
                          <div className="text-gray-400 line-clamp-2">
                            {workspace.bmcData?.customerSegments || 'Empty'}
                          </div>
                        </div>
                      </div>

                      <div className="grid grid-cols-2 gap-2 mt-2 text-xs">
                        <div className={`p-2 rounded ${
                          workspace.bmcData?.costStructure ? 'bg-green-900/30 border border-green-500/30' : 'bg-zinc-800'
                        }`}>
                          <div className="font-medium mb-1">Cost Structure</div>
                          <div className="text-gray-400 line-clamp-2">
                            {workspace.bmcData?.costStructure || 'Empty'}
                          </div>
                        </div>
                        <div className={`p-2 rounded ${
                          workspace.bmcData?.revenueStreams ? 'bg-green-900/30 border border-green-500/30' : 'bg-zinc-800'
                        }`}>
                          <div className="font-medium mb-1">Revenue Streams</div>
                          <div className="text-gray-400 line-clamp-2">
                            {workspace.bmcData?.revenueStreams || 'Empty'}
                          </div>
                        </div>
                      </div>

                      <div className="flex gap-2 mt-3">
                        <Button
                          size="sm"
                          variant="outline"
                          onClick={() => navigate(`/workspace/${workspace.code}`)}
                        >
                          View Full Canvas
                        </Button>
                        <Button
                          size="sm"
                          variant="outline"
                        >
                          Provide Feedback
                        </Button>
                      </div>
                    </div>
                  );
                })}
              </div>
            </Card>
          </div>
        )}


        {/* Interventions Tab */}
        {activeView === 'interventions' && (
          <InterventionPanel
            studentRisks={studentRisks}
            onInterventionSent={(risk, intervention) => {
              logger.info('Intervention sent:', { risk, intervention });
              // Refresh risks after intervention
              const updatedRisks = studentWorkspaces.map(ws => InterventionService.analyzeStudentRisk(ws));
              setStudentRisks(updatedRisks);
            }}
          />
        )}
      </div>
    </div>
  );
};

export default ProfessorDashboard;