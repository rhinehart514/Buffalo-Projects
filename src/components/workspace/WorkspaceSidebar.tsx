/**
 * WorkspaceSidebar Component
 * Navigation sidebar for workspace tools and activities
 */
import React from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import { Button } from '../ui/Button';

export type ActivityType = 'overview' | 'canvas' | 'lean-canvas' | 'interview-guide' | 'mvp-planner' | 'documents' | 'journal' | 'profile' | 'context-notes';

interface WorkspaceSidebarProps {
  currentActivity: ActivityType;
  onActivityChange: (activity: ActivityType) => void;
  isOpen: boolean;
  onToggle: () => void;
  hasContextNotes?: boolean;
  isMobile?: boolean;
}

interface NavItem {
  id: ActivityType;
  label: string;
  icon: string;
  description: string;
  badge?: string;
}

/**
 * Sidebar navigation for workspace tools
 * Provides quick access to all workspace activities
 */
export const WorkspaceSidebar: React.FC<WorkspaceSidebarProps> = ({
  currentActivity,
  onActivityChange,
  isOpen,
  onToggle,
  hasContextNotes = false,
  isMobile = false
}) => {
  const navItems: NavItem[] = [
    {
      id: 'overview',
      label: 'Overview',
      icon: '🏠',
      description: 'Workspace dashboard'
    },
    {
      id: 'canvas',
      label: 'Business Canvas',
      icon: '📋',
      description: 'Business Model Canvas'
    },
    {
      id: 'lean-canvas',
      label: 'Lean Canvas',
      icon: '🎯',
      description: 'Lean startup approach'
    },
    {
      id: 'interview-guide',
      label: 'Interviews',
      icon: '🎤',
      description: 'Customer discovery'
    },
    {
      id: 'mvp-planner',
      label: 'MVP Planner',
      icon: '🚀',
      description: 'Minimum viable product'
    },
    {
      id: 'documents',
      label: 'Documents',
      icon: '📁',
      description: 'File management'
    },
    {
      id: 'journal',
      label: 'Journal',
      icon: '📝',
      description: 'Project notes'
    },
    {
      id: 'profile',
      label: 'Public Profile',
      icon: '👤',
      description: 'Public workspace view'
    }
  ];

  // Add context notes if available
  if (hasContextNotes) {
    navItems.splice(1, 0, {
      id: 'context-notes',
      label: 'Context',
      icon: '🧠',
      description: 'AI context & notes',
      badge: 'AI'
    });
  }

  return (
    <>
      {/* Mobile toggle button */}
      {isMobile && (
        <Button
          variant="ghost"
          size="sm"
          onClick={onToggle}
          className="fixed bottom-4 left-4 z-50 bg-black/90 backdrop-blur-sm"
        >
          {isOpen ? '✕' : '☰'} Menu
        </Button>
      )}

      {/* Sidebar */}
      <AnimatePresence>
        {isOpen && (
          <motion.aside
            initial={{ x: -280 }}
            animate={{ x: 0 }}
            exit={{ x: -280 }}
            transition={{ type: 'spring', damping: 20 }}
            className={`${
              isMobile ? 'fixed' : 'relative'
            } left-0 top-0 h-full w-64 bg-zinc-900 border-r border-zinc-800 overflow-y-auto z-40`}
          >
            <div className="p-4">
              <h2 className="text-sm font-semibold text-gray-400 uppercase tracking-wide mb-4">
                Tools & Activities
              </h2>

              <nav className="space-y-1" role="navigation" aria-label="Workspace tools navigation">
                {navItems.map((item) => (
                  <button
                    key={item.id}
                    onClick={() => {
                      onActivityChange(item.id);
                      if (isMobile) {
                        onToggle();
                      }
                    }}
                    className={`w-full text-left px-3 py-2 rounded-lg transition-all ${
                      currentActivity === item.id
                        ? 'bg-blue-500/20 text-blue-400 border-l-2 border-blue-500'
                        : 'text-gray-400 hover:text-white hover:bg-zinc-800'
                    }`}
                  >
                    <div className="flex items-center justify-between">
                      <div className="flex items-center space-x-3">
                        <span className="text-lg">{item.icon}</span>
                        <div>
                          <div className="font-medium">{item.label}</div>
                          <div className="text-xs opacity-60">
                            {item.description}
                          </div>
                        </div>
                      </div>
                      {item.badge && (
                        <span className="text-xs px-2 py-1 bg-blue-500/20 text-blue-400 rounded">
                          {item.badge}
                        </span>
                      )}
                    </div>
                  </button>
                ))}
              </nav>

              {/* Quick stats */}
              <div className="mt-8 p-3 bg-zinc-800 rounded-lg">
                <h3 className="text-xs font-semibold text-gray-400 mb-2">
                  Quick Stats
                </h3>
                <div className="space-y-1 text-xs text-gray-500">
                  <div>🔄 Auto-save enabled</div>
                  <div>💾 Changes saved locally</div>
                  <div>🔒 Private workspace</div>
                </div>
              </div>
            </div>
          </motion.aside>
        )}
      </AnimatePresence>

      {/* Overlay for mobile */}
      {isMobile && isOpen && (
        <div
          className="fixed inset-0 bg-black/50 z-30"
          onClick={onToggle}
        />
      )}
    </>
  );
};

export default WorkspaceSidebar;