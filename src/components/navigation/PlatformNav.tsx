import React, { useState, useEffect } from 'react';
import { Link, useLocation, useNavigate, useParams } from 'react-router-dom';
import { motion, AnimatePresence } from 'framer-motion';
import { ProjectService } from '../../services/projectService';
import { useAuthStore } from '../../stores/authStore';
import { HomeIcon, BriefcaseIcon, UserIcon, SearchIcon } from '../Icons';
import { Button } from '../ui/Button';
import { Workspace } from '../../types';

interface PlatformNavProps {
  workspaceCode?: string;
  className?: string;
  theme?: 'dark' | 'light';
  variant?: 'full' | 'minimal';
  userRole?: 'student' | 'professor' | 'entrepreneur';
  classCode?: string;
}

interface NavItem {
  label: string;
  path: string;
  icon: React.ReactNode;
  exact?: boolean;
  highlight?: boolean;
  disabled?: boolean;
}

interface ThemeStyles {
  bg: string;
  text: string;
  textSecondary: string;
  textHover: string;
  bgHover: string;
  bgActive: string;
  border: string;
}

export const PlatformNav: React.FC<PlatformNavProps> = ({
  workspaceCode,
  className = '',
  theme = 'dark',
  userRole,
  classCode
}) => {
  const location = useLocation();
  const navigate = useNavigate();
  const params = useParams();
  const { user } = useAuthStore();
  const [currentWorkspace, setCurrentWorkspace] = useState<Workspace | null>(null);
  const [recentProjects, setRecentProjects] = useState<string[]>([]);
  const [isOpen, setIsOpen] = useState(false);
  const [detectedRole, setDetectedRole] = useState<'student' | 'professor' | 'entrepreneur'>('entrepreneur');
  const [detectedClassCode, setDetectedClassCode] = useState<string | null>(null);

  // Theme-aware styling
  const themeStyles = {
    dark: {
      bg: 'bg-black/95 backdrop-blur-md border-b border-zinc-800',
      text: 'text-white',
      textSecondary: 'text-zinc-400',
      textHover: 'hover:text-white',
      bgHover: 'hover:bg-zinc-800/50',
      bgActive: 'bg-zinc-800',
      border: 'border-zinc-800'
    },
    light: {
      bg: 'bg-white/95 backdrop-blur-md border-b border-zinc-200',
      text: 'text-zinc-900',
      textSecondary: 'text-zinc-500',
      textHover: 'hover:text-zinc-900',
      bgHover: 'hover:bg-zinc-100/50',
      bgActive: 'bg-zinc-100',
      border: 'border-zinc-200'
    }
  }[theme];

  useEffect(() => {
    // Load current workspace if we have a code
    const code = workspaceCode || params.code;
    if (code) {
      const workspace = ProjectService.getWorkspaceSync(code);
      setCurrentWorkspace(workspace);

      // Detect if this is a student project (has classCode)
      if (workspace?.classCode) {
        setDetectedRole('student');
        setDetectedClassCode(workspace.classCode);
      }
    }

    // Detect professor role from URL
    if (location.pathname.startsWith('/professor')) {
      setDetectedRole('professor');
      const classMatch = location.pathname.match(/\/professor\/([^/]+)/);
      if (classMatch) {
        setDetectedClassCode(classMatch[1]);
      }
    }

    // Override with explicit role
    if (userRole) {
      setDetectedRole(userRole);
    }
    if (classCode) {
      setDetectedClassCode(classCode);
    }

    // Load recent projects
    const recent = ProjectService.getRecentProjects();
    setRecentProjects(recent.slice(0, 3));
  }, [workspaceCode, params.code, location.pathname, userRole, classCode]);

  // Keyboard navigation support
  useEffect(() => {
    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape' && isOpen) {
        setIsOpen(false);
      }
    };

    document.addEventListener('keydown', handleKeyDown);
    return () => document.removeEventListener('keydown', handleKeyDown);
  }, [isOpen]);

  const isActive = (path: string) => {
    return location.pathname.startsWith(path);
  };

  // Context-aware navigation items
  const getNavItems = () => {
    if (detectedRole === 'student') {
      return [
        {
          label: 'My Class',
          path: detectedClassCode ? `/class/${detectedClassCode}` : '/dashboard/basic',
          icon: <span className="text-base">📚</span>,
          highlight: true
        },
        {
          label: 'My Project',
          path: currentWorkspace ? `/workspace/${currentWorkspace.code}` : '/create',
          icon: <span className="text-base">📝</span>
        },
        {
          label: 'Assignments',
          path: '/student/assignments',
          icon: <span className="text-base">✅</span>
        },
        {
          label: 'Resources',
          path: '/resources',
          icon: <span className="text-base">📖</span>
        }
      ];
    }

    if (detectedRole === 'professor') {
      return [
        {
          label: 'Dashboard',
          path: detectedClassCode ? `/professor/${detectedClassCode}` : '/professor',
          icon: <span className="text-base">📊</span>,
          highlight: true
        },
        {
          label: 'Students',
          path: detectedClassCode ? `/professor/${detectedClassCode}#students` : '/professor',
          icon: <span className="text-base">👥</span>
        },
        {
          label: 'Interventions',
          path: detectedClassCode ? `/professor/${detectedClassCode}#interventions` : '/professor',
          icon: <span className="text-base">⚠️</span>
        },
        {
          label: 'Analytics',
          path: detectedClassCode ? `/professor/${detectedClassCode}#analytics` : '/professor',
          icon: <span className="text-base">📈</span>
        }
      ];
    }

    // Default entrepreneur navigation
    return [
      {
        label: 'Home',
        path: '/',
        icon: <HomeIcon className="h-4 w-4" />,
        exact: true
      },
      {
        label: 'My Projects',
        path: user ? '/dashboard' : '/dashboard/basic',
        icon: <BriefcaseIcon className="h-4 w-4" />,
        highlight: !!user
      },
      {
        label: 'Explore',
        path: '/projects',
        icon: <SearchIcon className="h-4 w-4" />
      },
      {
        label: 'Profile',
        path: user ? '/profile' : '/signin',
        icon: <UserIcon className="h-4 w-4" />
      }
    ];
  };

  const navItems = getNavItems();

  return (
    <nav className={`fixed top-0 left-0 right-0 z-50 ${themeStyles.bg} ${className}`}>
      <div className="max-w-7xl mx-auto px-4">
        <div className="flex items-center justify-between h-14">
          {/* Logo & Brand */}
          <div className="flex items-center space-x-8">
            <Link
              to="/"
              className="flex items-center space-x-2 group min-h-[44px] min-w-[44px] p-2 rounded-lg hover:bg-white/5 transition-colors"
              aria-label="Buffalo Projects - Home"
            >
              <div className="text-2xl" role="img" aria-label="Buffalo icon">🦬</div>
              <span className={`${themeStyles.text} font-semibold hidden sm:block`}>
                Buffalo Projects
              </span>
            </Link>

            {/* Primary Navigation */}
            <div className="hidden md:flex items-center space-x-1" role="navigation" aria-label="Main navigation">
              {navItems.map((item) => (
                <Link
                  key={item.path}
                  to={item.path}
                  className={`
                    px-4 py-3 rounded-lg text-sm font-medium transition-all duration-200 focus:outline-none focus:ring-2 focus:ring-[#0070f3] focus:ring-offset-2 min-h-[44px] flex items-center
                    ${(item.exact ? location.pathname === item.path : isActive(item.path))
                      ? `${themeStyles.bgActive} ${themeStyles.text}`
                      : `${themeStyles.textSecondary} ${themeStyles.textHover} ${themeStyles.bgHover}`
                    }
                    ${item.highlight ? 'ring-1 ring-[#0070f3]/50' : ''}
                  `}
                  aria-current={item.exact ? location.pathname === item.path ? 'page' : undefined : isActive(item.path) ? 'page' : undefined}
                  aria-label={`Navigate to ${item.label}`}
                >
                  <span className="mr-2" aria-hidden="true">{item.icon}</span>
                  {item.label}
                </Link>
              ))}
            </div>
          </div>

          {/* Right Side Actions */}
          <div className="flex items-center space-x-3">
            {/* Quick Access to Recent Projects */}
            {recentProjects.length > 0 && (
              <div className="hidden lg:flex items-center space-x-2">
                <span className={`text-xs ${themeStyles.textSecondary}`}>Recent:</span>
                {recentProjects.map(code => (
                  <button
                    key={code}
                    onClick={() => navigate(`/workspace/${code}`)}
                    className={`text-xs px-3 py-2 min-h-[44px] min-w-[60px] ${themeStyles.bgActive} ${themeStyles.textSecondary} ${themeStyles.textHover} rounded transition-colors font-mono flex items-center justify-center`}
                  >
                    {code}
                  </button>
                ))}
              </div>
            )}

            {/* User Menu / Actions */}
            <div className="flex items-center space-x-2">
              {currentWorkspace ? (
                <>
                  <button
                    onClick={() => navigate(`/p/${currentWorkspace.code}`)}
                    className={`px-4 py-3 min-h-[44px] ${themeStyles.bgActive} ${themeStyles.textSecondary} ${themeStyles.textHover} rounded-lg text-sm transition-colors flex items-center`}
                  >
                    View Profile →
                  </button>
                  {currentWorkspace.isPublic && (
                    <span className="text-xs px-2 py-1 bg-green-500/10 text-green-400 rounded">
                      Public
                    </span>
                  )}
                </>
              ) : (
                <Button
                  onClick={() => navigate('/create')}
                  variant="primary"
                  size="default"
                  className="text-sm"
                >
                  Start Project
                </Button>
              )}

              {user ? (
                <button
                  onClick={() => navigate('/profile')}
                  className={`w-11 h-11 min-w-[44px] min-h-[44px] rounded-full ${themeStyles.bgActive} flex items-center justify-center text-sm font-medium ${themeStyles.text} ${themeStyles.bgHover} transition-colors`}
                >
                  {user.email?.charAt(0).toUpperCase()}
                </button>
              ) : (
                <Button
                  onClick={() => navigate('/signin')}
                  variant="ghost"
                  size="default"
                  className="text-sm"
                >
                  Sign In
                </Button>
              )}
            </div>
          </div>
        </div>

        {/* Role Indicator */}
        {(detectedRole !== 'entrepreneur' || detectedClassCode) && (
          <div className={`flex items-center px-4 py-1 text-xs ${themeStyles.bg} ${themeStyles.border} border-t`}>
            <div className="flex items-center space-x-2">
              {detectedRole === 'student' && (
                <>
                  <span className="px-2 py-0.5 bg-blue-500/10 text-blue-400 rounded">Student Mode</span>
                  {detectedClassCode && <span className={themeStyles.textSecondary}>Class: {detectedClassCode}</span>}
                </>
              )}
              {detectedRole === 'professor' && (
                <>
                  <span className="px-2 py-0.5 bg-purple-500/10 text-purple-400 rounded">Professor Mode</span>
                  {detectedClassCode && <span className={themeStyles.textSecondary}>Managing: {detectedClassCode}</span>}
                </>
              )}
            </div>
          </div>
        )}

        {/* Contextual Sub-Navigation */}
        {currentWorkspace && location.pathname.includes('/workspace/') && (
          <div className={`flex items-center space-x-4 py-2 border-t ${themeStyles.border}`}>
            <span className={`text-xs ${themeStyles.textSecondary}`}>Working on:</span>
            <span className={`text-sm ${themeStyles.text} font-medium`}>{currentWorkspace.projectName}</span>
            <div className="flex items-center space-x-2 ml-auto">
              <Link
                to={`/workspace/${currentWorkspace.code}`}
                className={`text-xs px-3 py-2 min-h-[44px] rounded transition-colors flex items-center ${
                  location.pathname === `/workspace/${currentWorkspace.code}`
                    ? `${themeStyles.bgActive} ${themeStyles.text}`
                    : `${themeStyles.textSecondary} ${themeStyles.textHover}`
                }`}
              >
                Canvas
              </Link>
              <Link
                to={`/p/${currentWorkspace.code}`}
                className={`text-xs px-3 py-2 min-h-[44px] rounded transition-colors flex items-center ${
                  location.pathname === `/p/${currentWorkspace.code}`
                    ? `${themeStyles.bgActive} ${themeStyles.text}`
                    : `${themeStyles.textSecondary} ${themeStyles.textHover}`
                }`}
              >
                Profile
              </Link>
              {currentWorkspace.isPublic && (
                <Link
                  to={`/showcase/${currentWorkspace.code}`}
                  className={`text-xs px-3 py-2 min-h-[44px] rounded transition-colors flex items-center ${
                    location.pathname === `/showcase/${currentWorkspace.code}`
                      ? `${themeStyles.bgActive} ${themeStyles.text}`
                      : `${themeStyles.textSecondary} ${themeStyles.textHover}`
                  }`}
                >
                  Showcase
                </Link>
              )}
            </div>
          </div>
        )}
      </div>

      {/* Mobile Navigation */}
      <MobileNav
        navItems={navItems}
        currentWorkspace={currentWorkspace}
        isActive={isActive}
        themeStyles={themeStyles}
        isOpen={isOpen}
        setIsOpen={setIsOpen}
      />
    </nav>
  );
};

