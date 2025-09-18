import React, { useState, useEffect, useRef } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
// import gsap from 'gsap'; // Removed to reduce bundle size
import { ClassService } from '../services/classService';
import { ClassWorkspace, ClassAnalytics, Workspace, ClassStudent } from '../types';
import { Card } from '../components/ui/Card';
import { Button } from '../components/ui/Button';
import { logger } from '../utils/logger';

interface TeacherDashboardProps {
  teacherCode: string;
  onLogout: () => void;
}

export const TeacherDashboard: React.FC<TeacherDashboardProps> = ({ 
  teacherCode, 
  onLogout 
}) => {
  const [classWorkspace, setClassWorkspace] = useState<ClassWorkspace | null>(null);
  const [studentWorkspaces, setStudentWorkspaces] = useState<Workspace[]>([]);
  const [students, setStudents] = useState<ClassStudent[]>([]);
  const [analytics, setAnalytics] = useState<ClassAnalytics | null>(null);
  const [activeTab, setActiveTab] = useState<'projects' | 'insights' | 'live'>('projects');
  const [_selectedProject, setSelectedProject] = useState<Workspace | null>(null);
  const [viewMode, setViewMode] = useState<'grid' | 'timeline' | 'canvas'>('grid');
  const containerRef = useRef<HTMLDivElement>(null);
  const projectsRef = useRef<HTMLDivElement[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    loadClassData();
  }, [teacherCode]);

  useEffect(() => {
    if (studentWorkspaces.length > 0) {
      // Animation handled by framer-motion now
      /*
      const ctx = gsap.context(() => {
        gsap.fromTo(
          '.project-card',
          {
            opacity: 0,
            y: 30,
            scale: 0.95
          },
          {
            opacity: 1,
            y: 0,
            scale: 1,
            duration: 0.6,
            stagger: 0.1,
            ease: 'power3.out'
          }
        );
      }, containerRef);

      return () => ctx.revert();
      */
    }
  }, [studentWorkspaces, viewMode]);

  const loadClassData = async () => {
    try {
      setLoading(true);
      
      // Get class workspace
      const authResult = ClassService.authenticateTeacher(teacherCode);
      if (!authResult.isValid || !authResult.classWorkspace) {
        setError(authResult.message || 'Invalid teacher code');
        return;
      }

      const classWs = authResult.classWorkspace;
      setClassWorkspace(classWs);

      // Load students and their workspaces
      const classStudents = ClassService.getClassStudents(classWs.classCode);
      setStudents(classStudents);

      const studentWs = ClassService.getStudentWorkspacesForTeacher(classWs.classCode);
      setStudentWorkspaces(studentWs);

      // Generate analytics
      const classAnalytics = ClassService.generateClassAnalytics(classWs.classCode);
      setAnalytics(classAnalytics);

    } catch (err) {
      setError('Error loading class data');
      logger.error('Error loading class data:', err);
    } finally {
      setLoading(false);
    }
  };

  const formatDate = (dateString: string) => {
    return new Date(dateString).toLocaleDateString();
  };

  const getStatusColor = (lastActive: string) => {
    const daysSinceActive = (Date.now() - new Date(lastActive).getTime()) / (1000 * 60 * 60 * 24);
    if (daysSinceActive < 1) {return 'text-green-600 bg-green-100';}
    if (daysSinceActive < 7) {return 'text-yellow-600 bg-yellow-100';}
    return 'text-red-600 bg-red-100';
  };

  const getStatusText = (lastActive: string) => {
    const daysSinceActive = (Date.now() - new Date(lastActive).getTime()) / (1000 * 60 * 60 * 24);
    if (daysSinceActive < 1) {return 'Active Today';}
    if (daysSinceActive < 7) {return `Active ${Math.floor(daysSinceActive)} days ago`;}
    return 'Inactive';
  };

  if (loading) {
    return (
      <div className="min-h-screen bg-[#000000] flex items-center justify-center">
        <div className="text-center">
          <div className="animate-spin rounded-full h-12 w-12 border-b-2 border-[#0070f3] mx-auto mb-4"></div>
          <p className="text-[#a3a3a3]">Loading class dashboard...</p>
        </div>
      </div>
    );
  }

  if (error || !classWorkspace) {
    return (
      <div className="min-h-screen bg-[#000000] flex items-center justify-center">
        <Card className="max-w-md w-full mx-4 bg-[#111111] border-[#262626]">
          <div className="text-center p-6">
            <div className="text-[#ee0a24] text-4xl mb-4">⚠️</div>
            <h2 className="text-xl font-bold text-white mb-2">Access Error</h2>
            <p className="text-[#a3a3a3] mb-4">{error}</p>
            <Button onClick={onLogout} className="w-full">
              Back to Login
            </Button>
          </div>
        </Card>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-[#000000]">
      {/* Header */}
      <div className="bg-[#000000] shadow-sm border-b border-[#262626]">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
          <div className="flex justify-between items-center py-4">
            <div>
              <h1 className="text-2xl font-bold text-white">{classWorkspace.name}</h1>
              <p className="text-[#a3a3a3]">
                {classWorkspace.semester} {classWorkspace.year} • Instructor: {classWorkspace.instructor}
              </p>
              <p className="text-sm text-[#737373]">
                Class Code: <span className="font-mono font-medium">{classWorkspace.classCode}</span>
              </p>
            </div>
            <div className="flex items-center space-x-4">
              <div className="text-right">
                <p className="text-sm text-[#737373]">Teacher Code</p>
                <p className="font-mono text-sm font-medium text-white">{teacherCode}</p>
              </div>
              <Button onClick={onLogout} variant="outline">
                Logout
              </Button>
            </div>
          </div>
        </div>
      </div>

      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-8">
        {/* Navigation Tabs */}
        <div className="mb-8">
          <nav className="flex space-x-8">
            {[
              { key: 'projects', label: 'Projects', icon: '🚀' },
              { key: 'insights', label: 'Insights', icon: '📊' },
              { key: 'live', label: 'Live Feed', icon: '⚡' },
            ].map((tab) => (
              <button
                key={tab.key}
                onClick={() => setActiveTab(tab.key as any)}
                className={`py-2 px-1 border-b-2 font-medium text-sm flex items-center space-x-2 transition-all duration-300 ${
                  activeTab === tab.key
                    ? 'border-[#0070f3] text-[#0070f3]'
                    : 'border-transparent text-[#737373] hover:text-[#a3a3a3] hover:border-[#404040]'
                }`}
              >
                <span>{tab.icon}</span>
                <span>{tab.label}</span>
              </button>
            ))}
          </nav>
        </div>

        {/* Projects Tab */}
        {activeTab === 'projects' && (
          <motion.div 
            ref={containerRef}
            className="space-y-6"
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            transition={{ duration: 0.6 }}
          >
            {/* View Controls */}
            <div className="flex justify-between items-center">
              <div className="flex items-center space-x-4">
                <h3 className="text-xl font-semibold text-white">Student Projects</h3>
                <div className="flex items-center space-x-2 text-[#a3a3a3]">
                  <span className="text-sm">{studentWorkspaces.length} active projects</span>
                  <div className="w-2 h-2 bg-[#00d924] rounded-full animate-pulse"></div>
                </div>
              </div>
              
              <div className="flex items-center space-x-2">
                {['grid', 'timeline', 'canvas'].map((mode) => (
                  <button
                    key={mode}
                    onClick={() => setViewMode(mode as any)}
                    className={`px-3 py-1 rounded-lg text-sm font-medium transition-all duration-300 ${viewMode === mode ? 'bg-[#0070f3] text-white' : 'bg-[#262626] text-[#a3a3a3] hover:bg-[#404040]'}`}
                  >
                    {mode.charAt(0).toUpperCase() + mode.slice(1)}
                  </button>
                ))}
              </div>
            </div>

            {/* Dynamic Project Views */}
            <AnimatePresence mode="wait">
              {viewMode === 'grid' && (
                <motion.div
                  key="grid"
                  initial={{ opacity: 0, x: 20 }}
                  animate={{ opacity: 1, x: 0 }}
                  exit={{ opacity: 0, x: -20 }}
                  transition={{ duration: 0.3 }}
                  className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6"
                >
                  {studentWorkspaces.map((workspace, index) => {
                    const student = students.find(s => s.projectCode === workspace.code);
                    const getProjectStageColor = (stage?: string) => {
                      const stageColors: Record<string, string> = {
                        idea: '#737373',
                        research: '#f5a623', 
                        planning: '#0070f3',
                        building: '#ff6b35',
                        testing: '#7c3aed',
                        launching: '#00d924',
                        scaling: '#ee0a24'
                      };
                      return stageColors[stage || 'idea'] || '#737373';
                    };

                    return (
                      <motion.div
                        key={workspace.code}
                        ref={(el) => { if (el) {projectsRef.current[index] = el;} }}
                        className="project-card cursor-pointer"
                        whileHover={{ 
                          scale: 1.03, 
                          y: -5,
                          transition: { type: "spring", stiffness: 300, damping: 25 }
                        }}
                        whileTap={{ scale: 0.98 }}
                        onClick={() => setSelectedProject(workspace)}
                      >
                        <Card className="p-6 bg-[#111111] border-[#262626] hover:border-[#404040] transition-all duration-300 h-full">
                          <div className="flex justify-between items-start mb-4">
                            <div className="flex-1">
                              <div className="flex items-center space-x-2 mb-2">
                                <div 
                                  className="w-3 h-3 rounded-full" 
                                  style={{ backgroundColor: getProjectStageColor(student?.currentStage) }}
                                ></div>
                                <span className="text-xs text-[#a3a3a3] uppercase tracking-wide">
                                  {student?.currentStage || 'idea'}
                                </span>
                              </div>
                              <h4 className="text-lg font-semibold text-white mb-1">
                                {workspace.projectName || 'Untitled Project'}
                              </h4>
                              {student?.studentName && (
                                <p className="text-[#0070f3] text-sm font-medium mb-2">
                                  {student.studentName}
                                </p>
                              )}
                              <p className="text-[#a3a3a3] text-sm line-clamp-3">
                                {workspace.description || 'No description available'}
                              </p>
                            </div>
                          </div>

                          <div className="flex justify-between items-center text-xs text-[#737373]">
                            <span>Code: {workspace.code}</span>
                            <div className="flex items-center space-x-3">
                              <span>{workspace.versions.length} versions</span>
                              <span>{workspace.pivots.length} pivots</span>
                            </div>
                          </div>

                          {workspace.pivots.length > 0 && (
                            <div className="mt-3 pt-3 border-t border-[#262626]">
                              <div className="text-xs text-[#a3a3a3] mb-1">Latest pivot:</div>
                              <div className="flex items-center space-x-2">
                                <div className={`w-2 h-2 rounded-full ${
                                  workspace.pivots[workspace.pivots.length - 1].magnitude === 'major' ? 'bg-[#ee0a24]' :
                                  workspace.pivots[workspace.pivots.length - 1].magnitude === 'minor' ? 'bg-[#f5a623]' : 'bg-[#737373]'
                                }`}></div>
                                <span className="text-xs text-[#a3a3a3]">
                                  {formatDate(workspace.pivots[workspace.pivots.length - 1].date)}
                                </span>
                              </div>
                            </div>
                          )}
                        </Card>
                      </motion.div>
                    );
                  })}
                </motion.div>
              )}

              {viewMode === 'timeline' && (
                <motion.div
                  key="timeline"
                  initial={{ opacity: 0, x: 20 }}
                  animate={{ opacity: 1, x: 0 }}
                  exit={{ opacity: 0, x: -20 }}
                  transition={{ duration: 0.3 }}
                  className="space-y-4"
                >
                  {studentWorkspaces
                    .sort((a, b) => new Date(b.lastModified).getTime() - new Date(a.lastModified).getTime())
                    .map((workspace, index) => {
                      const student = students.find(s => s.projectCode === workspace.code);
                      return (
                        <motion.div
                          key={workspace.code}
                          initial={{ opacity: 0, x: -20 }}
                          animate={{ opacity: 1, x: 0 }}
                          transition={{ duration: 0.4, delay: index * 0.1 }}
                          className="project-card"
                        >
                          <Card className="p-6 bg-[#111111] border-[#262626] cursor-pointer hover:border-[#404040] transition-all duration-300"
                                onClick={() => setSelectedProject(workspace)}>
                            <div className="flex items-center space-x-4">
                              <div className="flex-shrink-0">
                                <div className="w-12 h-12 bg-gradient-to-br from-[#0070f3] to-[#7c3aed] rounded-lg flex items-center justify-center">
                                  <span className="text-white font-bold text-lg">
                                    {workspace.projectName?.charAt(0) || 'P'}
                                  </span>
                                </div>
                              </div>
                              <div className="flex-1">
                                <div className="flex items-center space-x-2 mb-1">
                                  <h4 className="text-lg font-semibold text-white">
                                    {workspace.projectName || 'Untitled Project'}
                                  </h4>
                                  {student?.studentName && (
                                    <span className="text-[#0070f3] text-sm">by {student.studentName}</span>
                                  )}
                                </div>
                                <p className="text-[#a3a3a3] text-sm mb-2">
                                  {workspace.description}
                                </p>
                                <div className="flex items-center space-x-4 text-xs text-[#737373]">
                                  <span>Last updated: {formatDate(workspace.lastModified)}</span>
                                  <span>{workspace.versions.length} versions</span>
                                  <span>{workspace.pivots.length} pivots</span>
                                  <span className="capitalize">{student?.currentStage || 'idea'} stage</span>
                                </div>
                              </div>
                            </div>
                          </Card>
                        </motion.div>
                      );
                    })}
                </motion.div>
              )}

              {viewMode === 'canvas' && (
                <motion.div
                  key="canvas"
                  initial={{ opacity: 0, x: 20 }}
                  animate={{ opacity: 1, x: 0 }}
                  exit={{ opacity: 0, x: -20 }}
                  transition={{ duration: 0.3 }}
                  className="grid grid-cols-1 lg:grid-cols-2 gap-6"
                >
                  {studentWorkspaces.map((workspace) => {
                    const student = students.find(s => s.projectCode === workspace.code);
                    return (
                      <motion.div
                        key={workspace.code}
                        whileHover={{ scale: 1.02 }}
                        className="project-card"
                      >
                        <Card className="p-6 bg-[#111111] border-[#262626] cursor-pointer hover:border-[#404040] transition-all duration-300"
                              onClick={() => setSelectedProject(workspace)}>
                          <div className="mb-4">
                            <h4 className="text-lg font-semibold text-white mb-1">
                              {workspace.projectName || 'Untitled Project'}
                            </h4>
                            {student?.studentName && (
                              <p className="text-[#0070f3] text-sm">by {student.studentName}</p>
                            )}
                          </div>
                          
                          <div className="space-y-3">
                            <div>
                              <div className="text-xs text-[#737373] mb-1">Value Proposition</div>
                              <div className="text-sm text-[#a3a3a3] line-clamp-2">
                                {workspace.bmcData.valuePropositions || 'Not defined yet'}
                              </div>
                            </div>
                            <div>
                              <div className="text-xs text-[#737373] mb-1">Customer Segments</div>
                              <div className="text-sm text-[#a3a3a3] line-clamp-2">
                                {workspace.bmcData.customerSegments || 'Not defined yet'}
                              </div>
                            </div>
                            <div>
                              <div className="text-xs text-[#737373] mb-1">Revenue Streams</div>
                              <div className="text-sm text-[#a3a3a3] line-clamp-2">
                                {workspace.bmcData.revenueStreams || 'Not defined yet'}
                              </div>
                            </div>
                          </div>
                        </Card>
                      </motion.div>
                    );
                  })}
                </motion.div>
              )}
            </AnimatePresence>
          </motion.div>
        )}

        {/* Insights Tab */}
        {activeTab === 'insights' && analytics && (
          <motion.div 
            className="space-y-6"
            initial={{ opacity: 0, y: 20 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.6 }}
          >
            <div className="flex justify-between items-center">
              <h3 className="text-xl font-semibold text-white">Class Insights</h3>
              <div className="flex items-center space-x-2 text-[#a3a3a3]">
                <div className="w-2 h-2 bg-[#00d924] rounded-full animate-pulse"></div>
                <span className="text-sm">Real-time analytics</span>
              </div>
            </div>

            {/* Key Metrics Grid */}
            <div className="grid grid-cols-1 md:grid-cols-4 gap-6">
              <motion.div whileHover={{ scale: 1.05 }} transition={{ type: "spring", stiffness: 300 }}>
                <Card className="p-6 bg-gradient-to-br from-[#0070f3] to-[#0061d5] border-[#0070f3]">
                  <div className="text-2xl font-bold text-white">{analytics.totalStudents}</div>
                  <div className="text-sm text-blue-100">Active Students</div>
                  <div className="text-xs text-blue-200 mt-1">{analytics.activeStudents} active this week</div>
                </Card>
              </motion.div>
              
              <motion.div whileHover={{ scale: 1.05 }} transition={{ type: "spring", stiffness: 300 }}>
                <Card className="p-6 bg-gradient-to-br from-[#00d924] to-[#00c21a] border-[#00d924]">
                  <div className="text-2xl font-bold text-black">{analytics.totalProjects}</div>
                  <div className="text-sm text-green-800">Projects Building</div>
                  <div className="text-xs text-green-700 mt-1">{analytics.activeProjects} actively developing</div>
                </Card>
              </motion.div>
              
              <motion.div whileHover={{ scale: 1.05 }} transition={{ type: "spring", stiffness: 300 }}>
                <Card className="p-6 bg-gradient-to-br from-[#ff6b35] to-[#e55a2b] border-[#ff6b35]">
                  <div className="text-2xl font-bold text-white">{Math.round(analytics.averagePivots * 10) / 10}</div>
                  <div className="text-sm text-orange-100">Avg. Pivots</div>
                  <div className="text-xs text-orange-200 mt-1">Learning iterations</div>
                </Card>
              </motion.div>
              
              <motion.div whileHover={{ scale: 1.05 }} transition={{ type: "spring", stiffness: 300 }}>
                <Card className="p-6 bg-gradient-to-br from-[#7c3aed] to-[#6b21a8] border-[#7c3aed]">
                  <div className="text-2xl font-bold text-white">{Math.round(analytics.engagementScore)}%</div>
                  <div className="text-sm text-purple-100">Engagement</div>
                  <div className="text-xs text-purple-200 mt-1">Weekly activity rate</div>
                </Card>
              </motion.div>
            </div>

            <div className="grid gap-6">
              {studentWorkspaces.map((workspace) => {
                const student = students.find(s => s.projectCode === workspace.code);
                return (
                  <Card key={workspace.code} className="p-6 bg-[#111111] border-[#262626]">
                    <div className="flex justify-between items-start mb-4">
                      <div>
                        <h4 className="text-lg font-semibold text-white">{workspace.projectName || 'Untitled Project'}</h4>
                        <p className="text-[#a3a3a3] font-mono text-sm">{workspace.code}</p>
                        {student?.studentName && (
                          <p className="text-[#0070f3] text-sm font-medium">Student: {student.studentName}</p>
                        )}
                        {workspace.description && (
                          <p className="text-[#a3a3a3] mt-2">{workspace.description}</p>
                        )}
                      </div>
                      <div className="text-right">
                        {student && (
                          <span className={`inline-block px-2 py-1 rounded-full text-xs font-medium ${getStatusColor(student.lastActive)}`}>
                            {getStatusText(student.lastActive)}
                          </span>
                        )}
                      </div>
                    </div>

                    <div className="grid grid-cols-2 md:grid-cols-4 gap-4 text-sm">
                      <div>
                        <div className="text-[#a3a3a3]">Created</div>
                        <div className="font-medium text-white">{formatDate(workspace.createdAt)}</div>
                      </div>
                      <div>
                        <div className="text-[#a3a3a3]">Last Modified</div>
                        <div className="font-medium text-white">{formatDate(workspace.lastModified)}</div>
                      </div>
                      <div>
                        <div className="text-[#a3a3a3]">Versions</div>
                        <div className="font-medium text-white">{workspace.versions.length}</div>
                      </div>
                      <div>
                        <div className="text-[#a3a3a3]">Pivots</div>
                        <div className="font-medium text-white">{workspace.pivots.length}</div>
                      </div>
                    </div>

                    {workspace.pivots.length > 0 && (
                      <div className="mt-4 pt-4 border-t border-[#262626]">
                        <div className="text-sm text-[#a3a3a3] mb-2">Recent Pivots:</div>
                        <div className="space-y-1">
                          {workspace.pivots.slice(-2).map((pivot) => (
                            <div key={pivot.id} className="text-sm text-[#a3a3a3]">
                              <span className={`inline-block w-2 h-2 rounded-full mr-2 ${
                                pivot.magnitude === 'major' ? 'bg-[#ee0a24]' :
                                pivot.magnitude === 'minor' ? 'bg-[#f5a623]' : 'bg-[#737373]'
                              }`}></span>
                              {formatDate(pivot.date)} - {pivot.magnitude} pivot ({pivot.fields.join(', ')})
                            </div>
                          ))}
                        </div>
                      </div>
                    )}
                  </Card>
                );
              })}

              {studentWorkspaces.length === 0 && (
                <Card className="p-8 text-center bg-[#111111] border-[#262626]">
                  <div className="text-[#737373] text-4xl mb-4">📝</div>
                  <h3 className="text-lg font-semibold text-white mb-2">No Student Projects Yet</h3>
                  <p className="text-[#a3a3a3]">
                    Students can join your class using the class code: 
                    <span className="font-mono font-semibold ml-1 text-[#0070f3]">{classWorkspace.classCode}</span>
                  </p>
                </Card>
              )}
            </div>
          </motion.div>
        )}

        {/* Live Feed Tab */}
        {activeTab === 'live' && (
          <motion.div 
            className="space-y-6"
            initial={{ opacity: 0, y: 20 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.6 }}
          >
            <div className="flex justify-between items-center">
              <h3 className="text-xl font-semibold text-white">Live Project Activity</h3>
              <div className="flex items-center space-x-3">
                <div className="flex items-center space-x-2">
                  <div className="w-3 h-3 bg-[#00d924] rounded-full animate-pulse"></div>
                  <span className="text-sm text-[#a3a3a3]">Live updates</span>
                </div>
                <Button onClick={loadClassData} variant="outline" className="text-xs">
                  Refresh
                </Button>
              </div>
            </div>

            {/* Real-time Activity Feed */}
            <Card className="p-6 bg-[#111111] border-[#262626]">
              <h4 className="text-lg font-semibold text-white mb-4">Recent Project Updates</h4>
              <div className="space-y-4">
                {studentWorkspaces
                  .sort((a, b) => new Date(b.lastModified).getTime() - new Date(a.lastModified).getTime())
                  .slice(0, 8)
                  .map((workspace, index) => {
                    const student = students.find(s => s.projectCode === workspace.code);
                    const timeSince = Math.floor((Date.now() - new Date(workspace.lastModified).getTime()) / (1000 * 60 * 60));
                    
                    return (
                      <motion.div
                        key={workspace.code}
                        initial={{ opacity: 0, x: -20 }}
                        animate={{ opacity: 1, x: 0 }}
                        transition={{ duration: 0.4, delay: index * 0.1 }}
                        className="flex items-center space-x-4 p-3 bg-[#1a1a1a] rounded-lg border border-[#262626] hover:border-[#404040] transition-all cursor-pointer"
                        onClick={() => setSelectedProject(workspace)}
                        whileHover={{ scale: 1.01 }}
                      >
                        <div className="flex-shrink-0">
                          <div className="w-10 h-10 bg-gradient-to-br from-[#0070f3] to-[#7c3aed] rounded-lg flex items-center justify-center">
                            <span className="text-white font-semibold text-sm">
                              {workspace.projectName?.charAt(0) || 'P'}
                            </span>
                          </div>
                        </div>
                        <div className="flex-1">
                          <div className="flex items-center space-x-2">
                            <span className="font-medium text-white text-sm">
                              {workspace.projectName || 'Untitled Project'}
                            </span>
                            {student?.studentName && (
                              <span className="text-[#0070f3] text-xs">by {student.studentName}</span>
                            )}
                          </div>
                          <div className="flex items-center space-x-3 text-xs text-[#737373] mt-1">
                            <span>{timeSince}h ago</span>
                            <span>{workspace.versions.length} versions</span>
                            {workspace.pivots.length > 0 && (
                              <span className="flex items-center space-x-1">
                                <div className="w-1.5 h-1.5 bg-[#ff6b35] rounded-full"></div>
                                <span>{workspace.pivots.length} pivots</span>
                              </span>
                            )}
                          </div>
                        </div>
                        <div className="flex-shrink-0">
                          <div className={`px-2 py-1 rounded-full text-xs font-medium ${
                            student?.currentStage === 'launching' ? 'bg-[#00d924] text-black' :
                            student?.currentStage === 'building' ? 'bg-[#ff6b35] text-white' :
                            student?.currentStage === 'testing' ? 'bg-[#7c3aed] text-white' :
                            'bg-[#404040] text-[#a3a3a3]'
                          }`}>
                            {student?.currentStage || 'idea'}
                          </div>
                        </div>
                      </motion.div>
                    );
                  })
                }
              </div>
            </Card>

            {/* Project Stage Overview */}
            <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
              <Card className="p-6 bg-[#111111] border-[#262626]">
                <h4 className="text-lg font-semibold text-white mb-4">Project Stages</h4>
                <div className="space-y-3">
                  {analytics && Object.entries(analytics.stageDistribution).map(([stage, count]) => {
                    const stageColors: Record<string, string> = {
                      idea: '#737373',
                      research: '#f5a623',
                      planning: '#0070f3', 
                      building: '#ff6b35',
                      testing: '#7c3aed',
                      launching: '#00d924',
                      scaling: '#ee0a24'
                    };
                    const percentage = (analytics?.totalStudents || 0) > 0 ? (Number(count) / (analytics?.totalStudents || 1)) * 100 : 0;
                    
                    return (
                      <div key={stage} className="flex items-center justify-between">
                        <div className="flex items-center space-x-3">
                          <div 
                            className="w-3 h-3 rounded-full" 
                            style={{ backgroundColor: stageColors[stage] }}
                          ></div>
                          <span className="capitalize text-[#a3a3a3] text-sm">{stage}</span>
                        </div>
                        <div className="flex items-center space-x-2">
                          <div className="w-16 bg-[#262626] rounded-full h-2">
                            <div 
                              className="h-2 rounded-full transition-all duration-500" 
                              style={{ 
                                width: `${percentage}%`,
                                backgroundColor: stageColors[stage]
                              }}
                            ></div>
                          </div>
                          <span className="text-white text-sm font-medium w-6">{count}</span>
                        </div>
                      </div>
                    );
                  })}
                </div>
              </Card>

              <Card className="p-6 bg-[#111111] border-[#262626]">
                <h4 className="text-lg font-semibold text-white mb-4">Pivot Analysis</h4>
                <div className="space-y-4">
                  <div className="flex justify-between items-center">
                    <span className="text-[#a3a3a3]">Total Pivots</span>
                    <span className="text-white font-semibold">
                      {studentWorkspaces.reduce((sum, w) => sum + w.pivots.length, 0)}
                    </span>
                  </div>
                  <div className="flex justify-between items-center">
                    <span className="text-[#a3a3a3]">Major Pivots</span>
                    <span className="text-[#ee0a24] font-semibold">
                      {studentWorkspaces.reduce((sum, w) => sum + w.pivots.filter(p => p.magnitude === 'major').length, 0)}
                    </span>
                  </div>
                  <div className="flex justify-between items-center">
                    <span className="text-[#a3a3a3]">Minor Pivots</span>
                    <span className="text-[#f5a623] font-semibold">
                      {studentWorkspaces.reduce((sum, w) => sum + w.pivots.filter(p => p.magnitude === 'minor').length, 0)}
                    </span>
                  </div>
                  <div className="mt-4 pt-4 border-t border-[#262626]">
                    <div className="text-xs text-[#737373] mb-2">Most Recent Pivots:</div>
                    {studentWorkspaces
                      .filter(w => w.pivots.length > 0)
                      .sort((a, b) => new Date(b.pivots[b.pivots.length - 1].date).getTime() - new Date(a.pivots[a.pivots.length - 1].date).getTime())
                      .slice(0, 3)
                      .map(workspace => {
                        const latestPivot = workspace.pivots[workspace.pivots.length - 1];
                        return (
                          <div key={workspace.code} className="flex items-center justify-between text-xs mb-2">
                            <span className="text-[#a3a3a3]">{workspace.projectName}</span>
                            <div className="flex items-center space-x-2">
                              <div className={`w-2 h-2 rounded-full ${
                                latestPivot.magnitude === 'major' ? 'bg-[#ee0a24]' :
                                latestPivot.magnitude === 'minor' ? 'bg-[#f5a623]' : 'bg-[#737373]'
                              }`}></div>
                              <span className="text-[#737373]">{formatDate(latestPivot.date)}</span>
                            </div>
                          </div>
                        );
                      })
                    }
                  </div>
                </div>
              </Card>
            </div>
            {/* Engagement Analytics */}
            <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
              <Card className="p-6 bg-[#111111] border-[#262626]">
                <h3 className="text-lg font-semibold mb-4 text-white">Engagement Metrics</h3>
                <div className="space-y-4">
                  <div className="flex justify-between">
                    <span className="text-[#a3a3a3]">Engagement Score</span>
                    <span className="font-semibold text-white">{Math.round(analytics?.engagementScore || 0)}%</span>
                  </div>
                  <div className="w-full bg-[#262626] rounded-full h-2">
                    <div 
                      className="bg-[#0070f3] h-2 rounded-full" 
                      style={{ width: `${analytics?.engagementScore || 0}%` }}
                    ></div>
                  </div>
                  <div className="text-sm text-[#a3a3a3]">
                    Based on student activity in the last 7 days
                  </div>
                </div>
              </Card>

              {/* Project Stages */}
              <Card className="p-6 bg-[#111111] border-[#262626]">
                <h3 className="text-lg font-semibold mb-4 text-white">Project Stages</h3>
                <div className="space-y-3">
                  {analytics && Object.entries(analytics.stageDistribution).map(([stage, count]) => (
                    <div key={stage} className="flex justify-between items-center">
                      <span className="capitalize text-[#a3a3a3]">{stage}</span>
                      <span className="bg-[#262626] px-2 py-1 rounded text-sm font-medium text-white">{count}</span>
                    </div>
                  ))}
                </div>
              </Card>
            </div>

            {/* Additional Analytics */}
            <Card className="p-6 bg-[#111111] border-[#262626]">
              <h3 className="text-lg font-semibold mb-4 text-white">Project Insights</h3>
              <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
                <div className="text-center">
                  <div className="text-2xl font-bold text-[#0070f3]">{Math.round((analytics?.averageVersions || 0) * 10) / 10}</div>
                  <div className="text-sm text-[#a3a3a3]">Average Versions per Project</div>
                </div>
                <div className="text-center">
                  <div className="text-2xl font-bold text-[#00d924]">{analytics?.lastWeekActivity || 0}</div>
                  <div className="text-sm text-[#a3a3a3]">Projects Active This Week</div>
                </div>
                <div className="text-center">
                  <div className="text-2xl font-bold text-[#7c3aed]">{analytics?.activeProjects || 0}</div>
                  <div className="text-sm text-[#a3a3a3]">Currently Active Projects</div>
                </div>
              </div>
            </Card>
          </motion.div>
        )}
      </div>
    </div>
  );
};

export default TeacherDashboard;