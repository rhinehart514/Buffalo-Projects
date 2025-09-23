import { useState, useEffect } from 'react';
import { useParams, useNavigate } from 'react-router-dom';
import { motion } from 'framer-motion';
import { Workspace } from '../types';
import { ProjectService } from '../services/projectService';
import { Button } from '../components/ui/Button';
import { Card } from '../components/ui/Card';
import ProgressMetrics from '../components/profile/ProgressMetrics';
import CanvasPreview from '../components/profile/CanvasPreview';
import JourneyTimeline from '../components/profile/JourneyTimeline';
import ResourcesList from '../components/profile/ResourcesList';

const Profile = () => {
  const { code } = useParams<{ code: string }>();
  const navigate = useNavigate();
  const [workspace, setWorkspace] = useState<Workspace | null>(null);
  const [loading, setLoading] = useState(true);
  const [activeSection, setActiveSection] = useState<'overview' | 'canvas' | 'journey' | 'resources'>('overview');
  const [shareSuccess, setShareSuccess] = useState(false);

  useEffect(() => {
    if (code) {
      loadWorkspace(code);
    }
  }, [code]);

  const loadWorkspace = async (projectCode: string) => {
    try {
      setLoading(true);
      const ws = await ProjectService.getWorkspace(projectCode);
      if (ws) {
        setWorkspace(ws);
      } else {
        navigate('/');
      }
    } catch {
      console.error('Error loading workspace:', 'Workspace loading failed');
      navigate('/');
    } finally {
      setLoading(false);
    }
  };

  const handleExport = () => {
    if (!workspace) {return;}

    const exportData = {
      project: {
        name: workspace.projectName,
        code: workspace.code,
        description: workspace.description,
        created: workspace.createdAt,
        lastModified: workspace.lastModified
      },
      canvas: workspace.bmcData,
      pivots: workspace.pivots,
      documents: workspace.documents?.length || 0,
      journal: workspace.journal
    };

    const blob = new Blob([JSON.stringify(exportData, null, 2)], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `${workspace.code}-profile.json`;
    a.click();
  };

  const handleShare = async () => {
    if (!workspace) {return;}
    const url = `${window.location.origin}/profile/${workspace.code}`;

    try {
      await navigator.clipboard.writeText(url);
      setShareSuccess(true);
      // Reset success state after 3 seconds
      setTimeout(() => setShareSuccess(false), 3000);
    } catch {
      // Fallback for older browsers or when clipboard API fails
      const textArea = document.createElement('textarea');
      textArea.value = url;
      document.body.appendChild(textArea);
      textArea.select();
      document.execCommand('copy');
      document.body.removeChild(textArea);
      setShareSuccess(true);
      setTimeout(() => setShareSuccess(false), 3000);
    }
  };

  if (loading) {
    return (
      <div className="min-h-screen bg-black flex items-center justify-center">
        <div className="animate-spin rounded-full h-12 w-12 border-b-2 border-blue-500"></div>
      </div>
    );
  }

  if (!workspace) {
    return (
      <div className="min-h-screen bg-black flex items-center justify-center">
        <Card className="max-w-md p-8">
          <h2 className="text-xl font-bold text-white mb-4">Project Not Found</h2>
          <p className="text-gray-400 mb-6">The project you&apos;re looking for doesn&apos;t exist.</p>
          <Button onClick={() => navigate('/')} className="w-full">
            Return Home
          </Button>
        </Card>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-black text-white">
      {/* Header */}
      <header className="border-b border-zinc-800">
        <div className="max-w-7xl mx-auto px-6 py-8">
          <div className="flex justify-between items-start">
            <div className="flex-1">
              <div className="flex items-center gap-4 mb-2">
                <h1 className="text-3xl font-bold">{workspace.projectName}</h1>
                <span className="px-3 py-1 text-sm bg-zinc-900 text-zinc-400 rounded-full">
                  {workspace.code}
                </span>
              </div>
              <p className="text-gray-400 max-w-3xl">
                {workspace.description || 'No description provided'}
              </p>
              <div className="flex gap-6 mt-4 text-sm text-gray-500">
                <span>Created: {new Date(workspace.createdAt).toLocaleDateString()}</span>
                <span>Modified: {new Date(workspace.lastModified).toLocaleDateString()}</span>
                {workspace.isPublic && (
                  <span className="text-green-400">Public</span>
                )}
              </div>
            </div>
            <div className="flex gap-2">
              <Button
                variant="outline"
                size="sm"
                onClick={() => navigate(`/workspace/${workspace.code}`)}
              >
                Edit Workspace
              </Button>
              <Button
                variant="outline"
                size="sm"
                onClick={handleShare}
                className={shareSuccess ? 'bg-green-600 border-green-500' : ''}
              >
                {shareSuccess ? 'Link Copied!' : 'Share'}
              </Button>
              <Button
                variant="outline"
                size="sm"
                onClick={handleExport}
              >
                Export
              </Button>
            </div>
          </div>
        </div>
      </header>

      {/* Navigation Tabs */}
      <nav className="border-b border-zinc-800">
        <div className="max-w-7xl mx-auto px-6">
          <div className="flex gap-8">
            {[
              { id: 'overview', label: 'Overview' },
              { id: 'canvas', label: 'Business Model' },
              { id: 'journey', label: 'Project Journey' },
              { id: 'resources', label: 'Resources' }
            ].map(tab => (
              <button
                key={tab.id}
                onClick={() => setActiveSection(tab.id as 'overview' | 'canvas' | 'journey' | 'resources')}
                className={`py-4 px-1 border-b-2 transition-colors ${
                  activeSection === tab.id
                    ? 'border-blue-500 text-white'
                    : 'border-transparent text-gray-400 hover:text-white'
                }`}
              >
                {tab.label}
              </button>
            ))}
          </div>
        </div>
      </nav>

      {/* Content */}
      <div className="max-w-7xl mx-auto px-6 py-8">
        <motion.div
          key={activeSection}
          initial={{ opacity: 0, y: 20 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.3 }}
        >
          {activeSection === 'overview' && (
            <div className="space-y-8">
              {/* Progress Metrics */}
              <section>
                <h2 className="text-xl font-semibold mb-4">Project Progress</h2>
                <ProgressMetrics workspace={workspace} />
              </section>

              {/* Quick Canvas Preview */}
              <section>
                <h2 className="text-xl font-semibold mb-4">Business Model Snapshot</h2>
                <CanvasPreview
                  workspace={workspace}
                  compact={true}
                  onExpand={() => setActiveSection('canvas')}
                />
              </section>

              {/* Recent Activity */}
              {workspace.journal.length > 0 && (
                <section>
                  <h2 className="text-xl font-semibold mb-4">Recent Activity</h2>
                  <Card className="p-6">
                    <div className="space-y-3">
                      {workspace.journal.slice(-5).reverse().map(entry => (
                        <div key={entry.id} className="flex gap-4 text-sm">
                          <span className="text-gray-500 whitespace-nowrap">
                            {new Date(entry.timestamp).toLocaleDateString()}
                          </span>
                          <span className="text-gray-300 line-clamp-2">
                            {entry.content}
                          </span>
                        </div>
                      ))}
                    </div>
                  </Card>
                </section>
              )}
            </div>
          )}

          {activeSection === 'canvas' && (
            <div className="space-y-6">
              <h2 className="text-xl font-semibold">Business Model Canvas</h2>
              <CanvasPreview workspace={workspace} compact={false} />
            </div>
          )}

          {activeSection === 'journey' && (
            <div className="space-y-6">
              <h2 className="text-xl font-semibold">Project Journey</h2>
              <JourneyTimeline workspace={workspace} />
            </div>
          )}

          {activeSection === 'resources' && (
            <div className="space-y-6">
              <h2 className="text-xl font-semibold">Resources & Documents</h2>
              <ResourcesList workspace={workspace} />
            </div>
          )}
        </motion.div>
      </div>
    </div>
  );
};

export default Profile;