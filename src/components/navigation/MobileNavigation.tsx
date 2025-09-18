import React, { useState } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import { useNavigate, useLocation } from 'react-router-dom';

interface NavItem {
  id: string;
  label: string;
  icon: React.ReactNode;
  path?: string;
  action?: () => void;
}

interface MobileNavigationProps {
  projectCode?: string;
  onToolChange?: (tool: string) => void;
}

const MobileNavigation: React.FC<MobileNavigationProps> = ({ projectCode, onToolChange }) => {
  const [isMenuOpen, setIsMenuOpen] = useState(false);
  const navigate = useNavigate();
  const location = useLocation();

  // Main navigation items for bottom tabs
  const mainNavItems: NavItem[] = [
    {
      id: 'home',
      label: 'Home',
      icon: (
        <svg className="w-6 h-6" fill="none" stroke="currentColor" viewBox="0 0 24 24">
          <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M3 12l2-2m0 0l7-7 7 7M5 10v10a1 1 0 001 1h3m10-11l2 2m-2-2v10a1 1 0 01-1 1h-3m-6 0a1 1 0 001-1v-4a1 1 0 011-1h2a1 1 0 011 1v4a1 1 0 001 1m-6 0h6" />
        </svg>
      ),
      path: '/'
    },
    {
      id: 'canvas',
      label: 'Canvas',
      icon: (
        <svg className="w-6 h-6" fill="none" stroke="currentColor" viewBox="0 0 24 24">
          <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M9 17V7m0 10a2 2 0 01-2 2H5a2 2 0 01-2-2V7a2 2 0 012-2h2a2 2 0 012 2m0 10a2 2 0 002 2h2a2 2 0 002-2M9 7a2 2 0 012-2h2a2 2 0 012 2m0 10V7m0 10a2 2 0 002 2h2a2 2 0 002-2V7a2 2 0 00-2-2h-2a2 2 0 00-2 2" />
        </svg>
      ),
      action: () => onToolChange?.('canvas')
    },
    {
      id: 'documents',
      label: 'Docs',
      icon: (
        <svg className="w-6 h-6" fill="none" stroke="currentColor" viewBox="0 0 24 24">
          <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M9 12h6m-6 4h6m2 5H7a2 2 0 01-2-2V5a2 2 0 012-2h5.586a1 1 0 01.707.293l5.414 5.414a1 1 0 01.293.707V19a2 2 0 01-2 2z" />
        </svg>
      ),
      action: () => onToolChange?.('documents')
    },
    {
      id: 'pivots',
      label: 'Pivots',
      icon: (
        <svg className="w-6 h-6" fill="none" stroke="currentColor" viewBox="0 0 24 24">
          <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M7 12l3-3 3 3 4-4M8 21l4-4 4 4M3 4h18M4 4h16v12a1 1 0 01-1 1H5a1 1 0 01-1-1V4z" />
        </svg>
      ),
      action: () => onToolChange?.('pivots')
    },
    {
      id: 'menu',
      label: 'More',
      icon: (
        <svg className="w-6 h-6" fill="none" stroke="currentColor" viewBox="0 0 24 24">
          <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M4 6h16M4 12h16M4 18h16" />
        </svg>
      ),
      action: () => setIsMenuOpen(!isMenuOpen)
    }
  ];

  // Additional tools for expanded menu
  const additionalTools: NavItem[] = [
    {
      id: 'lean',
      label: 'Lean Canvas',
      icon: '📊',
      action: () => {
        onToolChange?.('lean');
        setIsMenuOpen(false);
      }
    },
    {
      id: 'interviews',
      label: 'Customer Interviews',
      icon: '🎤',
      action: () => {
        onToolChange?.('interviews');
        setIsMenuOpen(false);
      }
    },
    {
      id: 'mvp',
      label: 'MVP Builder',
      icon: '🚀',
      action: () => {
        onToolChange?.('mvp');
        setIsMenuOpen(false);
      }
    },
    {
      id: 'journal',
      label: 'Project Journal',
      icon: '📓',
      action: () => {
        onToolChange?.('journal');
        setIsMenuOpen(false);
      }
    },
    {
      id: 'settings',
      label: 'Settings',
      icon: '⚙️',
      action: () => {
        onToolChange?.('settings');
        setIsMenuOpen(false);
      }
    }
  ];

  const handleNavClick = (item: NavItem) => {
    if (item.path) {
      navigate(item.path);
    } else if (item.action) {
      item.action();
    }
  };

  const isActive = (itemId: string) => {
    // Check if this nav item is active based on current location or tool
    if (itemId === 'home' && location.pathname === '/') {return true;}
    // Add more logic here based on your routing structure
    return false;
  };

  return (
    <>
      {/* Bottom Navigation Bar */}
      <div className="fixed bottom-0 left-0 right-0 bg-white border-t border-gray-200 z-40 safe-bottom">
        <nav className="flex items-center justify-around h-16">
          {mainNavItems.map((item) => (
            <button
              key={item.id}
              onClick={() => handleNavClick(item)}
              className={`
                flex flex-col items-center justify-center flex-1 h-full
                transition-all active:bg-gray-100
                ${isActive(item.id) ? 'text-blue-600' : 'text-gray-600'}
              `}
            >
              <div className={`transition-transform ${isActive(item.id) ? 'scale-110' : ''}`}>
                {item.icon}
              </div>
              <span className="text-xs mt-1 font-medium">{item.label}</span>
            </button>
          ))}
        </nav>
      </div>

      {/* Expanded Menu */}
      <AnimatePresence>
        {isMenuOpen && (
          <>
            {/* Backdrop */}
            <motion.div
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
              className="fixed inset-0 bg-black/30 z-45"
              onClick={() => setIsMenuOpen(false)}
            />

            {/* Menu Content */}
            <motion.div
              initial={{ y: '100%' }}
              animate={{ y: 0 }}
              exit={{ y: '100%' }}
              transition={{ type: 'spring', damping: 25, stiffness: 300 }}
              className="fixed bottom-16 left-0 right-0 bg-white rounded-t-2xl shadow-xl z-50 safe-bottom"
            >
              <div className="p-4">
                {/* Handle */}
                <div className="w-12 h-1 bg-gray-300 rounded-full mx-auto mb-4" />

                <h2 className="text-lg font-semibold mb-4 text-gray-800">More Tools</h2>

                <div className="grid grid-cols-2 gap-3">
                  {additionalTools.map((tool) => (
                    <motion.button
                      key={tool.id}
                      whileTap={{ scale: 0.95 }}
                      onClick={() => handleNavClick(tool)}
                      className="flex flex-col items-center justify-center p-4 bg-gray-50 rounded-xl hover:bg-gray-100 transition-colors"
                    >
                      <span className="text-2xl mb-2">{tool.icon}</span>
                      <span className="text-sm font-medium text-gray-700">{tool.label}</span>
                    </motion.button>
                  ))}
                </div>

                {/* Project Info */}
                {projectCode && (
                  <div className="mt-6 p-3 bg-blue-50 rounded-lg">
                    <div className="flex items-center justify-between">
                      <span className="text-sm text-gray-600">Project Code:</span>
                      <span className="font-mono font-semibold text-blue-600">{projectCode}</span>
                    </div>
                  </div>
                )}

                {/* Quick Actions */}
                <div className="mt-4 flex gap-2">
                  <button
                    className="flex-1 py-2 bg-gray-100 rounded-lg text-sm font-medium text-gray-700 active:bg-gray-200"
                    onClick={() => {
                      navigator.share?.({
                        title: 'Buffalo Projects',
                        text: `Check out my project: ${projectCode}`,
                        url: window.location.href
                      });
                      setIsMenuOpen(false);
                    }}
                  >
                    Share Project
                  </button>
                  <button
                    className="flex-1 py-2 bg-blue-500 text-white rounded-lg text-sm font-medium active:bg-blue-600"
                    onClick={() => {
                      // Export functionality
                      setIsMenuOpen(false);
                    }}
                  >
                    Export Data
                  </button>
                </div>
              </div>
            </motion.div>
          </>
        )}
      </AnimatePresence>

      {/* CSS for safe area on iOS */}
      <style>{`
        .safe-bottom {
          padding-bottom: env(safe-area-inset-bottom);
        }
      `}</style>
    </>
  );
};

export default MobileNavigation;