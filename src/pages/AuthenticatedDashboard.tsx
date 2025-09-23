import { useEffect, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { motion } from 'framer-motion';
import { useAuthStore } from '../stores/authStore';
import { useWorkspaceStore } from '../stores/workspaceStore';
// import { ProjectService } from '../services/projectService';
import { ClassService } from '../services/classService';
import { Workspace } from '../types';
import { formatRelativeTime } from '../lib/utils';
import { Button } from '../components/ui/Button';
import { Card } from '../components/ui/Card';

const AuthenticatedDashboard = () => {
  const navigate = useNavigate();
  const { user, isAuthenticated, signOut } = useAuthStore();
  const { recentWorkspaces } = useWorkspaceStore();
  const [userProjects, setUserProjects] = useState<Workspace[]>([]);
  const [classProjects, setClassProjects] = useState<any[]>([]);

  // Derive user role from user data
  const userRole = user?.entrepreneurshipExperience === 'educator' ? 'teacher' :
                   user?.entrepreneurshipExperience === 'student' ? 'student' :
                   user?.entrepreneurshipExperience === 'serial' ? 'mentor' : 'user';
  const managedClasses: string[] = [];
  const [stats, setStats] = useState({
    totalProjects: 0,
    activeProjects: 0,
    completedMilestones: 0,
    totalPivots: 0
  });

  useEffect(() => {
    if (!isAuthenticated) {
      navigate('/');
      return;
    }
    loadDashboardData();
  }, [isAuthenticated, user]);

  const loadDashboardData = () => {
    if (!user) {return;}

    // Load user's projects
    // TODO: Implement user project codes tracking
    const projectCodes: string[] = []; // user.projectCodes || [];
    const projects = projectCodes
      .map(() => null) // .map(code => ProjectService.getWorkspace(code))
      .filter(ws => ws !== null) as Workspace[];

    setUserProjects(projects);

    // Calculate stats
    const activeCount = projects.filter(p => {
      if (!p.lastModified) {return false;}
      const daysSinceUpdate = (Date.now() - new Date(p.lastModified).getTime()) / (1000 * 60 * 60 * 24);
      return daysSinceUpdate < 7;
    }).length;

    const totalPivots = projects.reduce((sum, p) => sum + (p.pivots?.length || 0), 0);
    const completedMilestones = projects.filter(p =>
      p.bmcData && Object.values(p.bmcData).filter(v => v && typeof v === 'string' && v.trim()).length >= 6
    ).length;

    setStats({
      totalProjects: projects.length,
      activeProjects: activeCount,
      completedMilestones,
      totalPivots
    });

    // Load class projects for teachers
    if (userRole === 'teacher' && managedClasses.length > 0) {
      const allClassProjects = managedClasses.map(classCode => ({
        classCode,
        projects: ClassService.getClassProjects(classCode)
      }));
      setClassProjects(allClassProjects);
    }
  };

  const createNewProject = () => {
    navigate('/workspace/new');
  };

  const openProject = (code: string) => {
    navigate(`/workspace/${code}`);
  };

  if (!isAuthenticated) {
    return (
      <div className="min-h-screen bg-black text-white flex items-center justify-center">
        <Card className="p-8">
          <h2 className="text-2xl font-bold mb-4">Not Authenticated</h2>
          <p className="text-gray-400 mb-4">Please sign in to access your dashboard.</p>
          <Button onClick={() => navigate('/')} variant="primary">
            Go to Home
          </Button>
        </Card>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-black text-white">
      {/* Header */}
      <header className="fixed top-0 w-full z-50 bg-black/80 backdrop-blur-md border-b border-zinc-800">
        <div className="max-w-7xl mx-auto px-6 h-16 flex items-center justify-between">
          <div className="flex items-center gap-4">
            <h1 className="text-xl font-semibold">Dashboard</h1>
            <span className="text-sm text-gray-500">
              {userRole === 'teacher' ? 'Professor' : userRole.charAt(0).toUpperCase() + userRole.slice(1)} Mode
            </span>
          </div>
          <div className="flex items-center gap-4">
            <span className="text-sm text-gray-400">
              Welcome, {user?.displayName || user?.firstName || 'User'}
            </span>
            <Button onClick={signOut} variant="secondary" size="sm">
              Sign Out
            </Button>
          </div>
        </div>
      </header>

      <div className="pt-24 px-6 max-w-7xl mx-auto">
        {/* Stats Overview */}
        <div className="grid grid-cols-1 md:grid-cols-4 gap-4 mb-8">
          <motion.div
            initial={{ opacity: 0, y: 20 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ delay: 0 }}
          >
            <Card className="p-6">
              <div className="text-3xl font-bold text-blue-500">{stats.totalProjects}</div>
              <div className="text-sm text-gray-400 mt-1">Total Projects</div>
            </Card>
          </motion.div>
          
          <motion.div
            initial={{ opacity: 0, y: 20 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ delay: 0.1 }}
          >
            <Card className="p-6">
              <div className="text-3xl font-bold text-green-500">{stats.activeProjects}</div>
              <div className="text-sm text-gray-400 mt-1">Active This Week</div>
            </Card>
          </motion.div>
          
          <motion.div
            initial={{ opacity: 0, y: 20 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ delay: 0.2 }}
          >
            <Card className="p-6">
              <div className="text-3xl font-bold text-purple-500">{stats.completedMilestones}</div>
              <div className="text-sm text-gray-400 mt-1">Milestones Reached</div>
            </Card>
          </motion.div>
          
          <motion.div
            initial={{ opacity: 0, y: 20 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ delay: 0.3 }}
          >
            <Card className="p-6">
              <div className="text-3xl font-bold text-orange-500">{stats.totalPivots}</div>
              <div className="text-sm text-gray-400 mt-1">Total Pivots</div>
            </Card>
          </motion.div>
        </div>

        {/* Quick Actions */}
        <div className="mb-8">
          <h2 className="text-xl font-semibold mb-4">Quick Actions</h2>
          <div className="flex gap-4 flex-wrap">
            <Button onClick={createNewProject} variant="primary">
              ✨ Start New Project
            </Button>
            <Button onClick={() => navigate('/import')} variant="secondary">
              📥 Import Project
            </Button>
            <Button onClick={() => navigate('/resources')} variant="secondary">
              📚 Browse Resources
            </Button>
            {userRole === 'teacher' && (
              <Button onClick={() => navigate('/teacher')} variant="secondary">
                👥 Manage Classes
              </Button>
            )}
            <Button onClick={() => navigate('/mentor')} variant="secondary">
              🎯 Get Mentorship
            </Button>
          </div>
        </div>

        {/* Your Projects */}
        <div className="mb-8">
          <h2 className="text-xl font-semibold mb-4">Your Projects</h2>
          {userProjects.length > 0 ? (
            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
              {userProjects.map((project, index) => (
                <motion.div
                  key={project.code}
                  initial={{ opacity: 0, y: 20 }}
                  animate={{ opacity: 1, y: 0 }}
                  transition={{ delay: index * 0.1 }}
                >
                  <Card 
                    className="p-6 hover:border-blue-500 transition-colors cursor-pointer"
                    onClick={() => openProject(project.code)}
                  >
                    <div className="flex justify-between items-start mb-4">
                      <h3 className="text-lg font-semibold">{project.projectName}</h3>
                      <span className="text-xs text-gray-500 font-mono bg-zinc-800 px-2 py-1 rounded">
                        {project.code}
                      </span>
                    </div>
                    
                    <p className="text-sm text-gray-400 mb-4 line-clamp-2">
                      {project.description || 'No description provided'}
                    </p>
                    
                    <div className="flex justify-between items-center text-xs text-gray-500">
                      <span>Updated {project.lastModified ? formatRelativeTime(project.lastModified) : 'recently'}</span>
                      {project.isPublic && (
                        <span className="text-green-500">Public</span>
                      )}
                    </div>
                    
                    {/* Progress indicator */}
                    <div className="mt-4 h-2 bg-zinc-800 rounded-full overflow-hidden">
                      <div 
                        className="h-full bg-gradient-to-r from-blue-500 to-purple-500 transition-all"
                        style={{
                          width: `${(Object.values(project.bmcData).filter(v => (v as string).trim()).length / 9) * 100}%` 
                        }}
                      />
                    </div>
                  </Card>
                </motion.div>
              ))}
            </div>
          ) : (
            <Card className="p-8 text-center">
              <div className="text-6xl mb-4">🚀</div>
              <h3 className="text-lg font-semibold mb-2">No Projects Yet</h3>
              <p className="text-gray-400 mb-4">
                Start your entrepreneurial journey by creating your first project!
              </p>
              <Button onClick={createNewProject} variant="primary">
                Create Your First Project
              </Button>
            </Card>
          )}
        </div>

        {/* Teacher Section - Class Projects */}
        {userRole === 'teacher' && classProjects.length > 0 && (
          <div className="mb-8">
            <h2 className="text-xl font-semibold mb-4">Your Classes</h2>
            {classProjects.map(({ classCode, projects }) => (
              <Card key={classCode} className="p-6 mb-4">
                <div className="flex justify-between items-center mb-4">
                  <h3 className="text-lg font-semibold">{classCode}</h3>
                  <span className="text-sm text-gray-400">
                    {projects.length} student projects
                  </span>
                </div>
                
                {projects.length > 0 ? (
                  <div className="grid grid-cols-1 md:grid-cols-3 gap-2">
                    {projects.slice(0, 3).map((project: any) => (
                      <div 
                        key={project.code}
                        className="p-3 bg-zinc-900 rounded-lg hover:bg-zinc-800 cursor-pointer"
                        onClick={() => openProject(project.code)}
                      >
                        <div className="text-sm font-medium truncate">
                          {project.studentName || 'Anonymous'}
                        </div>
                        <div className="text-xs text-gray-500">
                          {project.projectName}
                        </div>
                      </div>
                    ))}
                  </div>
                ) : (
                  <p className="text-sm text-gray-500">No student projects yet</p>
                )}
                
                {projects.length > 3 && (
                  <button 
                    className="mt-3 text-sm text-blue-500 hover:text-blue-400"
                    onClick={() => navigate('/teacher')}
                  >
                    View all {projects.length} projects →
                  </button>
                )}
              </Card>
            ))}
          </div>
        )}

        {/* Recent Activity */}
        {recentWorkspaces.length > 0 && (
          <div className="mb-8">
            <h2 className="text-xl font-semibold mb-4">Recent Activity</h2>
            <Card className="divide-y divide-zinc-800">
              {recentWorkspaces.slice(0, 5).map(code => {
                // TODO: Handle async getWorkspace properly
                // const ws = await ProjectService.getWorkspace(code);
                // For now, just show the code until async handling is implemented

                return (
                  <div
                    key={code}
                    className="p-4 hover:bg-zinc-900 cursor-pointer transition-colors"
                    onClick={() => openProject(code)}
                  >
                    <div className="flex justify-between items-center">
                      <div>
                        <div className="font-medium">{code}</div>
                        <div className="text-sm text-gray-500">
                          Recent project
                        </div>
                      </div>
                      <span className="text-xs font-mono text-gray-600">{code}</span>
                    </div>
                  </div>
                );
              })}
            </Card>
          </div>
        )}
      </div>
    </div>
  );
};

export default AuthenticatedDashboard;