// Mobile Navigation Component
const MobileNav: React.FC<{
  navItems: NavItem[];
  currentWorkspace: Workspace | null;
  isActive: (path: string) => boolean;
  themeStyles: ThemeStyles;
  isOpen: boolean;
  setIsOpen: (open: boolean) => void;
}> = ({ navItems, currentWorkspace, isActive, themeStyles, isOpen, setIsOpen }) => {
  const navigate = useNavigate();

  // Keyboard navigation support
  useEffect(() => {
    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape' && isOpen) {
        setIsOpen(false);
      }
    };

    document.addEventListener('keydown', handleKeyDown);
    return () => document.removeEventListener('keydown', handleKeyDown);
  }, [isOpen, setIsOpen]);

  return (
    <>
      {/* Mobile Menu Button */}
      <button
        onClick={() => setIsOpen(!isOpen)}
        className="md:hidden fixed bottom-6 right-6 z-50 w-14 h-14 bg-[#0070f3] text-white rounded-full shadow-lg flex items-center justify-center focus:outline-none focus:ring-2 focus:ring-white focus:ring-offset-2"
        aria-label={isOpen ? 'Close navigation menu' : 'Open navigation menu'}
        aria-expanded={isOpen}
        aria-controls="mobile-navigation"
      >
        <AnimatePresence mode="wait">
          {isOpen ? (
            <motion.span
              key="close"
              initial={{ rotate: -90, opacity: 0 }}
              animate={{ rotate: 0, opacity: 1 }}
              exit={{ rotate: 90, opacity: 0 }}
              className="text-2xl"
            >
              ✕
            </motion.span>
          ) : (
            <motion.span
              key="menu"
              initial={{ rotate: 90, opacity: 0 }}
              animate={{ rotate: 0, opacity: 1 }}
              exit={{ rotate: -90, opacity: 0 }}
              className="text-2xl"
            >
              ☰
            </motion.span>
          )}
        </AnimatePresence>
      </button>

      {/* Mobile Menu Overlay */}
      <AnimatePresence>
        {isOpen && (
          <>
            <motion.div
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
              onClick={() => setIsOpen(false)}
              className="md:hidden fixed inset-0 bg-black/80 backdrop-blur-sm z-40"
            />
            <motion.div
              initial={{ x: '100%' }}
              animate={{ x: 0 }}
              exit={{ x: '100%' }}
              transition={{ type: 'spring', damping: 30, stiffness: 300 }}
              className={`md:hidden fixed right-0 top-0 bottom-0 w-72 ${themeStyles.bg.replace('backdrop-blur-md', '')} shadow-xl z-45 p-6`}
              id="mobile-navigation"
              role="dialog"
              aria-modal="true"
              aria-labelledby="mobile-nav-title"
            >
              <div className="mb-8">
                <h2 className={`text-xl font-bold ${themeStyles.text} mb-2`} id="mobile-nav-title">Navigation</h2>
                {currentWorkspace && (
                  <p className={`text-xs ${themeStyles.textSecondary}`}>
                    Project: {currentWorkspace.projectName}
                  </p>
                )}
              </div>

              <div className="space-y-2" role="menu">
                {navItems.map((item) => (
                  <button
                    key={item.path}
                    onClick={() => {
                      navigate(item.path);
                      setIsOpen(false);
                    }}
                    className={`
                      w-full text-left px-4 py-3 rounded-lg transition-colors flex items-center focus:outline-none focus:ring-2 focus:ring-[#0070f3] focus:ring-offset-2
                      ${isActive(item.path)
                        ? `${themeStyles.bgActive} ${themeStyles.text}`
                        : `${themeStyles.textSecondary} ${themeStyles.textHover} ${themeStyles.bgHover}`
                      }
                    `}
                    role="menuitem"
                    aria-current={isActive(item.path) ? 'page' : undefined}
                  >
                    <span className="mr-3" aria-hidden="true">{item.icon}</span>
                    <span className="font-medium">{item.label}</span>
                  </button>
                ))}
              </div>

              {currentWorkspace && (
                <div className={`mt-8 pt-8 border-t ${themeStyles.border}`}>
                  <p className={`text-xs ${themeStyles.textSecondary} mb-3`}>Quick Actions</p>
                  <div className="space-y-2">
                    <button
                      onClick={() => {
                        navigate(`/p/${currentWorkspace.code}`);
                        setIsOpen(false);
                      }}
                      className={`w-full text-left px-4 py-3 min-h-[44px] ${themeStyles.bgActive} ${themeStyles.text} rounded-lg text-sm flex items-center`}
                    >
                      View Public Profile →
                    </button>
                    {currentWorkspace.isPublic && (
                      <button
                        onClick={() => {
                          navigator.clipboard.writeText(`${window.location.origin}/p/${currentWorkspace.code}`);
                        }}
                        className={`w-full text-left px-4 py-3 min-h-[44px] ${themeStyles.bgActive} ${themeStyles.textSecondary} rounded-lg text-sm flex items-center`}
                      >
                        Copy Profile URL 📋
                      </button>
                    )}
                  </div>
                </div>
              )}
            </motion.div>
          </>
        )}
      </AnimatePresence>
    </>
  );
};

export default PlatformNav;