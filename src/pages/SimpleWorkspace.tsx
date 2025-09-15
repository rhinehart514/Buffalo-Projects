import React, { useEffect, useState } from 'react';
import { useParams, useNavigate } from 'react-router-dom';
import { useWorkspaceStore } from '../stores/workspaceStore';
import { BusinessModelCanvas } from '../components/BusinessModelCanvas';
import { EditModal } from '../components/EditModal';
import { CANVAS_BLOCKS } from '../constants';
import type { CanvasBlockId } from '../types/index';

export const SimpleWorkspace: React.FC = () => {
  const { code } = useParams<{ code: string }>();
  const navigate = useNavigate();
  const { workspace, loading, error, loadWorkspace, updateProjectInfo, updateBMC } = useWorkspaceStore();
  const [isEditModalOpen, setIsEditModalOpen] = useState(false);
  const [selectedBlockId, setSelectedBlockId] = useState<CanvasBlockId | null>(null);

  useEffect(() => {
    if (code) {
      loadWorkspace(code).then((success) => {
        if (!success) {
          navigate('/');
        }
      });
    }
  }, [code, loadWorkspace, navigate]);

  const handleBlockClick = (blockId: CanvasBlockId) => {
    setSelectedBlockId(blockId);
    setIsEditModalOpen(true);
  };

  const handleSaveBlock = (blockId: CanvasBlockId, content: string) => {
    updateBMC(blockId, content);
    setIsEditModalOpen(false);
    setSelectedBlockId(null);
  };

  const handleCloseModal = () => {
    setIsEditModalOpen(false);
    setSelectedBlockId(null);
  };

  if (loading) {
    return (
      <div className="min-h-screen flex items-center justify-center">
        <div className="text-xl">Loading workspace...</div>
      </div>
    );
  }

  if (error || !workspace) {
    return (
      <div className="min-h-screen flex items-center justify-center">
        <div className="text-center">
          <p className="text-xl text-red-600 mb-4">{error || 'Workspace not found'}</p>
          <button
            onClick={() => navigate('/')}
            className="px-4 py-2 bg-blue-600 text-white rounded hover:bg-blue-700"
          >
            Return Home
          </button>
        </div>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-gray-50">
      <header className="bg-white shadow-sm border-b border-gray-200">
        <div className="max-w-screen-2xl mx-auto px-4 py-4">
          <div className="flex items-center justify-between">
            <div className="flex items-center space-x-4">
              <button
                onClick={() => navigate('/')}
                className="text-gray-600 hover:text-gray-900"
              >
                ← Back to Home
              </button>
              <div>
                <h1 className="text-2xl font-bold text-gray-900">
                  {workspace.projectName}
                </h1>
                <div className="flex items-center space-x-3 mt-1">
                  <span className="text-sm text-gray-500">
                    Code: <span className="font-mono font-bold">{workspace.code}</span>
                  </span>
                  <span className="text-sm text-gray-500">
                    Created: {new Date(workspace.createdAt).toLocaleDateString()}
                  </span>
                  {workspace.isPublic && (
                    <span className="text-xs bg-green-100 text-green-700 px-2 py-1 rounded">
                      Public
                    </span>
                  )}
                </div>
              </div>
            </div>
          </div>
        </div>
      </header>

      <main className="p-4 max-w-screen-2xl mx-auto">
        {/* Project Description */}
        <div className="bg-white rounded-lg shadow-sm border border-gray-200 p-6 mb-6">
          <h2 className="text-xl font-bold text-gray-800 mb-4">Project Description</h2>
          <textarea
            value={workspace.projectDescription}
            onChange={(e) => {
              updateProjectInfo(workspace.projectName, e.target.value);
            }}
            className="w-full p-3 border border-gray-300 rounded-md focus:ring-2 focus:ring-blue-500 focus:border-blue-500"
            rows={4}
            placeholder="Describe your business idea, target market, and vision..."
          />
          <p className="text-sm text-gray-500 mt-2">
            Changes are saved automatically as you type
          </p>
        </div>

        <div className="bg-white rounded-lg shadow-sm border border-gray-200 p-8">
          <div className="text-center">
            <h2 className="text-3xl font-bold text-gray-800 mb-4">
              Your Workspace Dashboard 🎯
            </h2>
            <div className="grid md:grid-cols-2 gap-4 mb-6">
              <div className="bg-gray-50 p-4 rounded-lg">
                <div className="text-2xl font-bold text-blue-600">{workspace.versions.length}</div>
                <div className="text-sm text-gray-600">Versions Saved</div>
              </div>
              <div className="bg-gray-50 p-4 rounded-lg">
                <div className="text-2xl font-bold text-purple-600">{workspace.pivots.length}</div>
                <div className="text-sm text-gray-600">Pivots Detected</div>
              </div>
            </div>
            
            <div className="grid md:grid-cols-3 gap-6 mt-8">
              <div className="p-6 bg-blue-50 rounded-lg">
                <h3 className="font-semibold text-blue-900 mb-2">📊 Business Model Canvas</h3>
                <p className="text-sm text-blue-700">Interactive planning tool with AI guidance</p>
              </div>
              
              <div className="p-6 bg-green-50 rounded-lg">
                <h3 className="font-semibold text-green-900 mb-2">📝 Project Journal</h3>
                <p className="text-sm text-green-700">Document your journey and insights</p>
              </div>
              
              <div className="p-6 bg-purple-50 rounded-lg">
                <h3 className="font-semibold text-purple-900 mb-2">🔄 Pivot Tracking</h3>
                <p className="text-sm text-purple-700">See how your idea evolves</p>
              </div>
            </div>

            <div className="mt-8">
              <button
                onClick={() => navigate('/projects')}
                className="px-6 py-3 bg-gray-600 text-white rounded-lg hover:bg-gray-700 mr-4"
              >
                Browse Other Projects
              </button>
              <button
                onClick={() => navigate('/')}
                className="px-6 py-3 bg-blue-600 text-white rounded-lg hover:bg-blue-700"
              >
                Create Another Workspace
              </button>
            </div>
          </div>
        </div>

        {/* Business Model Canvas Section */}
        <div className="bg-white rounded-lg shadow-sm border border-gray-200 p-6 mt-6">
          <div className="mb-6">
            <h2 className="text-2xl font-bold text-gray-800 mb-2">Business Model Canvas</h2>
            <p className="text-gray-600">Click on any section to edit and get AI-powered insights</p>
          </div>
          
          <BusinessModelCanvas
            canvasState={workspace.bmcData}
            onBlockClick={handleBlockClick}
          />
        </div>
      </main>

      {/* Edit Modal */}
      {isEditModalOpen && selectedBlockId && (
        <EditModal
          block={CANVAS_BLOCKS.find(b => b.id === selectedBlockId)!}
          initialContent={workspace.bmcData[selectedBlockId]}
          onSave={(content) => handleSaveBlock(selectedBlockId, content)}
          onClose={handleCloseModal}
        />
      )}
    </div>
  );
};