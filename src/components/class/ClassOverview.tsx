import { useState, useEffect } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import ClassProgressIndicator from './ClassProgressIndicator';
import { ClassService } from '../../services/classService';
import type { Workspace, ClassInfo } from '../../types';
import { logger } from '../../utils/logger';

interface ClassOverviewProps {
  classCode: string;
  isTeacher?: boolean;
}

const ClassOverview = ({ classCode, isTeacher = false }: ClassOverviewProps) => {
  const [classInfo, setClassInfo] = useState<ClassInfo | null>(null);
  const [studentProjects, setStudentProjects] = useState<Workspace[]>([]);
  const [filterStage, setFilterStage] = useState<string>('all');
  const [sortBy, setSortBy] = useState<'activity' | 'progress' | 'name'>('activity');

  useEffect(() => {
    let isMounted = true;

    const loadClassData = () => {
      try {
        // Load class information
        const info = ClassService.getClassByCode(classCode);
        if (isMounted && info !== null && info !== undefined) {
          setClassInfo(info);
        }

        // Load student projects
        try {
          let projects: Workspace[] = [];

          if (isTeacher) {
            projects = ClassService.getStudentWorkspacesForTeacher(classCode);
          } else {
            projects = ClassService.getClassProjects(classCode);
          }

          // Only update state if component is still mounted and projects is valid
          if (isMounted && projects !== null && projects !== undefined && Array.isArray(projects)) {
            setStudentProjects(projects);
          } else if (isMounted && !Array.isArray(projects)) {
            // Set empty array if projects is not an array
            setStudentProjects([]);
          }
        } catch (projectError) {
          logger.error('Error loading student projects:', projectError);
          if (isMounted) {
            setStudentProjects([]);
          }
        }
      } catch (error) {
        logger.error('Error loading class information:', error);
        if (isMounted) {
          setClassInfo(null);
          setStudentProjects([]);
        }
      }
    };

    loadClassData();

    // Cleanup function to prevent state updates after unmount
    return () => {
      isMounted = false;
    };
  }, [classCode, isTeacher]);

  const getStage = (workspace: Workspace): string => {
    const filledSections = Object.values(workspace.bmcData || {}).filter(v => v && v.trim()).length;
    if (filledSections <= 2) {return 'ideation';}
    if (filledSections <= 5) {return 'validation';}
    if (filledSections <= 7) {return 'development';}
    return 'launch';
  };

  const filteredProjects = studentProjects
    .filter(project => filterStage === 'all' || getStage(project) === filterStage)
    .sort((a, b) => {
      switch (sortBy) {
        case 'activity':
          return new Date(b.lastModified).getTime() - new Date(a.lastModified).getTime();
        case 'progress': {
          const aProgress = Object.values(a.bmcData || {}).filter(v => v && v.trim()).length;
          const bProgress = Object.values(b.bmcData || {}).filter(v => v && v.trim()).length;
          return bProgress - aProgress;
        }
        case 'name':
          return a.projectName.localeCompare(b.projectName);
        default:
          return 0;
      }
    });

  if (!classInfo) {
    return (
      <div className="text-center py-8">
        <p className="text-gray-400">Loading class information...</p>
      </div>
    );
  }

  return (
    <div className="space-y-6">
      {/* Class Header */}
      <div className="bg-gradient-to-r from-indigo-500/10 to-purple-500/10 border border-indigo-500/20 rounded-xl p-6">
        <div className="flex items-start justify-between">
          <div>
            <h2 className="text-2xl font-bold text-white mb-2">{classInfo.name}</h2>
            <div className="flex items-center gap-4 text-sm text-gray-400">
              <span>👨‍🏫 {classInfo.instructor}</span>
              <span>📚 {classInfo.semester}</span>
              <span>🏫 {classInfo.institution}</span>
            </div>
            {classInfo.currentAssignment && (
              <div className="mt-4 p-3 bg-indigo-950/50 rounded-lg">
                <p className="text-sm font-medium text-indigo-300 mb-1">
                  Current Assignment: {classInfo.currentAssignment.title}
                </p>
                <p className="text-xs text-indigo-200/60">
                  Due: {new Date(classInfo.currentAssignment.dueDate).toLocaleDateString()}
                </p>
              </div>
            )}
          </div>
          <div className="text-right">
            <div className="text-3xl font-bold text-indigo-300">{studentProjects.length}</div>
            <div className="text-sm text-gray-400">Active Projects</div>
          </div>
        </div>
      </div>

      {/* Filters and Controls */}
      <div className="flex items-center justify-between">
        <div className="flex items-center gap-2">
          <span className="text-sm text-gray-400">Filter by stage:</span>
          <div className="flex gap-1">
            {['all', 'ideation', 'validation', 'development', 'launch'].map(stage => (
              <button
                key={stage}
                onClick={() => setFilterStage(stage)}
                className={`px-3 py-1 text-xs rounded-lg transition-colors ${
                  filterStage === stage
                    ? 'bg-indigo-500/20 text-indigo-300 border border-indigo-500/30'
                    : 'text-gray-400 hover:bg-gray-800 hover:text-gray-300'
                }`}
              >
                {stage.charAt(0).toUpperCase() + stage.slice(1)}
              </button>
            ))}
          </div>
        </div>

        <div className="flex items-center gap-2">
          <span className="text-sm text-gray-400">Sort by:</span>
          <select
            value={sortBy}
            onChange={(e) => setSortBy(e.target.value as any)}
            className="px-3 py-1 text-xs bg-gray-900 border border-gray-700 rounded-lg text-gray-300 focus:border-indigo-500 focus:outline-none"
          >
            <option value="activity">Recent Activity</option>
            <option value="progress">Progress</option>
            <option value="name">Project Name</option>
          </select>
        </div>
      </div>

      {/* Progress Summary Stats */}
      {isTeacher && (
        <div className="grid grid-cols-4 gap-4">
          <div className="bg-gradient-to-br from-green-500/10 to-emerald-500/10 border border-green-500/20 rounded-lg p-4">
            <div className="text-2xl font-bold text-green-400">
              {filteredProjects.filter(p =>
                new Date(p.lastModified) > new Date(Date.now() - 24 * 60 * 60 * 1000)
              ).length}
            </div>
            <div className="text-xs text-gray-400 mt-1">Active Today</div>
          </div>
          <div className="bg-gradient-to-br from-purple-500/10 to-pink-500/10 border border-purple-500/20 rounded-lg p-4">
            <div className="text-2xl font-bold text-purple-400">
              {filteredProjects.reduce((sum, p) => sum + (p.pivots?.length || 0), 0)}
            </div>
            <div className="text-xs text-gray-400 mt-1">Total Pivots</div>
          </div>
          <div className="bg-gradient-to-br from-blue-500/10 to-cyan-500/10 border border-blue-500/20 rounded-lg p-4">
            <div className="text-2xl font-bold text-blue-400">
              {filteredProjects.filter(p => (p.journal?.length || 0) > 0).length}
            </div>
            <div className="text-xs text-gray-400 mt-1">With Journals</div>
          </div>
          <div className="bg-gradient-to-br from-orange-500/10 to-red-500/10 border border-orange-500/20 rounded-lg p-4">
            <div className="text-2xl font-bold text-orange-400">
              {Math.round(
                filteredProjects.reduce((sum, p) => {
                  const filled = Object.values(p.bmcData || {}).filter(v => v && v.trim()).length;
                  return sum + (filled / 9) * 100;
                }, 0) / Math.max(filteredProjects.length, 1)
              )}%
            </div>
            <div className="text-xs text-gray-400 mt-1">Avg Completion</div>
          </div>
        </div>
      )}

      {/* Student Project Grid */}
      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
        <AnimatePresence mode="popLayout">
          {filteredProjects.map((project) => {
            const filledSections = Object.values(project.bmcData || {}).filter(v => v && v.trim()).length;
            const stage = getStage(project);

            return (
              <ClassProgressIndicator
                key={project.code}
                studentCode={project.code}
                projectName={project.projectName}
                lastActive={project.lastModified}
                completedSections={filledSections}
                totalSections={9}
                stage={stage as any}
                hasJournalEntries={(project.journal?.length || 0) > 0}
                pivotCount={project.pivots?.length || 0}
              />
            );
          })}
        </AnimatePresence>
      </div>

      {filteredProjects.length === 0 && (
        <motion.div
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          className="text-center py-12"
        >
          <div className="text-6xl mb-4">📚</div>
          <p className="text-gray-400">No projects match your filters</p>
          <p className="text-sm text-gray-500 mt-2">Try adjusting your filter criteria</p>
        </motion.div>
      )}

      {/* Teacher Actions */}
      {isTeacher && (
        <div className="flex justify-center gap-4 pt-6">
          <button className="px-4 py-2 bg-indigo-500/20 text-indigo-300 border border-indigo-500/30 rounded-lg hover:bg-indigo-500/30 transition-colors">
            Export Class Data
          </button>
          <button className="px-4 py-2 bg-purple-500/20 text-purple-300 border border-purple-500/30 rounded-lg hover:bg-purple-500/30 transition-colors">
            Send Announcement
          </button>
          <button className="px-4 py-2 bg-green-500/20 text-green-300 border border-green-500/30 rounded-lg hover:bg-green-500/30 transition-colors">
            Create Assignment
          </button>
        </div>
      )}
    </div>
  );
};

export default ClassOverview;