import { useState, useEffect } from 'react';
import { useNavigate } from 'react-router-dom';
import { motion, AnimatePresence } from 'framer-motion';
import { ProjectService } from '../services/projectService';
import ProjectImportService from '../services/projectImportService';
import EnhancedImportService from '../services/enhancedImportService';
import { Workspace } from '../types';
import { Button } from '../components/ui/Button';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '../components/ui/Card';

const Dashboard = () => {
  const navigate = useNavigate();
  const [workspaces, setWorkspaces] = useState<Workspace[]>([]);
  const [profile, setProfile] = useState<{ name?: string; email?: string } | null>(null);
  const [showProfileSetup, setShowProfileSetup] = useState(false);
  const [importUrl, setImportUrl] = useState('');
  const [loading, setLoading] = useState(false);
  const [searchQuery, setSearchQuery] = useState('');

  useEffect(() => {
    // Load all user's workspaces
    const allWorkspaces = ProjectService.getAllWorkspaces();
    setWorkspaces(allWorkspaces);

    // Load user profile if exists
    const userProfile = ProjectService.getUserProfile();
    setProfile(userProfile);

    // Show profile setup if no profile exists and user has projects
    if (!userProfile && allWorkspaces.length > 0) {
      setShowProfileSetup(true);
    }
  }, []);

  const handleImportProject = async () => {
    if (!importUrl.trim()) return;

    setLoading(true);
    try {
      let importData;
      if (importUrl.includes('github.com')) {
        importData = await ProjectImportService.importFromGitHub(importUrl);
      } else {
        importData = await ProjectImportService.importFromUrl(importUrl);
      }

      if (importData) {
        const workspace = ProjectImportService.createWorkspaceFromImport(importData);
        navigate(`/workspace/${workspace.code}?mode=showcase`);
      }
    } catch (error) {
      console.error('Import failed:', error);
    } finally {
      setLoading(false);
      setImportUrl('');
    }
  };

  const handleSaveProfile = (name: string, email: string) => {
    const projectCodes = workspaces.map(ws => ws.code);
    ProjectService.saveUserProfile({ name, email, projects: projectCodes });
    setProfile({ name, email });
    setShowProfileSetup(false);
  };

  const filteredWorkspaces = workspaces.filter(ws => 
    ws.projectName.toLowerCase().includes(searchQuery.toLowerCase()) ||
    ws.code.toLowerCase().includes(searchQuery.toLowerCase())
  );

  const getProjectStatus = (workspace: Workspace) => {
    const hasCanvas = Object.values(workspace.bmcData || {}).some(v => v?.trim?.()?.length > 0);
    const hasInterviews = (workspace.interviews?.length || 0) > 0;
    const hasMVP = workspace.mvpPlan?.features?.length > 0;

    if (hasMVP) return { label: 'MVP', color: 'text-[#0070f3]', icon: '🚀' };
    if (hasInterviews) return { label: 'Researching', color: 'text-[#8b5cf6]', icon: '🔬' };
    if (hasCanvas) return { label: 'Planning', color: 'text-[#f59e0b]', icon: '📋' };
    return { label: 'New', color: 'text-[#737373]', icon: '✨' };
  };

  return (
    <div className="min-h-screen bg-black">
      {/* Clean header */}
      <header className="border-b border-zinc-800">
        <div className="max-w-6xl mx-auto px-6 h-16 flex items-center justify-between">
          <div className="flex items-center gap-8">
            <a href="/" className="text-sm font-medium hover:text-zinc-400 transition-colors">
              Buffalo Projects
            </a>
            <span className="text-zinc-700">/</span>
            <span className="text-sm text-zinc-400">Dashboard</span>
          </div>
          <div className="flex gap-2">
            <button
              onClick={() => navigate('/import')}
              className="px-4 py-2 text-sm border border-zinc-700 hover:border-zinc-500 rounded-lg transition-colors"
            >
              Import
            </button>
            <button
              onClick={() => navigate('/workspace/new')}
              className="px-4 py-2 text-sm bg-white text-black font-medium rounded-lg hover:bg-zinc-200 transition-colors"
            >
              New Project
            </button>
          </div>
        </div>
      </header>

      <div className="max-w-6xl mx-auto px-6 py-12">
        {/* Simple title */}
        <div className="mb-12">
          <h1 className="text-2xl font-semibold text-white mb-2">
            {profile?.name ? `${profile.name}'s Projects` : 'Your Projects'}
          </h1>
          <p className="text-zinc-400">
            Manage all your workspaces in one place
          </p>
        </div>

        {/* Search and filters */}
        <div className="mb-8">
          <input
            type="text"
            placeholder="Search projects..."
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            className="w-full max-w-md px-4 py-2 bg-zinc-900 border border-zinc-800 text-white rounded-lg focus:border-zinc-600 focus:outline-none transition-colors"
          />
        </div>

        {/* Projects Grid */}
        {filteredWorkspaces.length > 0 ? (
          <div className="grid md:grid-cols-2 lg:grid-cols-3 gap-6">
            {filteredWorkspaces.map((workspace) => {
              const status = getProjectStatus(workspace);
              
              return (
                <motion.div
                  key={workspace.code}
                  initial={{ opacity: 0, y: 20 }}
                  animate={{ opacity: 1, y: 0 }}
                  transition={{ duration: 0.2 }}
                  className="group cursor-pointer p-6 rounded-lg border border-zinc-900 hover:border-zinc-700 transition-all"
                  onClick={() => navigate(`/workspace/${workspace.code}`)}
                >
                  <div className="flex items-start justify-between mb-3">
                    <div>
                      <h3 className="font-medium text-white group-hover:text-blue-400 transition-colors">
                        {workspace.projectName}
                      </h3>
                      <p className="text-xs font-mono text-zinc-500 mt-1">
                        {workspace.code}
                      </p>
                    </div>
                    <span className="text-xl opacity-50">{status.icon}</span>
                  </div>
                  
                  {workspace.description && (
                    <p className="text-sm text-zinc-400 mb-3 line-clamp-2">
                      {workspace.description}
                    </p>
                  )}
                  
                  <div className="flex items-center justify-between text-xs">
                    <span className="text-zinc-500">
                      {status.label}
                    </span>
                    <span className="text-zinc-600">
                      {new Date(workspace.lastModified).toLocaleDateString()}
                    </span>
                  </div>

                  {workspace.isPublic && (
                    <div className="mt-3 pt-3 border-t border-zinc-900">
                      <span className="text-xs text-green-400">
                        Public
                      </span>
                    </div>
                  )}
                </motion.div>
              );
            })}
          </div>
        ) : (
          <div className="text-center py-24">
            <h3 className="text-lg text-white mb-2">
              {searchQuery ? 'No projects found' : 'No projects yet'}
            </h3>
            <p className="text-zinc-400 mb-6">
              {searchQuery 
                ? 'Try a different search term' 
                : 'Create your first project to get started'}
            </p>
            <button
              onClick={() => navigate('/workspace/new')}
              className="px-6 py-2 bg-white text-black font-medium rounded-lg hover:bg-zinc-200 transition-colors"
            >
              Create Project
            </button>
          </div>
        )}

        {/* Simple stats */}
        {workspaces.length > 0 && (
          <div className="mt-16 pt-8 border-t border-zinc-900">
            <div className="flex gap-8 text-sm">
              <div>
                <span className="text-zinc-500">Total: </span>
                <span className="text-white font-medium">{workspaces.length} projects</span>
              </div>
              <div>
                <span className="text-zinc-500">Public: </span>
                <span className="text-white font-medium">{workspaces.filter(ws => ws.isPublic).length}</span>
              </div>
              <div>
                <span className="text-zinc-500">Entries: </span>
                <span className="text-white font-medium">
                  {workspaces.reduce((acc, ws) => acc + (ws.journal?.length || 0), 0)}
                </span>
              </div>
            </div>
          </div>
        )}
      </div>

      {/* Profile Setup Modal */}
      <AnimatePresence>
        {showProfileSetup && (
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            className="fixed inset-0 bg-black/80 z-50 flex items-center justify-center p-4"
            onClick={() => setShowProfileSetup(false)}
          >
            <motion.div
              initial={{ scale: 0.9 }}
              animate={{ scale: 1 }}
              exit={{ scale: 0.9 }}
              className="bg-[#111111] border border-[#262626] rounded-lg max-w-md w-full p-6"
              onClick={(e) => e.stopPropagation()}
            >
              <h2 className="text-xl font-semibold text-white mb-4">
                {profile ? 'Edit Profile' : 'Setup Your Profile'}
              </h2>
              <p className="text-sm text-[#737373] mb-6">
                Optional: Add your details to personalize your dashboard
              </p>
              
              <form
                onSubmit={(e) => {
                  e.preventDefault();
                  const formData = new FormData(e.currentTarget);
                  handleSaveProfile(
                    formData.get('name') as string,
                    formData.get('email') as string
                  );
                }}
                className="space-y-4"
              >
                <div>
                  <label className="block text-sm font-medium text-white mb-2">
                    Name
                  </label>
                  <input
                    type="text"
                    name="name"
                    defaultValue={profile?.name}
                    className="w-full px-3 py-2 bg-[#000000] border border-[#262626] text-white rounded-lg focus:border-[#0070f3] focus:outline-none transition-colors"
                    placeholder="Your name"
                  />
                </div>
                
                <div>
                  <label className="block text-sm font-medium text-white mb-2">
                    Email
                  </label>
                  <input
                    type="email"
                    name="email"
                    defaultValue={profile?.email}
                    className="w-full px-3 py-2 bg-[#000000] border border-[#262626] text-white rounded-lg focus:border-[#0070f3] focus:outline-none transition-colors"
                    placeholder="your@email.com"
                  />
                </div>
                
                <div className="flex gap-3 pt-4">
                  <Button type="submit" variant="primary" className="flex-1">
                    Save Profile
                  </Button>
                  <Button
                    type="button"
                    variant="outline"
                    onClick={() => setShowProfileSetup(false)}
                    className="flex-1"
                  >
                    Skip
                  </Button>
                </div>
              </form>
            </motion.div>
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
};

export default Dashboard;