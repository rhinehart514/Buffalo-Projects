/**
 * WorkspaceHeader Component
 * Displays workspace title, navigation, and action buttons
 */
import React from 'react';
import { Link } from 'react-router-dom';
import { motion } from 'framer-motion';
import { Workspace } from '../../types';
import { Button } from '../ui/Button';

interface WorkspaceHeaderProps {
  workspace: Workspace | null;
  saveStatus: 'saved' | 'saving' | 'error';
  onSave: () => void;
  onBack: () => void;
  onSettingsClick: () => void;
  showBackButton?: boolean;
}

/**
 * Header component for workspace pages
 * Handles navigation, save status display, and workspace actions
 */
export const WorkspaceHeader: React.FC<WorkspaceHeaderProps> = ({
  workspace,
  saveStatus,
  onSave,
  onBack,
  onSettingsClick,
  showBackButton = true
}) => {
  return (
    <header className="bg-black/50 backdrop-blur-sm border-b border-zinc-800 sticky top-0 z-40">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
        <div className="flex items-center justify-between h-16">
          {/* Left section */}
          <div className="flex items-center space-x-4">
            {showBackButton && (
              <Button
                variant="ghost"
                size="sm"
                onClick={onBack}
                className="text-gray-400 hover:text-white"
              >
                ← Back
              </Button>
            )}

            {workspace && (
              <div>
                <h1 className="text-lg font-semibold text-white">
                  {workspace.projectName}
                </h1>
                <p className="text-xs text-gray-500">
                  Code: {workspace.code}
                </p>
              </div>
            )}
          </div>

          {/* Right section */}
          <div className="flex items-center space-x-3">
            {/* Save status indicator */}
            <motion.div
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              className={`text-xs px-2 py-1 rounded ${
                saveStatus === 'saved' ? 'text-green-400 bg-green-400/10' :
                saveStatus === 'saving' ? 'text-yellow-400 bg-yellow-400/10' :
                'text-red-400 bg-red-400/10'
              }`}
            >
              {saveStatus === 'saved' ? '✓ Saved' :
               saveStatus === 'saving' ? '⏳ Saving...' :
               '⚠️ Error saving'}
            </motion.div>

            {/* Save button */}
            <Button
              size="sm"
              variant="ghost"
              onClick={onSave}
              className="text-gray-400 hover:text-white"
            >
              💾 Save
            </Button>

            {/* Settings button */}
            <Button
              size="sm"
              variant="ghost"
              onClick={onSettingsClick}
              className="text-gray-400 hover:text-white"
            >
              ⚙️ Settings
            </Button>

            {/* Public link if available */}
            {workspace?.isPublic && (
              <Link
                to={`/p/${workspace.code}`}
                target="_blank"
                rel="noopener noreferrer"
                className="text-xs text-blue-400 hover:text-blue-300"
              >
                🔗 Public View
              </Link>
            )}
          </div>
        </div>
      </div>
    </header>
  );
};

export default WorkspaceHeader;