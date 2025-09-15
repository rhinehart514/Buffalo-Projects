import React, { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import type { Workspace } from '../../types/index';
import { useWorkspaceStore } from '../../stores/workspaceStore';

interface WorkspaceHeaderProps {
  workspace: Workspace;
  onSaveSnapshot: () => void;
  onAnalyze: () => void;
  isAnalyzing: boolean;
}

export const WorkspaceHeader: React.FC<WorkspaceHeaderProps> = ({
  workspace,
  onSaveSnapshot,
  onAnalyze,
  isAnalyzing,
}) => {
  const navigate = useNavigate();
  const { togglePublic, setPublicLink, setCategory, updateProjectInfo } = useWorkspaceStore();
  const [isSettingsOpen, setIsSettingsOpen] = useState(false);
  const [projectLink, setProjectLink] = useState(workspace.publicLink || '');
  const [projectCategory, setProjectCategory] = useState(workspace.category || 'other');
  const [projectName, setProjectName] = useState(workspace.projectName);

  const handleSaveSettings = () => {
    updateProjectInfo(projectName, workspace.projectDescription);
    setPublicLink(projectLink);
    setCategory(projectCategory);
    setIsSettingsOpen(false);
  };

  const copyCode = () => {
    navigator.clipboard.writeText(workspace.code);
    alert(`Workspace code ${workspace.code} copied to clipboard!`);
  };

  return (
    <header className="bg-white shadow-sm border-b border-gray-200">
      <div className="max-w-screen-2xl mx-auto px-4 py-4">
        <div className="flex items-center justify-between">
          <div className="flex items-center space-x-4">
            <button
              onClick={() => navigate('/')}
              className="text-gray-600 hover:text-gray-900"
            >
              ← Back
            </button>
            <div>
              <h1 className="text-2xl font-bold text-gray-900">
                {workspace.projectName}
              </h1>
              <div className="flex items-center space-x-3 mt-1">
                <span className="text-sm text-gray-500">
                  Code: <span className="font-mono font-bold">{workspace.code}</span>
                </span>
                <button
                  onClick={copyCode}
                  className="text-xs text-blue-600 hover:text-blue-700"
                >
                  Copy
                </button>
                {workspace.isPublic && (
                  <span className="text-xs bg-green-100 text-green-700 px-2 py-1 rounded">
                    Public
                  </span>
                )}
              </div>
            </div>
          </div>

          <div className="flex items-center space-x-3">
            <button
              onClick={onSaveSnapshot}
              className="px-4 py-2 text-sm bg-gray-100 text-gray-700 rounded hover:bg-gray-200"
            >
              Save Version
            </button>
            <button
              onClick={onAnalyze}
              disabled={isAnalyzing}
              className="px-4 py-2 text-sm bg-blue-600 text-white rounded hover:bg-blue-700 disabled:opacity-50"
            >
              {isAnalyzing ? 'Analyzing...' : 'Analyze Canvas'}
            </button>
            <button
              onClick={() => setIsSettingsOpen(true)}
              className="px-4 py-2 text-sm bg-gray-100 text-gray-700 rounded hover:bg-gray-200"
            >
              Settings
            </button>
          </div>
        </div>
      </div>

      {/* Settings Modal */}
      {isSettingsOpen && (
        <div className="fixed inset-0 bg-black bg-opacity-50 flex items-center justify-center z-50">
          <div className="bg-white rounded-lg p-6 max-w-md w-full mx-4">
            <h2 className="text-xl font-bold mb-4">Workspace Settings</h2>
            
            <div className="space-y-4">
              <div>
                <label className="block text-sm font-medium text-gray-700 mb-1">
                  Project Name
                </label>
                <input
                  type="text"
                  value={projectName}
                  onChange={(e) => setProjectName(e.target.value)}
                  className="w-full px-3 py-2 border border-gray-300 rounded-md focus:ring-blue-500 focus:border-blue-500"
                />
              </div>

              <div>
                <label className="block text-sm font-medium text-gray-700 mb-1">
                  Category
                </label>
                <select
                  value={projectCategory}
                  onChange={(e) => setProjectCategory(e.target.value)}
                  className="w-full px-3 py-2 border border-gray-300 rounded-md focus:ring-blue-500 focus:border-blue-500"
                >
                  <option value="utility">Utility</option>
                  <option value="tool">Tool</option>
                  <option value="app">App</option>
                  <option value="website">Website</option>
                  <option value="service">Service</option>
                  <option value="other">Other</option>
                </select>
              </div>

              <div>
                <label className="flex items-center space-x-2">
                  <input
                    type="checkbox"
                    checked={workspace.isPublic}
                    onChange={togglePublic}
                    className="rounded border-gray-300 text-blue-600 focus:ring-blue-500"
                  />
                  <span className="text-sm font-medium text-gray-700">
                    Make project public
                  </span>
                </label>
                <p className="text-xs text-gray-500 mt-1 ml-6">
                  Public projects appear in the directory and can inspire others
                </p>
              </div>

              {workspace.isPublic && (
                <div>
                  <label className="block text-sm font-medium text-gray-700 mb-1">
                    Project Link (optional)
                  </label>
                  <input
                    type="url"
                    value={projectLink}
                    onChange={(e) => setProjectLink(e.target.value)}
                    placeholder="https://your-project.com"
                    className="w-full px-3 py-2 border border-gray-300 rounded-md focus:ring-blue-500 focus:border-blue-500"
                  />
                  <p className="text-xs text-gray-500 mt-1">
                    Add a link to your live project, GitHub repo, or demo
                  </p>
                </div>
              )}
            </div>

            <div className="mt-6 flex justify-end space-x-3">
              <button
                onClick={() => setIsSettingsOpen(false)}
                className="px-4 py-2 text-sm text-gray-700 hover:text-gray-900"
              >
                Cancel
              </button>
              <button
                onClick={handleSaveSettings}
                className="px-4 py-2 text-sm bg-blue-600 text-white rounded hover:bg-blue-700"
              >
                Save Changes
              </button>
            </div>
          </div>
        </div>
      )}
    </header>
  );
};