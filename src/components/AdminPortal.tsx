import React, { useState, useEffect } from 'react';
import { useNavigate } from 'react-router-dom';
import { ProjectService } from '../services/projectService';
import { Button } from './ui/Button';
import { Card } from './ui/Card';
import type { Workspace } from '../types';

// Admin codes - in production, move to environment variables
const ADMIN_CODES = ['ADMIN-BUFFALO-2024', 'ADMIN-LANEY-MASTER'];

interface PlatformStats {
  totalProjects: number;
  activeProjects: number;
  publicProjects: number;
  totalPivots: number;
  totalUsers: number;
  weeklyGrowth: number;
  topCategories: { name: string; count: number }[];
  recentActivity: ActivityItem[];
}

interface ActivityItem {
  type: 'project_created' | 'project_published' | 'major_pivot' | 'class_created';
  timestamp: string;
  description: string;
  projectCode?: string;
}

const AdminPortal: React.FC = () => {
  const navigate = useNavigate();
  const [adminCode, setAdminCode] = useState<string>('');
  const [isAuthenticated, setIsAuthenticated] = useState(false);
  const [loading, setLoading] = useState(true);
  const [stats, setStats] = useState<PlatformStats | null>(null);
  const [selectedView, setSelectedView] = useState<'overview' | 'projects' | 'classes' | 'analytics'>('overview');
  const [allProjects, setAllProjects] = useState<Workspace[]>([]);
  const [searchQuery, setSearchQuery] = useState('');
  const [loginError, setLoginError] = useState<string>('');

  useEffect(() => {
    // Check for existing admin session
    const session = localStorage.getItem('buffalo-admin-session');
    if (session) {
      try {
        const { code, loginTime } = JSON.parse(session);
        const hoursSinceLogin = (Date.now() - new Date(loginTime).getTime()) / (1000 * 60 * 60);

        if (hoursSinceLogin < 24 && ADMIN_CODES.includes(code)) {
          setAdminCode(code);
          setIsAuthenticated(true);
          loadPlatformStats();
        } else {
          localStorage.removeItem('buffalo-admin-session');
        }
      } catch {
        localStorage.removeItem('buffalo-admin-session');
      }
    }
    setLoading(false);
  }, []);

  const handleLogin = (e: React.FormEvent) => {
    e.preventDefault();
    setLoginError(''); // Clear previous errors
    if (ADMIN_CODES.includes(adminCode)) {
      setIsAuthenticated(true);
      localStorage.setItem('buffalo-admin-session', JSON.stringify({
        code: adminCode,
        loginTime: new Date().toISOString()
      }));
      loadPlatformStats();
    } else {
      setLoginError('Invalid admin code. Please check your credentials.');
    }
  };

  const loadPlatformStats = () => {
    // Load all projects
    const projects = ProjectService.getAllWorkspaces();
    setAllProjects(projects);

    // Calculate stats
    const publicProjects = projects.filter(p => p.isPublic);
    const activeProjects = projects.filter(p => {
      const daysSinceModified = (Date.now() - new Date(p.lastModified).getTime()) / (1000 * 60 * 60 * 24);
      return daysSinceModified < 7;
    });

    // Count total pivots
    const totalPivots = projects.reduce((sum, p) => sum + (p.pivots?.length || 0), 0);

    // Get category distribution
    const categoryCount: Record<string, number> = {};
    projects.forEach(p => {
      const cat = p.category || 'uncategorized';
      categoryCount[cat] = (categoryCount[cat] || 0) + 1;
    });

    const topCategories = Object.entries(categoryCount)
      .map(([name, count]) => ({ name, count }))
      .sort((a, b) => b.count - a.count)
      .slice(0, 5);

    // Get recent activity
    const recentActivity: ActivityItem[] = [];

    // Add recent projects
    projects
      .sort((a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime())
      .slice(0, 5)
      .forEach(p => {
        recentActivity.push({
          type: 'project_created',
          timestamp: p.createdAt,
          description: `New project: ${p.projectName}`,
          projectCode: p.code
        });
      });

    // Add recent publishes
    publicProjects
      .slice(0, 3)
      .forEach(p => {
        recentActivity.push({
          type: 'project_published',
          timestamp: p.lastModified,
          description: `Published: ${p.projectName}`,
          projectCode: p.code
        });
      });

    // Sort activity by time
    recentActivity.sort((a, b) =>
      new Date(b.timestamp).getTime() - new Date(a.timestamp).getTime()
    );

    setStats({
      totalProjects: projects.length,
      activeProjects: activeProjects.length,
      publicProjects: publicProjects.length,
      totalPivots,
      totalUsers: projects.length, // Approximation since we don&apos;t track users
      weeklyGrowth: Math.round((activeProjects.length / Math.max(projects.length, 1)) * 100),
      topCategories,
      recentActivity: recentActivity.slice(0, 10)
    });
  };

  const handleLogout = () => {
    localStorage.removeItem('buffalo-admin-session');
    setIsAuthenticated(false);
    setAdminCode('');
  };

  const exportData = () => {
    const dataStr = JSON.stringify(allProjects, null, 2);
    const dataBlob = new Blob([dataStr], { type: 'application/json' });
    const url = URL.createObjectURL(dataBlob);
    const link = document.createElement('a');
    link.href = url;
    link.download = `buffalo-projects-export-${new Date().toISOString().split('T')[0]}.json`;
    link.click();
  };

  if (loading) {
    return (
      <div className="min-h-screen bg-black flex items-center justify-center">
        <div className="animate-spin rounded-full h-12 w-12 border-b-2 border-blue-500"></div>
      </div>
    );
  }

  if (!isAuthenticated) {
    return (
      <div className="min-h-screen bg-black text-white flex items-center justify-center">
        <Card className="max-w-md w-full p-8">
          <h1 className="text-2xl font-bold mb-6">Admin Portal</h1>
          <form onSubmit={handleLogin} className="space-y-4">
            <div>
              <label className="block text-sm text-zinc-400 mb-2">Admin Code</label>
              <input
                type="password"
                value={adminCode}
                onChange={(e) => setAdminCode(e.target.value)}
                className="w-full px-4 py-2 bg-zinc-900 border border-zinc-800 rounded-lg focus:outline-none focus:border-blue-500"
                placeholder="Enter admin code"
                required
              />
            </div>
            {loginError && (
              <div className="p-3 bg-red-500/10 border border-red-500/20 rounded-lg">
                <p className="text-sm text-red-400">{loginError}</p>
              </div>
            )}
            <Button type="submit" className="w-full">Access Admin Portal</Button>
            <button
              type="button"
              onClick={() => navigate('/')}
              className="w-full text-sm text-zinc-400 hover:text-white"
            >
              Back to Main Site
            </button>
          </form>
        </Card>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-black text-white">
      {/* Header */}
      <header className="border-b border-zinc-800">
        <div className="max-w-7xl mx-auto px-6 py-4 flex justify-between items-center">
          <div className="flex items-center gap-4">
            <h1 className="text-xl font-bold">Buffalo Projects Admin</h1>
            <span className="text-sm text-zinc-400">Platform Management</span>
          </div>
          <div className="flex items-center gap-4">
            <Button onClick={exportData} variant="secondary" size="sm">
              Export Data
            </Button>
            <Button onClick={handleLogout} variant="secondary" size="sm">
              Logout
            </Button>
          </div>
        </div>
      </header>

      {/* Navigation */}
      <nav className="border-b border-zinc-800">
        <div className="max-w-7xl mx-auto px-6">
          <div className="flex gap-8">
            {(['overview', 'projects', 'classes', 'analytics'] as const).map(view => (
              <button
                key={view}
                onClick={() => setSelectedView(view)}
                className={`py-3 px-1 border-b-2 transition-colors capitalize ${
                  selectedView === view
                    ? 'border-blue-500 text-white'
                    : 'border-transparent text-zinc-400 hover:text-white'
                }`}
              >
                {view}
              </button>
            ))}
          </div>
        </div>
      </nav>

      {/* Content */}
      <div className="max-w-7xl mx-auto px-6 py-8">
        {selectedView === 'overview' && stats && (
          <div className="space-y-6">
            {/* Stats Grid */}
            <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
              <Card className="p-4">
                <div className="text-2xl font-bold">{stats.totalProjects}</div>
                <div className="text-sm text-zinc-400">Total Projects</div>
              </Card>
              <Card className="p-4">
                <div className="text-2xl font-bold">{stats.activeProjects}</div>
                <div className="text-sm text-zinc-400">Active This Week</div>
              </Card>
              <Card className="p-4">
                <div className="text-2xl font-bold">{stats.publicProjects}</div>
                <div className="text-sm text-zinc-400">Public Projects</div>
              </Card>
              <Card className="p-4">
                <div className="text-2xl font-bold">{stats.totalPivots}</div>
                <div className="text-sm text-zinc-400">Total Pivots</div>
              </Card>
            </div>

            {/* Recent Activity */}
            <Card className="p-6">
              <h2 className="text-lg font-semibold mb-4">Recent Activity</h2>
              <div className="space-y-3">
                {stats.recentActivity.map((item, index) => (
                  <div key={index} className="flex justify-between items-center py-2 border-b border-zinc-800 last:border-0">
                    <div>
                      <div className="text-sm">{item.description}</div>
                      {item.projectCode && (
                        <div className="text-xs text-zinc-400">{item.projectCode}</div>
                      )}
                    </div>
                    <div className="text-xs text-zinc-400">
                      {new Date(item.timestamp).toLocaleDateString()}
                    </div>
                  </div>
                ))}
              </div>
            </Card>

            {/* Top Categories */}
            <Card className="p-6">
              <h2 className="text-lg font-semibold mb-4">Top Categories</h2>
              <div className="space-y-2">
                {stats.topCategories.map(cat => (
                  <div key={cat.name} className="flex justify-between items-center">
                    <span className="capitalize">{cat.name}</span>
                    <div className="flex items-center gap-2">
                      <div className="w-32 bg-zinc-800 rounded-full h-2">
                        <div
                          className="bg-blue-500 h-2 rounded-full"
                          style={{ width: `${(cat.count / stats.totalProjects) * 100}%` }}
                        />
                      </div>
                      <span className="text-sm text-zinc-400">{cat.count}</span>
                    </div>
                  </div>
                ))}
              </div>
            </Card>
          </div>
        )}

        {selectedView === 'projects' && (
          <div className="space-y-4">
            <div className="flex justify-between items-center">
              <h2 className="text-xl font-semibold">All Projects</h2>
              <input
                type="text"
                placeholder="Search projects..."
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                className="px-4 py-2 bg-zinc-900 border border-zinc-800 rounded-lg focus:outline-none focus:border-blue-500"
              />
            </div>

            <div className="grid gap-4">
              {allProjects
                .filter(p =>
                  p.projectName.toLowerCase().includes(searchQuery.toLowerCase()) ||
                  p.code.includes(searchQuery.toUpperCase())
                )
                .map(project => (
                  <Card key={project.code} className="p-4">
                    <div className="flex justify-between items-start">
                      <div>
                        <div className="font-semibold">{project.projectName}</div>
                        <div className="text-sm text-zinc-400">{project.code}</div>
                        <div className="text-xs text-zinc-500 mt-1">
                          Created: {new Date(project.createdAt).toLocaleDateString()} |
                          Last Modified: {new Date(project.lastModified).toLocaleDateString()}
                        </div>
                      </div>
                      <div className="flex gap-2">
                        {project.isPublic && (
                          <span className="px-2 py-1 text-xs bg-green-500/20 text-green-400 rounded">Public</span>
                        )}
                        {project.classCode && (
                          <span className="px-2 py-1 text-xs bg-blue-500/20 text-blue-400 rounded">Class</span>
                        )}
                        <Button
                          size="sm"
                          onClick={() => navigate(`/workspace/${project.code}`)}
                        >
                          View
                        </Button>
                      </div>
                    </div>
                  </Card>
                ))}
            </div>
          </div>
        )}

        {selectedView === 'classes' && (
          <div className="space-y-4">
            <h2 className="text-xl font-semibold">Class Management</h2>
            <p className="text-zinc-400">Class management features coming soon...</p>
          </div>
        )}

        {selectedView === 'analytics' && (
          <div className="space-y-4">
            <h2 className="text-xl font-semibold">Platform Analytics</h2>
            <p className="text-zinc-400">Detailed analytics coming soon...</p>
          </div>
        )}
      </div>
    </div>
  );
};

export default AdminPortal;