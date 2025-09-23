import { useState, useEffect, useRef } from 'react';
import { motion, AnimatePresence, useScroll, useTransform } from 'framer-motion';
import { useWorkspaceStore } from '../../stores/workspaceStore';
import BusinessModelCanvas from '../tools/BusinessModelCanvas';
import LeanCanvas from '../tools/LeanCanvas';
import MVPPlanner from '../tools/MVPPlanner';
import ProjectJournal from '../tools/ProjectJournal';
import PublicProjectValue from '../public/PublicProjectValue';
import { syllabusService } from '../../services/syllabusService';

interface WorkspaceSTierProps {
  workspace: any;
  userType?: 'student' | 'personal' | 'entrepreneur' | 'default';
}

export default function WorkspaceSTier({ workspace, userType = 'default' }: WorkspaceSTierProps) {
  const [activeView, setActiveView] = useState<string>('dashboard');
  const [isSidebarCollapsed, setIsSidebarCollapsed] = useState(false);
  const [isMobileMenuOpen] = useState(false);
  const [hoveredCard, setHoveredCard] = useState<string | null>(null);
  const [commandPaletteOpen, setCommandPaletteOpen] = useState(false);
  const [commandSearch, setCommandSearch] = useState('');
  const [screenSize, setScreenSize] = useState({ width: 0, height: 0 });
  const [showPublicDashboard, setShowPublicDashboard] = useState(false);
  const updateWorkspace = useWorkspaceStore((state) => state.updateWorkspace);
  const containerRef = useRef<HTMLDivElement>(null);

  // Detect screen size for responsive behavior
  useEffect(() => {
    const updateSize = () => {
      setScreenSize({ width: window.innerWidth, height: window.innerHeight });
      // Auto-collapse sidebar on mobile
      if (window.innerWidth < 768) {
        setIsSidebarCollapsed(true);
      }
    };

    updateSize();
    window.addEventListener('resize', updateSize);
    return () => window.removeEventListener('resize', updateSize);
  }, []);

  const isMobile = screenSize.width < 768;
  // const isTablet = screenSize.width >= 768 && screenSize.width < 1024;

  // Parallax scrolling
  const { scrollY } = useScroll();
  const y1 = useTransform(scrollY, [0, 300], [0, -50]);
  const y2 = useTransform(scrollY, [0, 300], [0, -100]);
  const opacity = useTransform(scrollY, [0, 300], [1, 0.3]);

  // Spring animations for smooth interactions
  // const springConfig = { stiffness: 300, damping: 30 };
  // const sidebarWidth = useSpring(isSidebarCollapsed ? 60 : 260, springConfig);

  // S-Tier Design System
  const STIER_DESIGN = {
    colors: {
      // Ultra-premium black and blue palette
      black: {
        pure: '#000000',
        soft: '#050505',
        elevated: '#0A0A0A',
        surface: '#0F0F0F',
        overlay: 'rgba(0, 0, 0, 0.95)',
      },
      blue: {
        primary: '#007AFF', // iOS blue
        hover: '#0051D5',
        active: '#0040A0',
        glow: 'rgba(0, 122, 255, 0.4)',
        gradient: 'linear-gradient(135deg, #007AFF 0%, #0051D5 100%)',
      },
      white: {
        primary: '#FFFFFF',
        secondary: 'rgba(255, 255, 255, 0.92)',
        tertiary: 'rgba(255, 255, 255, 0.65)',
        quaternary: 'rgba(255, 255, 255, 0.45)',
        hint: 'rgba(255, 255, 255, 0.25)',
        divider: 'rgba(255, 255, 255, 0.08)',
      },
      semantic: {
        success: '#34C759',
        warning: '#FF9500',
        danger: '#FF3B30',
        info: '#5AC8FA',
      },
      glass: {
        light: 'rgba(255, 255, 255, 0.03)',
        medium: 'rgba(255, 255, 255, 0.06)',
        heavy: 'rgba(255, 255, 255, 0.1)',
        blur: 'saturate(180%) blur(20px)',
      },
    },
    effects: {
      glassMorphism: {
        background: 'rgba(255, 255, 255, 0.04)',
        backdropFilter: 'blur(40px) saturate(180%)',
        border: '1px solid rgba(255, 255, 255, 0.08)',
        boxShadow: '0 8px 32px rgba(0, 0, 0, 0.4)',
      },
      glow: {
        small: '0 0 20px rgba(0, 122, 255, 0.5)',
        medium: '0 0 40px rgba(0, 122, 255, 0.4)',
        large: '0 0 60px rgba(0, 122, 255, 0.3)',
      },
      shadow: {
        sm: '0 2px 8px rgba(0, 0, 0, 0.6)',
        md: '0 4px 20px rgba(0, 0, 0, 0.7)',
        lg: '0 8px 40px rgba(0, 0, 0, 0.8)',
        xl: '0 16px 70px rgba(0, 0, 0, 0.9)',
      },
    },
    animations: {
      spring: { type: 'spring', stiffness: 300, damping: 30 },
      smooth: { type: 'spring', stiffness: 100, damping: 20 },
      bouncy: { type: 'spring', stiffness: 400, damping: 25 },
    },
  };

  // All available navigation items with advanced icons
  const allNavigationItems = [
    {
      id: 'dashboard',
      label: 'Dashboard',
      shortcut: '⌘D',
      userTypes: ['student', 'personal', 'entrepreneur', 'default'], // Available to all
      icon: (
        <svg className="w-5 h-5" fill="none" viewBox="0 0 24 24">
          <rect x="3" y="3" width="7" height="7" stroke="currentColor" strokeWidth="1.5" rx="1.5"/>
          <rect x="14" y="3" width="7" height="7" stroke="currentColor" strokeWidth="1.5" rx="1.5"/>
          <rect x="3" y="14" width="7" height="7" stroke="currentColor" strokeWidth="1.5" rx="1.5"/>
          <rect x="14" y="14" width="7" height="7" stroke="currentColor" strokeWidth="1.5" rx="1.5"/>
        </svg>
      ),
    },
    {
      id: 'bmc',
      label: 'Business Canvas',
      shortcut: '⌘B',
      userTypes: ['student', 'personal', 'entrepreneur', 'default'], // Available to all - core tool
      icon: (
        <svg className="w-5 h-5" fill="none" viewBox="0 0 24 24">
          <path d="M4 4h6v6H4zM14 4h6v6h-6zM4 14h6v6H4zM14 14h6v6h-6z" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round"/>
        </svg>
      ),
    },
    {
      id: 'journal',
      label: 'Journal',
      shortcut: '⌘J',
      userTypes: ['personal', 'entrepreneur', 'default'], // Personal projects and up
      icon: (
        <svg className="w-5 h-5" fill="none" viewBox="0 0 24 24">
          <path d="M4 19.5A2.5 2.5 0 016.5 17H20M4 19.5A2.5 2.5 0 014.5 17H20m0 2.5a2.5 2.5 0 01-2.5 2.5H6.5A2.5 2.5 0 014 19.5m16-17v15M8 2h8a2 2 0 012 2v0a2 2 0 01-2 2H8a2 2 0 01-2-2v0a2 2 0 012-2z" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round"/>
        </svg>
      ),
    },
    {
      id: 'lean',
      label: 'Lean Canvas',
      shortcut: '⌘L',
      userTypes: ['entrepreneur', 'default'], // Advanced entrepreneurs only
      icon: (
        <svg className="w-5 h-5" fill="none" viewBox="0 0 24 24">
          <path d="M13 2L3 14h9l-1 8 10-12h-9l1-8z" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round"/>
        </svg>
      ),
    },
    {
      id: 'mvp',
      label: 'MVP Planner',
      shortcut: '⌘M',
      userTypes: ['entrepreneur', 'default'], // Advanced entrepreneurs only
      icon: (
        <svg className="w-5 h-5" fill="none" viewBox="0 0 24 24">
          <path d="M8 2v9l3-3 3 3V2M5 21h14a2 2 0 002-2V7a2 2 0 00-2-2H5a2 2 0 00-2 2v12a2 2 0 002 2z" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round"/>
        </svg>
      ),
    },
  ];

  // Get syllabus progress for class assignments
  const syllabusProgress = workspace.category === 'class'
    ? syllabusService.getCurrentSyllabusProgress(workspace)
    : null;

  // Filter navigation based on user type and syllabus progress
  const navigation = allNavigationItems.filter(item => {
    // For class assignments, use syllabus-based filtering
    if (workspace.category === 'class' && syllabusProgress) {
      return syllabusProgress.availableTools.includes(item.id);
    }

    // For other user types, use the original filtering
    return item.userTypes.includes(userType);
  });

  // Intelligent command palette filtering
  const filteredNavigation = navigation.filter(item => {
    if (!commandSearch.trim()) {return true;}
    const search = commandSearch.toLowerCase();
    return (
      item.label.toLowerCase().includes(search) ||
      item.shortcut.toLowerCase().includes(search) ||
      item.id.toLowerCase().includes(search)
    );
  });

  // Keyboard shortcuts
  useEffect(() => {
    const handleKeyPress = (e: KeyboardEvent) => {
      if (e.metaKey || e.ctrlKey) {
        switch (e.key) {
          case 'k':
            e.preventDefault();
            setCommandPaletteOpen(true);
            break;
          case 'd':
            e.preventDefault();
            setActiveView('dashboard');
            break;
          case 'b':
            e.preventDefault();
            setActiveView('bmc');
            break;
          case 'l':
            e.preventDefault();
            setActiveView('lean');
            break;
          case 'm':
            e.preventDefault();
            setActiveView('mvp');
            break;
          case 'j':
            e.preventDefault();
            setActiveView('journal');
            break;
        }
      }
    };

    window.addEventListener('keydown', handleKeyPress);
    return () => window.removeEventListener('keydown', handleKeyPress);
  }, []);

  // Calculate progress with animation
  const calculateProgress = () => {
    const sections = workspace.bmcData?.sections || {};
    const filledSections = Object.values(sections).filter(s => s && typeof s === 'string' && s.trim()).length;
    const totalSections = 9;
    return Math.round((filledSections / totalSections) * 100);
  };

  const progress = calculateProgress();

  return (
    <div className="min-h-screen bg-black text-white overflow-hidden" ref={containerRef}>
      {/* Animated background gradient */}
      <div className="fixed inset-0 z-0">
        <div className="absolute inset-0 bg-gradient-to-br from-blue-900/10 via-black to-purple-900/10 animate-gradient" />
        <div className="absolute inset-0 bg-[radial-gradient(ellipse_at_top_right,_var(--tw-gradient-stops))] from-blue-500/5 via-transparent to-transparent" />
        <div className="absolute inset-0 bg-[radial-gradient(ellipse_at_bottom_left,_var(--tw-gradient-stops))] from-purple-500/5 via-transparent to-transparent" />
      </div>

      {/* Premium Header with Glass Effect */}
      <motion.header
        className="h-14 relative z-50"
        style={{
          background: STIER_DESIGN.effects.glassMorphism.background,
          backdropFilter: STIER_DESIGN.effects.glassMorphism.backdropFilter,
          borderBottom: STIER_DESIGN.effects.glassMorphism.border,
        }}
        initial={{ y: -100 }}
        animate={{ y: 0 }}
        transition={{ type: 'spring', stiffness: 300, damping: 30 }}
      >
        <div className="h-full px-4 flex items-center justify-between">
          {/* Left section with premium branding */}
          <div className="flex items-center gap-4">
            {/* Animated menu button - Mobile aware */}
            <motion.button
              whileHover={{ scale: 1.05 }}
              whileTap={{ scale: 0.95 }}
              onClick={() => {
                if (isMobile) {
                  setCommandPaletteOpen(true);
                } else {
                  setIsSidebarCollapsed(!isSidebarCollapsed);
                }
              }}
              className="p-2 rounded-lg hover:bg-white/5 transition-all"
              style={{
                boxShadow: (isSidebarCollapsed || isMobileMenuOpen) ? 'none' : '0 0 20px rgba(0, 122, 255, 0.3)',
              }}
            >
              <motion.svg
                className="w-5 h-5"
                fill="none"
                viewBox="0 0 24 24"
                animate={{ rotate: isSidebarCollapsed ? 0 : 90 }}
              >
                <path
                  stroke="currentColor"
                  strokeWidth={2}
                  strokeLinecap="round"
                  d={isSidebarCollapsed ? "M4 6h16M4 12h16M4 18h16" : "M6 18L18 6M6 6l12 12"}
                />
              </motion.svg>
            </motion.button>

            {/* Premium project badge */}
            <motion.div
              className="flex items-center gap-3"
              initial={{ opacity: 0, x: -20 }}
              animate={{ opacity: 1, x: 0 }}
              transition={{ delay: 0.1 }}
            >
              <div className="relative">
                <div className="h-8 w-8 bg-gradient-to-br from-blue-500 to-blue-600 rounded-lg flex items-center justify-center">
                  <span className="text-white text-sm font-bold">B</span>
                </div>
                <motion.div
                  className="absolute -inset-1 bg-gradient-to-r from-blue-500 to-purple-500 rounded-lg opacity-30 blur-sm"
                  animate={{
                    scale: [1, 1.1, 1],
                    opacity: [0.3, 0.5, 0.3],
                  }}
                  transition={{
                    duration: 2,
                    repeat: Infinity,
                    ease: "easeInOut",
                  }}
                />
              </div>
              <div>
                <h1 className="text-sm font-semibold">{workspace.projectName}</h1>
                <div className="flex items-center gap-2">
                  <span className="text-[10px] font-mono text-white/40">{workspace.code}</span>
                  <motion.div
                    className="flex items-center gap-1"
                    animate={{ opacity: [1, 0.5, 1] }}
                    transition={{ duration: 2, repeat: Infinity }}
                  >
                    <div className="w-1.5 h-1.5 bg-green-500 rounded-full" />
                    <span className="text-[10px] text-green-500">Live</span>
                  </motion.div>
                </div>
              </div>
            </motion.div>
          </div>

          {/* Center - Command Palette Trigger - Responsive */}
          <motion.button
            onClick={() => setCommandPaletteOpen(true)}
            className="flex items-center gap-2 px-3 md:px-4 py-1.5 bg-white/5 hover:bg-white/10 border border-white/10 rounded-lg transition-all"
            whileHover={{ scale: 1.02 }}
            whileTap={{ scale: 0.98 }}
          >
            <svg className="w-4 h-4 text-white/40" fill="none" viewBox="0 0 24 24">
              <path stroke="currentColor" strokeWidth={1.5} strokeLinecap="round" d="M21 21l-6-6m2-5a7 7 0 11-14 0 7 7 0 0114 0z"/>
            </svg>
            {!isMobile && (
              <>
                <span className="text-xs text-white/40">Search or command</span>
                <div className="flex items-center gap-1">
                  <kbd className="px-1.5 py-0.5 text-[10px] bg-white/10 rounded">⌘</kbd>
                  <kbd className="px-1.5 py-0.5 text-[10px] bg-white/10 rounded">K</kbd>
                </div>
              </>
            )}
          </motion.button>

          {/* Right section with actions */}
          <div className="flex items-center gap-2">
            {/* Progress indicator */}
            <div className="hidden md:flex items-center gap-2 mr-4">
              <div className="relative w-32 h-1 bg-white/10 rounded-full overflow-hidden">
                <motion.div
                  className="absolute inset-y-0 left-0 bg-gradient-to-r from-blue-500 to-blue-400"
                  initial={{ width: 0 }}
                  animate={{ width: `${progress}%` }}
                  transition={{ duration: 1, ease: 'easeOut' }}
                />
              </div>
              <span className="text-xs font-medium text-white/60">{progress}%</span>
            </div>

            {workspace.isPublic && (
              <motion.button
                whileHover={{ scale: 1.05 }}
                whileTap={{ scale: 0.95 }}
                onClick={() => setShowPublicDashboard(true)}
                className="px-3 py-1.5 text-xs font-medium bg-gradient-to-r from-purple-500 to-pink-500 hover:from-purple-600 hover:to-pink-600 text-white rounded-lg transition-all"
                style={{
                  boxShadow: '0 4px 20px rgba(168, 85, 247, 0.4)',
                }}
              >
                📊 Public Dashboard
              </motion.button>
            )}

            {/* View Public Profile Button */}
            <motion.button
              whileHover={{ scale: 1.05 }}
              whileTap={{ scale: 0.95 }}
              onClick={() => window.open(`/p/${workspace.code}`, '_blank')}
              className="px-3 py-1.5 text-xs font-medium bg-gradient-to-r from-blue-500 to-cyan-500 hover:from-blue-600 hover:to-cyan-600 text-white rounded-lg transition-all"
              style={{
                boxShadow: '0 4px 20px rgba(6, 182, 212, 0.4)',
              }}
            >
              👤 View Profile
            </motion.button>

            <motion.button
              whileHover={{ scale: 1.05 }}
              whileTap={{ scale: 0.95 }}
              className="px-3 py-1.5 text-xs font-medium text-white/60 hover:text-white hover:bg-white/10 rounded-lg transition-all"
            >
              Export
            </motion.button>
            <motion.button
              whileHover={{ scale: 1.05 }}
              whileTap={{ scale: 0.95 }}
              className="px-3 py-1.5 text-xs font-medium bg-blue-500 hover:bg-blue-600 text-white rounded-lg transition-all"
              style={{
                boxShadow: '0 4px 20px rgba(0, 122, 255, 0.4)',
              }}
            >
              Share
            </motion.button>
          </div>
        </div>
      </motion.header>

      {/* Main Layout - Responsive Container */}
      <div className={`flex ${isMobile ? 'flex-col' : ''} h-[calc(100vh-56px)] relative z-10`}>
        {/* S-Tier Sidebar - Desktop Only */}
        {!isMobile && (
          <AnimatePresence mode="wait">
            <motion.aside
              initial={{ width: 260 }}
              animate={{ width: isSidebarCollapsed ? 60 : 260 }}
              transition={{ type: 'spring' as const, stiffness: 300, damping: 30 }}
              className="relative overflow-hidden flex-shrink-0"
              style={{
                background: STIER_DESIGN.effects.glassMorphism.background,
                backdropFilter: STIER_DESIGN.effects.glassMorphism.backdropFilter,
                borderRight: STIER_DESIGN.effects.glassMorphism.border,
                minWidth: isSidebarCollapsed ? '60px' : '260px',
              }}
            >
            {/* Navigation */}
            <nav className="p-3">
              {navigation.map((item, index) => (
                <motion.button
                  key={item.id}
                  initial={{ opacity: 0, x: -20 }}
                  animate={{ opacity: 1, x: 0 }}
                  transition={{ delay: index * 0.05 }}
                  onClick={() => setActiveView(item.id)}
                  className={`w-full mb-1 flex items-center gap-3 px-3 py-2.5 rounded-xl transition-all relative overflow-hidden ${
                    activeView === item.id
                      ? 'bg-blue-500/20 text-blue-400'
                      : 'text-white/60 hover:text-white hover:bg-white/5'
                  }`}
                  onMouseEnter={() => setHoveredCard(item.id)}
                  onMouseLeave={() => setHoveredCard(null)}
                >
                  {/* Animated background */}
                  {activeView === item.id && (
                    <motion.div
                      className="absolute inset-0 bg-gradient-to-r from-blue-500/20 to-transparent"
                      layoutId="activeNavBg"
                      transition={{ type: 'spring' as const, stiffness: 300, damping: 30 }}
                    />
                  )}

                  {/* Icon with glow effect */}
                  <div className={`relative z-10 ${activeView === item.id ? 'text-blue-400' : ''}`}>
                    {item.icon}
                    {activeView === item.id && (
                      <div className="absolute inset-0 blur-md opacity-50">
                        {item.icon}
                      </div>
                    )}
                  </div>

                  {/* Label and shortcut */}
                  {!isSidebarCollapsed && (
                    <motion.div
                      initial={{ opacity: 0 }}
                      animate={{ opacity: 1 }}
                      exit={{ opacity: 0 }}
                      className="flex-1 flex items-center justify-between z-10"
                    >
                      <span className="text-sm font-medium">{item.label}</span>
                      <span className="text-[10px] text-white/30">{item.shortcut}</span>
                    </motion.div>
                  )}

                  {/* Active indicator */}
                  {activeView === item.id && (
                    <motion.div
                      className="absolute left-0 top-1/2 -translate-y-1/2 w-0.5 h-8 bg-blue-500"
                      layoutId="activeIndicator"
                      transition={{ type: 'spring' as const, stiffness: 300, damping: 30 }}
                    />
                  )}
                </motion.button>
              ))}
            </nav>

            {/* Premium Stats Section */}
            {!isSidebarCollapsed && (
              <motion.div
                initial={{ opacity: 0 }}
                animate={{ opacity: 1 }}
                exit={{ opacity: 0 }}
                className="absolute bottom-0 left-0 right-0 p-3"
              >
                <div
                  className="p-3 rounded-xl"
                  style={{
                    background: 'rgba(255, 255, 255, 0.03)',
                    border: '1px solid rgba(255, 255, 255, 0.06)',
                  }}
                >
                  <div className="space-y-3">
                    {[
                      { label: 'Canvas', value: `${Object.values(workspace.bmcData?.sections || {}).filter(s => s && typeof s === 'string' && s.trim()).length}/9`, icon: '📊' },
                      { label: 'Journal', value: workspace.journal?.length || 0, icon: '📝' },
                      { label: 'Days', value: workspace.createdAt ? Math.floor((Date.now() - new Date(workspace.createdAt).getTime()) / (1000 * 60 * 60 * 24)) : 0, icon: '📅' },
                    ].map((stat) => (
                      <div key={stat.label} className="flex justify-between items-center">
                        <div className="flex items-center gap-2">
                          <span className="text-sm">{stat.icon}</span>
                          <span className="text-xs text-white/40">{stat.label}</span>
                        </div>
                        <span className="text-xs font-medium text-white/60">{stat.value}</span>
                      </div>
                    ))}
                  </div>
                </div>
              </motion.div>
            )}
          </motion.aside>
        </AnimatePresence>
        )}

        {/* Main Content with S-Tier animations */}
        <div className="flex-1 overflow-y-auto relative">
          <AnimatePresence mode="wait">
            {activeView === 'dashboard' && (
              <motion.div
                key="dashboard"
                initial={{ opacity: 0 }}
                animate={{ opacity: 1 }}
                exit={{ opacity: 0 }}
                className="p-8 space-y-8"
              >
                {/* Hero Section with Parallax */}
                <motion.div
                  style={{ y: y1, opacity }}
                  className="relative rounded-2xl overflow-hidden"
                >
                  <div
                    className="p-12"
                    style={{
                      background: 'linear-gradient(135deg, rgba(0, 122, 255, 0.1) 0%, rgba(138, 43, 226, 0.1) 100%)',
                      backdropFilter: 'blur(40px)',
                      border: '1px solid rgba(255, 255, 255, 0.1)',
                    }}
                  >
                    <motion.h2
                      className="text-5xl font-bold mb-4 bg-gradient-to-r from-white to-white/60 bg-clip-text text-transparent"
                      initial={{ y: 20, opacity: 0 }}
                      animate={{ y: 0, opacity: 1 }}
                      transition={{ delay: 0.1 }}
                    >
                      {workspace.category === 'class' && syllabusProgress ?
                        `Week ${syllabusProgress.currentWeek}: ${syllabusProgress.nextMilestone}` :
                       userType === 'student' ? `Let's work on ${workspace.projectName}` :
                       userType === 'personal' ? 'Welcome back to your project' :
                       userType === 'entrepreneur' ? 'Welcome back, entrepreneur' :
                       'Welcome back'}
                    </motion.h2>
                    <motion.p
                      className="text-lg text-white/60 max-w-2xl"
                      initial={{ y: 20, opacity: 0 }}
                      animate={{ y: 0, opacity: 1 }}
                      transition={{ delay: 0.2 }}
                    >
                      {workspace.category === 'class' && syllabusProgress ?
                        syllabusService.getStudentGuidance(workspace).currentFocus :
                       userType === 'student' ? 'Complete your business model step by step. Start with the canvas below.' :
                       userType === 'personal' ? 'Continue exploring your business idea with our startup tools' :
                       userType === 'entrepreneur' ? 'Scale your startup with our complete suite of tools' :
                       workspace.description || 'Continue building your business model with our premium tools'}
                    </motion.p>

                    {/* Animated gradient orb */}
                    <div className="absolute -top-20 -right-20 w-80 h-80 bg-gradient-to-br from-blue-500/30 to-purple-500/30 rounded-full blur-3xl animate-pulse" />
                  </div>

                  {/* Syllabus Progress for Class Assignments */}
                  {workspace.category === 'class' && syllabusProgress && (
                    <motion.div
                      className="mt-8 p-6 rounded-2xl"
                      style={{
                        background: 'rgba(59, 130, 246, 0.1)',
                        backdropFilter: 'blur(20px)',
                        border: '1px solid rgba(59, 130, 246, 0.2)',
                      }}
                      initial={{ y: 20, opacity: 0 }}
                      animate={{ y: 0, opacity: 1 }}
                      transition={{ delay: 0.3 }}
                    >
                      <div className="flex items-center gap-3 mb-4">
                        <div className="w-10 h-10 bg-blue-500/20 rounded-full flex items-center justify-center">
                          <span className="text-xl">📚</span>
                        </div>
                        <div>
                          <h3 className="text-lg font-semibold text-blue-400">Week {syllabusProgress.currentWeek} Objectives</h3>
                          <p className="text-sm text-white/60">Day {syllabusProgress.daysInCurrentWeek + 1} of 7</p>
                        </div>
                      </div>

                      <div className="space-y-3">
                        {syllabusProgress.weeklyObjectives.map((objective, idx) => (
                          <div key={idx} className="flex items-center gap-3">
                            <div className="w-2 h-2 bg-blue-400 rounded-full" />
                            <span className="text-sm text-white/80">{objective}</span>
                          </div>
                        ))}
                      </div>

                      <div className="mt-4 p-3 bg-black/30 rounded-lg">
                        <p className="text-sm text-white/60">
                          <span className="text-blue-400 font-medium">💡 This week:</span>{' '}
                          {syllabusService.getStudentGuidance(workspace).encouragement}
                        </p>
                      </div>
                    </motion.div>
                  )}
                </motion.div>

                {/* S-Tier Quick Action Cards */}
                <motion.div
                  className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-6"
                  style={{ y: y2 }}
                >
                  {navigation.slice(1).map((item, index) => (
                    <motion.button
                      key={item.id}
                      initial={{ opacity: 0, y: 20 }}
                      animate={{ opacity: 1, y: 0 }}
                      transition={{ delay: 0.3 + index * 0.1 }}
                      whileHover={{
                        scale: 1.03,
                        transition: { type: 'spring', stiffness: 300 }
                      }}
                      whileTap={{ scale: 0.97 }}
                      onClick={() => setActiveView(item.id)}
                      onMouseEnter={() => setHoveredCard(item.id)}
                      onMouseLeave={() => setHoveredCard(null)}
                      className="relative group"
                    >
                      <div
                        className="p-8 rounded-2xl transition-all"
                        style={{
                          background: hoveredCard === item.id
                            ? 'rgba(255, 255, 255, 0.08)'
                            : 'rgba(255, 255, 255, 0.04)',
                          backdropFilter: 'blur(20px)',
                          border: hoveredCard === item.id
                            ? '1px solid rgba(0, 122, 255, 0.3)'
                            : '1px solid rgba(255, 255, 255, 0.08)',
                          boxShadow: hoveredCard === item.id
                            ? '0 20px 40px rgba(0, 122, 255, 0.2)'
                            : 'none',
                        }}
                      >
                        {/* Animated icon */}
                        <motion.div
                          className="mb-4"
                          animate={{
                            scale: hoveredCard === item.id ? 1.1 : 1,
                            rotate: hoveredCard === item.id ? 5 : 0,
                          }}
                        >
                          <div className="w-12 h-12 bg-gradient-to-br from-blue-500/20 to-purple-500/20 rounded-xl flex items-center justify-center text-blue-400">
                            {item.icon}
                          </div>
                        </motion.div>

                        <h3 className="text-lg font-semibold text-white mb-2">{item.label}</h3>
                        <p className="text-sm text-white/40">
                          {userType === 'student' && item.id === 'bmc' ? 'Complete your assignment' :
                           userType === 'personal' && item.id === 'bmc' ? 'Build your business idea' :
                           userType === 'personal' && item.id === 'journal' ? 'Track your progress' :
                           userType === 'entrepreneur' && item.id === 'lean' ? 'Validate your startup' :
                           userType === 'entrepreneur' && item.id === 'mvp' ? 'Plan your launch' :
                           'Click to open'}
                        </p>

                        {/* Hover glow effect */}
                        {hoveredCard === item.id && (
                          <motion.div
                            className="absolute inset-0 rounded-2xl"
                            style={{
                              background: 'radial-gradient(circle at center, rgba(0, 122, 255, 0.1) 0%, transparent 70%)',
                              pointerEvents: 'none',
                            }}
                            initial={{ opacity: 0 }}
                            animate={{ opacity: 1 }}
                          />
                        )}

                        {/* Arrow indicator */}
                        <motion.div
                          className="absolute top-8 right-8 text-white/20"
                          animate={{
                            x: hoveredCard === item.id ? 5 : 0,
                            opacity: hoveredCard === item.id ? 1 : 0.5,
                          }}
                        >
                          <svg className="w-5 h-5" fill="none" viewBox="0 0 24 24">
                            <path stroke="currentColor" strokeWidth={1.5} strokeLinecap="round" d="M9 5l7 7-7 7"/>
                          </svg>
                        </motion.div>
                      </div>
                    </motion.button>
                  ))}
                </motion.div>

                {/* Premium Progress Section */}
                <motion.div
                  className="rounded-2xl p-8"
                  style={{
                    background: 'rgba(255, 255, 255, 0.03)',
                    backdropFilter: 'blur(20px)',
                    border: '1px solid rgba(255, 255, 255, 0.08)',
                  }}
                  initial={{ opacity: 0, y: 20 }}
                  animate={{ opacity: 1, y: 0 }}
                  transition={{ delay: 0.6 }}
                >
                  <h3 className="text-xl font-semibold mb-6">Project Analytics</h3>

                  {/* Advanced progress visualization */}
                  <div className="space-y-6">
                    {/* Main progress bar */}
                    <div>
                      <div className="flex justify-between mb-3">
                        <span className="text-sm text-white/60">Overall Completion</span>
                        <span className="text-sm font-medium text-white">{progress}%</span>
                      </div>
                      <div className="relative h-3 bg-white/10 rounded-full overflow-hidden">
                        <motion.div
                          className="absolute inset-y-0 left-0"
                          style={{
                            background: 'linear-gradient(90deg, #007AFF 0%, #0051D5 100%)',
                            boxShadow: '0 0 20px rgba(0, 122, 255, 0.5)',
                          }}
                          initial={{ width: 0 }}
                          animate={{ width: `${progress}%` }}
                          transition={{ duration: 1.5, ease: 'easeOut' }}
                        />
                      </div>
                    </div>

                    {/* Metric cards */}
                    <div className="grid grid-cols-2 md:grid-cols-4 gap-6">
                      {[
                        {
                          label: 'Canvas',
                          value: Object.values(workspace.bmcData?.sections || {}).filter(s => s && typeof s === 'string' && s.trim()).length,
                          total: 9,
                          color: 'blue'
                        },
                        {
                          label: 'Journal',
                          value: workspace.journal?.length || 0,
                          trend: '+2',
                          color: 'purple'
                        },
                        {
                          label: 'Pivots',
                          value: workspace.pivots?.length || 0,
                          trend: '0',
                          color: 'green'
                        },
                        {
                          label: 'Active Days',
                          value: workspace.createdAt ? Math.floor((Date.now() - new Date(workspace.createdAt).getTime()) / (1000 * 60 * 60 * 24)) : 0,
                          trend: 'Live',
                          color: 'orange'
                        },
                      ].map((metric, index) => (
                        <motion.div
                          key={metric.label}
                          initial={{ opacity: 0, scale: 0.9 }}
                          animate={{ opacity: 1, scale: 1 }}
                          transition={{ delay: 0.7 + index * 0.1 }}
                          className="relative"
                        >
                          <div
                            className="p-4 rounded-xl"
                            style={{
                              background: 'rgba(255, 255, 255, 0.02)',
                              border: '1px solid rgba(255, 255, 255, 0.06)',
                            }}
                          >
                            <div className="flex justify-between items-start mb-2">
                              <span className="text-xs text-white/40">{metric.label}</span>
                              {metric.trend && (
                                <span className={`text-xs ${metric.trend === 'Live' ? 'text-green-400' : 'text-white/60'}`}>
                                  {metric.trend}
                                </span>
                              )}
                            </div>
                            <div className="text-3xl font-bold text-white">
                              {metric.value}
                              {metric.total && (
                                <span className="text-lg text-white/40">/{metric.total}</span>
                              )}
                            </div>
                          </div>
                        </motion.div>
                      ))}
                    </div>
                  </div>
                </motion.div>
              </motion.div>
            )}

            {/* Other views with premium transitions */}
            {activeView === 'bmc' && (
              <motion.div
                key="bmc"
                initial={{ opacity: 0, x: 100 }}
                animate={{ opacity: 1, x: 0 }}
                exit={{ opacity: 0, x: -100 }}
                transition={{ type: 'spring' as const, stiffness: 100, damping: 20 }}
                className="h-full"
              >
                <BusinessModelCanvas
                  projectCode={workspace.code}
                  initialData={workspace.bmcData}
                  onStateChange={(newState) => {
                    const updatedWorkspace = {
                      ...workspace,
                      bmcData: newState
                    };
                    updateWorkspace(updatedWorkspace);
                  }}
                  workspaceContext={workspace}
                />
              </motion.div>
            )}

            {activeView === 'lean' && (
              <motion.div
                key="lean"
                initial={{ opacity: 0, x: 100 }}
                animate={{ opacity: 1, x: 0 }}
                exit={{ opacity: 0, x: -100 }}
                transition={{ type: 'spring' as const, stiffness: 100, damping: 20 }}
                className="h-full"
              >
                <LeanCanvas
                  projectCode={workspace.code}
                  onStateChange={(newState: any) => {
                    const updatedWorkspace = {
                      ...workspace,
                      leanCanvasData: newState
                    };
                    updateWorkspace(updatedWorkspace);
                  }}
                />
              </motion.div>
            )}

            {activeView === 'mvp' && (
              <motion.div
                key="mvp"
                initial={{ opacity: 0, x: 100 }}
                animate={{ opacity: 1, x: 0 }}
                exit={{ opacity: 0, x: -100 }}
                transition={{ type: 'spring' as const, stiffness: 100, damping: 20 }}
                className="h-full"
              >
                <MVPPlanner
                  projectCode={workspace.code}
                  onStateChange={(newState: any) => {
                    const updatedWorkspace = {
                      ...workspace,
                      mvpPlan: newState
                    };
                    updateWorkspace(updatedWorkspace);
                  }}
                />
              </motion.div>
            )}

            {activeView === 'journal' && (
              <motion.div
                key="journal"
                initial={{ opacity: 0, x: 100 }}
                animate={{ opacity: 1, x: 0 }}
                exit={{ opacity: 0, x: -100 }}
                transition={{ type: 'spring' as const, stiffness: 100, damping: 20 }}
                className="h-full"
              >
                <ProjectJournal
                  projectCode={workspace.code}
                  entries={workspace.journal || []}
                  onAddEntry={(content) => {
                    const updatedWorkspace = {
                      ...workspace,
                      journal: [
                        ...(workspace.journal || []),
                        {
                          id: `journal-${Date.now()}`,
                          content,
                          timestamp: new Date().toISOString(),
                        }
                      ]
                    };
                    updateWorkspace(updatedWorkspace);
                  }}
                  onUpdateEntry={(id: string, content: string) => {
                    const updatedWorkspace = {
                      ...workspace,
                      journal: (workspace.journal || []).map((entry: any) =>
                        entry.id === id ? { ...entry, content } : entry
                      )
                    };
                    updateWorkspace(updatedWorkspace);
                  }}
                  onDeleteEntry={(id: string) => {
                    const updatedWorkspace = {
                      ...workspace,
                      journal: (workspace.journal || []).filter((entry: any) => entry.id !== id)
                    };
                    updateWorkspace(updatedWorkspace);
                  }}
                />
              </motion.div>
            )}
          </AnimatePresence>
        </div>
      </div>

      {/* Command Palette */}
      <AnimatePresence>
        {commandPaletteOpen && (
          <>
            <motion.div
              className="fixed inset-0 bg-black/80 backdrop-blur-sm z-[100]"
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
              onClick={() => setCommandPaletteOpen(false)}
            />
            <motion.div
              className="fixed top-1/2 left-1/2 -translate-x-1/2 -translate-y-1/2 w-full max-w-2xl z-[101]"
              initial={{ opacity: 0, scale: 0.95 }}
              animate={{ opacity: 1, scale: 1 }}
              exit={{ opacity: 0, scale: 0.95 }}
            >
              <div
                className="rounded-2xl overflow-hidden"
                style={{
                  background: 'rgba(15, 15, 15, 0.95)',
                  backdropFilter: 'blur(40px)',
                  border: '1px solid rgba(255, 255, 255, 0.1)',
                  boxShadow: '0 20px 60px rgba(0, 0, 0, 0.8)',
                }}
              >
                <div className="p-4 border-b border-white/10">
                  <input
                    type="text"
                    value={commandSearch}
                    onChange={(e) => setCommandSearch(e.target.value)}
                    placeholder="Type a command or search..."
                    className="w-full bg-transparent text-white placeholder-white/40 outline-none"
                    autoFocus
                    onKeyDown={(e) => {
                      if (e.key === 'Escape') {
                        setCommandPaletteOpen(false);
                        setCommandSearch('');
                      } else if (e.key === 'Enter' && filteredNavigation.length > 0) {
                        setActiveView(filteredNavigation[0].id);
                        setCommandPaletteOpen(false);
                        setCommandSearch('');
                      }
                    }}
                  />
                </div>
                <div className="p-2 max-h-96 overflow-y-auto">
                  {filteredNavigation.length === 0 ? (
                    <div className="px-3 py-8 text-center text-white/40">
                      <svg className="w-8 h-8 mx-auto mb-2" fill="none" viewBox="0 0 24 24">
                        <path stroke="currentColor" strokeWidth={1.5} strokeLinecap="round" d="M21 21l-6-6m2-5a7 7 0 11-14 0 7 7 0 0114 0z"/>
                      </svg>
                      No commands found for "{commandSearch}"
                    </div>
                  ) : (
                    filteredNavigation.map((item) => (
                    <button
                      key={item.id}
                      onClick={() => {
                        setActiveView(item.id);
                        setCommandPaletteOpen(false);
                        setCommandSearch('');
                      }}
                      className="w-full flex items-center gap-3 px-3 py-2 hover:bg-white/5 rounded-lg transition-colors"
                    >
                      <div className="text-white/60">{item.icon}</div>
                      <span className="flex-1 text-left text-sm text-white">{item.label}</span>
                      <kbd className="text-xs text-white/40">{item.shortcut}</kbd>
                    </button>
                  )))}
                </div>
              </div>
            </motion.div>
          </>
        )}
      </AnimatePresence>

      {/* Public Project Dashboard Modal */}
      {showPublicDashboard && workspace.isPublic && (
        <PublicProjectValue
          workspace={workspace as any}
          onClose={() => setShowPublicDashboard(false)}
        />
      )}

      <style>{`
        @keyframes gradient {
          0%, 100% { transform: rotate(0deg) scale(1); }
          50% { transform: rotate(180deg) scale(1.1); }
        }
        .animate-gradient {
          animation: gradient 20s ease infinite;
        }
      `}</style>
    </div>
  );
}