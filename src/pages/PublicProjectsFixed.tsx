/**
 * Public Projects Page - Fixed with inline styles
 */

import { useState, useEffect } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import { useNavigate } from 'react-router-dom';
import { Workspace } from '../types';
import { ProjectService } from '../services/projectService';
import { CommunityService, ProjectStats } from '../services/communityService';
import { logger } from '../utils/logger';
import { formatRelativeTime } from '../lib/utils';

// Project stages for filtering
const PROJECT_STAGES = [
  { id: 'all', name: 'All Stages', color: '#737373' },
  { id: 'idea', name: 'Ideation', color: '#737373' },
  { id: 'research', name: 'Research', color: '#f5a623' },
  { id: 'planning', name: 'Planning', color: '#0070f3' },
  { id: 'validation', name: 'Validation', color: '#8b5cf6' },
  { id: 'building', name: 'Building', color: '#ff6b35' },
  { id: 'testing', name: 'Testing', color: '#7c3aed' },
  { id: 'finalizing', name: 'Finalizing', color: '#10b981' },
  { id: 'launching', name: 'Launching', color: '#00d924' },
  { id: 'completed', name: 'Completed', color: '#06b6d4' },
  { id: 'scaling', name: 'Scaling', color: '#ee0a24' }
];

// Industry categories
const CATEGORIES = [
  { id: 'all', name: 'All Industries', icon: '🌍', description: 'All project categories' },
  { id: 'tech', name: 'Technology', icon: '💻', description: 'Software, AI, Hardware' },
  { id: 'health', name: 'Healthcare', icon: '🏥', description: 'Medical, Wellness, Biotech' },
  { id: 'education', name: 'Education', icon: '🎓', description: 'EdTech, Learning, Training' },
  { id: 'sustainability', name: 'Sustainability', icon: '🌱', description: 'Green Tech, Environment' },
  { id: 'retail', name: 'Retail & Commerce', icon: '🛍️', description: 'E-commerce, Marketplace' },
  { id: 'social', name: 'Social Impact', icon: '🤝', description: 'Non-profit, Community' },
  { id: 'finance', name: 'Finance', icon: '💰', description: 'FinTech, Banking, Crypto' },
  { id: 'food', name: 'Food & Beverage', icon: '🍽️', description: 'Restaurants, CPG, AgTech' },
  { id: 'entertainment', name: 'Entertainment', icon: '🎮', description: 'Gaming, Media, Sports' }
];

// Sort options
const SORT_OPTIONS = [
  { id: 'recent', name: 'Most Recent', icon: '🕐' },
  { id: 'popular', name: 'Most Popular', icon: '🔥' },
  { id: 'progress', name: 'Most Complete', icon: '📊' },
  { id: 'pivots', name: 'Most Pivots', icon: '🔄' },
  { id: 'active', name: 'Recently Active', icon: '⚡' }
];

const PublicProjectsFixed = () => {
  const navigate = useNavigate();
  const [projects, setProjects] = useState<Workspace[]>([]);
  const [filteredProjects, setFilteredProjects] = useState<Workspace[]>([]);
  const [projectStats, setProjectStats] = useState<Record<string, ProjectStats>>({});
  const [loading, setLoading] = useState(true);

  // Search and filter states
  const [searchQuery, setSearchQuery] = useState('');
  const [selectedCategory, setSelectedCategory] = useState('all');
  const [selectedStage, setSelectedStage] = useState('all');
  const [sortBy, setSortBy] = useState('recent');
  const [viewMode, setViewMode] = useState<'grid' | 'list'>('grid');

  // UI states
  const [showFilters, setShowFilters] = useState(false);
  // const [featuredProject, setFeaturedProject] = useState<Workspace | null>(null);

  useEffect(() => {
    loadPublicProjects();
  }, []);

  useEffect(() => {
    filterAndSortProjects();
  }, [projects, searchQuery, selectedCategory, selectedStage, sortBy]);

  const loadPublicProjects = async () => {
    try {
      setLoading(true);
      const publicProjects = ProjectService.getPublicProjects();
      setProjects(publicProjects);

      // Load stats for all projects
      const stats: Record<string, ProjectStats> = {};
      publicProjects.forEach(project => {
        stats[project.code] = CommunityService.getProjectStats(project.code);
        CommunityService.recordProjectView(project.code);
      });
      setProjectStats(stats);

      // Set a featured project (most complete or most recent)
      if (publicProjects.length > 0) {
        // const featured = publicProjects.reduce((best, current) => {
        //   const bestProgress = getProjectProgress(best);
        //   const currentProgress = getProjectProgress(current);
        //   return currentProgress > bestProgress ? current : best;
        // });
        // setFeaturedProject(featured);
      }
    } catch (error) {
      logger.error('Error loading public projects:', error);
    } finally {
      setLoading(false);
    }
  };

  const filterAndSortProjects = () => {
    let filtered = [...projects];

    // Apply search filter
    if (searchQuery.trim()) {
      const query = searchQuery.toLowerCase();
      filtered = filtered.filter(p =>
        p.projectName?.toLowerCase().includes(query) ||
        p.description?.toLowerCase().includes(query) ||
        p.bmcData?.valuePropositions?.toLowerCase().includes(query) ||
        p.bmcData?.customerSegments?.toLowerCase().includes(query)
      );
    }

    // Apply category filter
    if (selectedCategory !== 'all') {
      filtered = filtered.filter(p => p.category === selectedCategory);
    }

    // Apply stage filter
    if (selectedStage !== 'all') {
      filtered = filtered.filter(p => getProjectStage(p) === selectedStage);
    }

    // Sort projects
    filtered.sort((a, b) => {
      switch (sortBy) {
        case 'recent':
          return new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime();
        case 'popular':
          return (projectStats[b.code]?.views || 0) - (projectStats[a.code]?.views || 0);
        case 'progress':
          return getProjectProgress(b) - getProjectProgress(a);
        case 'pivots':
          return b.pivots.length - a.pivots.length;
        case 'active':
          return new Date(b.lastModified).getTime() - new Date(a.lastModified).getTime();
        default:
          return 0;
      }
    });

    setFilteredProjects(filtered);
  };

  const getProjectProgress = (workspace: Workspace): number => {
    const fields = Object.values(workspace.bmcData || {});
    const filledFields = fields.filter(f => f && String(f).trim().length > 0).length;
    return Math.round((filledFields / 9) * 100);
  };

  const getProjectStage = (workspace: Workspace): string => {
    // Determine stage based on progress and other factors
    const progress = getProjectProgress(workspace);
    const hasPivots = workspace.pivots.length > 0;
    const hasDocuments = workspace.documents?.length > 0;

    // First check: 100% completion
    if (progress === 100) {
      if (hasPivots && hasDocuments) return 'scaling';
      if (hasPivots) return 'launching';
      if (hasDocuments) return 'finalizing';
      return 'completed';
    }

    // 90-99%: launching or finalizing
    if (progress >= 90) {
      return workspace.isPublic ? 'launching' : 'finalizing';
    }

    // 80-89%: building
    if (progress >= 80) {
      return 'building';
    }

    // 60-79%: testing or validation
    if (progress >= 60) {
      return hasPivots ? 'testing' : 'validation';
    }

    // 40-59%: planning
    if (progress >= 40) {
      return 'planning';
    }

    // 20-39%: research (consider documents)
    if (progress >= 20) {
      return hasDocuments ? 'planning' : 'research';
    }

    // < 20%: idea stage
    return 'idea';
  };

  const getStageColor = (stage: string): string => {
    return PROJECT_STAGES.find(s => s.id === stage)?.color || '#737373';
  };

  const handleProjectClick = (project: Workspace) => {
    // Determine if project should use showcase or canvas view
    const isEstablished = (project.githubStats?.stars || 0) > 10 || project.publicLink;
    if (isEstablished) {
      navigate(`/showcase/${project.code}`);
    } else {
      navigate(`/workspace/${project.code}`);
    }
  };

  if (loading) {
    return (
      <div style={{
        minHeight: '100vh',
        backgroundColor: '#000',
        display: 'flex',
        alignItems: 'center',
        justifyContent: 'center'
      }}>
        <div style={{ textAlign: 'center' }}>
          <div style={{
            width: '48px',
            height: '48px',
            border: '3px solid rgba(59, 130, 246, 0.1)',
            borderTop: '3px solid #3b82f6',
            borderRadius: '50%',
            animation: 'spin 1s linear infinite',
            margin: '0 auto 16px'
          }}></div>
          <p style={{ color: '#9ca3af' }}>Loading projects...</p>
        </div>
        <style>{`
          @keyframes spin {
            0% { transform: rotate(0deg); }
            100% { transform: rotate(360deg); }
          }
        `}</style>
      </div>
    );
  }

  return (
    <div style={{
      minHeight: '100vh',
      backgroundColor: '#000',
      color: '#fff'
    }}>
      {/* Navigation - Buffalo Themed */}
      <nav style={{
        position: 'fixed',
        top: 0,
        left: 0,
        right: 0,
        backgroundColor: 'rgba(0, 0, 0, 0.9)',
        backdropFilter: 'blur(12px)',
        borderBottom: '1px solid rgba(255, 255, 255, 0.1)',
        zIndex: 50
      }}>
        <div style={{
          maxWidth: '72rem',
          margin: '0 auto',
          padding: '0 1.5rem',
          height: '4rem',
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'space-between'
        }}>
          {/* Logo */}
          <div
            onClick={() => navigate('/')}
            style={{
              display: 'flex',
              alignItems: 'center',
              gap: '12px',
              cursor: 'pointer'
            }}
          >
            <div style={{
              width: '40px',
              height: '40px',
              backgroundColor: '#3b82f6',
              borderRadius: '8px',
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'center',
              fontSize: '20px',
              fontWeight: 'bold',
              color: '#fff'
            }}>
              B
            </div>
            <span style={{
              fontSize: '18px',
              fontWeight: '600',
              color: '#fff'
            }}>Buffalo Projects</span>
          </div>

          {/* Desktop Navigation */}
          <div style={{
            display: 'flex',
            alignItems: 'center',
            gap: '32px'
          }}>
            <nav style={{
              display: 'flex',
              alignItems: 'center',
              gap: '24px'
            }}>
              <button
                onClick={() => navigate('/projects')}
                style={{
                  color: '#fff',
                  fontSize: '14px',
                  fontWeight: '500',
                  background: 'none',
                  border: 'none',
                  borderBottom: '2px solid #f97316',
                  paddingBottom: '2px',
                  cursor: 'pointer'
                }}
              >
                Projects
              </button>
              <button
                onClick={() => navigate('/resources')}
                style={{
                  color: 'rgba(255, 255, 255, 0.8)',
                  fontSize: '14px',
                  fontWeight: '500',
                  background: 'none',
                  border: 'none',
                  cursor: 'pointer',
                  transition: 'color 0.2s'
                }}
                onMouseOver={(e) => (e.target as HTMLButtonElement).style.color = '#fff'}
                onMouseOut={(e) => (e.target as HTMLButtonElement).style.color = 'rgba(255, 255, 255, 0.8)'}
              >
                Resources
              </button>
              <button
                onClick={() => navigate('/about')}
                style={{
                  color: 'rgba(255, 255, 255, 0.8)',
                  fontSize: '14px',
                  fontWeight: '500',
                  background: 'none',
                  border: 'none',
                  cursor: 'pointer',
                  transition: 'color 0.2s'
                }}
                onMouseOver={(e) => (e.target as HTMLButtonElement).style.color = '#fff'}
                onMouseOut={(e) => (e.target as HTMLButtonElement).style.color = 'rgba(255, 255, 255, 0.8)'}
              >
                About
              </button>
            </nav>
            <div style={{
              display: 'flex',
              alignItems: 'center',
              gap: '12px'
            }}>
              <button
                onClick={() => navigate('/signin')}
                style={{
                  padding: '8px 16px',
                  color: 'rgba(255, 255, 255, 0.8)',
                  fontSize: '14px',
                  fontWeight: '500',
                  background: 'none',
                  border: 'none',
                  cursor: 'pointer',
                  transition: 'color 0.2s'
                }}
                onMouseOver={(e) => (e.target as HTMLButtonElement).style.color = '#fff'}
                onMouseOut={(e) => (e.target as HTMLButtonElement).style.color = 'rgba(255, 255, 255, 0.8)'}
              >
                Sign In
              </button>
              <button
                onClick={() => navigate('/create')}
                style={{
                  padding: '8px 16px',
                  backgroundColor: '#3b82f6',
                  color: '#fff',
                  border: 'none',
                  borderRadius: '8px',
                  fontSize: '14px',
                  fontWeight: '500',
                  cursor: 'pointer',
                  transition: 'background-color 0.2s'
                }}
                onMouseOver={(e) => (e.target as HTMLButtonElement).style.backgroundColor = '#2563eb'}
                onMouseOut={(e) => (e.target as HTMLButtonElement).style.backgroundColor = '#3b82f6'}
              >
                Start Free
              </button>
            </div>
          </div>
        </div>
      </nav>

      {/* Page Header - Buffalo Themed */}
      <section style={{
        paddingTop: '90px',
        paddingBottom: '40px',
        backgroundColor: '#000',
        borderBottom: '1px solid rgba(255, 255, 255, 0.1)',
        position: 'relative',
        overflow: 'hidden'
      }}>
        {/* Background Elements */}
        <div style={{
          position: 'absolute',
          inset: 0
        }}>
          <div style={{
            position: 'absolute',
            top: '20px',
            right: '40px',
            width: '200px',
            height: '200px',
            background: 'linear-gradient(135deg, rgba(249, 115, 22, 0.2), rgba(239, 68, 68, 0.2))',
            borderRadius: '50%',
            filter: 'blur(40px)',
            animation: 'pulse 2s infinite'
          }}></div>
          <div style={{
            position: 'absolute',
            bottom: '20px',
            left: '40px',
            width: '160px',
            height: '160px',
            background: 'linear-gradient(135deg, rgba(59, 130, 246, 0.2), rgba(6, 182, 212, 0.2))',
            borderRadius: '50%',
            filter: 'blur(40px)',
            animation: 'pulse 2s infinite',
            animationDelay: '1s'
          }}></div>
        </div>

        <div style={{
          maxWidth: '1200px',
          margin: '0 auto',
          padding: '0 24px',
          textAlign: 'center',
          position: 'relative',
          zIndex: 10
        }}>
          {/* Buffalo Badge */}
          <div style={{
            display: 'inline-flex',
            alignItems: 'center',
            gap: '8px',
            padding: '8px 16px',
            background: 'linear-gradient(90deg, rgba(249, 115, 22, 0.2), rgba(239, 68, 68, 0.2))',
            borderRadius: '9999px',
            border: '1px solid rgba(249, 115, 22, 0.3)',
            marginBottom: '24px'
          }}>
            <span style={{ fontSize: '20px' }}>🦬</span>
            <span style={{
              fontSize: '14px',
              fontWeight: '500',
              color: '#fed7aa'
            }}>Buffalo Built</span>
          </div>

          <h1 style={{
            fontSize: '40px',
            fontWeight: 'bold',
            color: '#fff',
            marginBottom: '16px',
            lineHeight: '1.1'
          }}>
            Buffalo's <span style={{
              background: 'linear-gradient(90deg, #f97316, #ef4444, #3b82f6)',
              WebkitBackgroundClip: 'text',
              WebkitTextFillColor: 'transparent',
              backgroundClip: 'text'
            }}>Innovation Gallery</span>
          </h1>

          <p style={{
            color: '#d1d5db',
            fontSize: '18px',
            marginBottom: '24px',
            maxWidth: '600px',
            margin: '0 auto 24px'
          }}>
            Discover ventures from entrepreneurs who know that the best ideas don't always come from Silicon Valley—sometimes they come from the 716.
          </p>

          {/* Stats Bar */}
          <div style={{
            display: 'flex',
            justifyContent: 'center',
            gap: '32px',
            flexWrap: 'wrap'
          }}>
            <div style={{ textAlign: 'center' }}>
              <div style={{
                fontSize: '24px',
                fontWeight: 'bold',
                color: '#3b82f6',
                marginBottom: '4px'
              }}>{filteredProjects.length}</div>
              <div style={{
                fontSize: '14px',
                color: '#6b7280'
              }}>Live Projects</div>
            </div>
            <div style={{ textAlign: 'center' }}>
              <div style={{
                fontSize: '24px',
                fontWeight: 'bold',
                color: '#f97316',
                marginBottom: '4px'
              }}>{new Set(projects.map(p => p.category)).size}</div>
              <div style={{
                fontSize: '14px',
                color: '#6b7280'
              }}>Industries</div>
            </div>
            <div style={{ textAlign: 'center' }}>
              <div style={{
                fontSize: '24px',
                fontWeight: 'bold',
                color: '#10b981',
                marginBottom: '4px'
              }}>∞</div>
              <div style={{
                fontSize: '14px',
                color: '#6b7280'
              }}>Buffalo Spirit</div>
            </div>
          </div>
        </div>
      </section>

      {/* Search and Filters Bar */}
      <div style={{
        backgroundColor: 'rgba(255, 255, 255, 0.05)',
        borderBottom: '1px solid rgba(255, 255, 255, 0.1)',
        position: 'sticky',
        top: '70px',
        zIndex: 30
      }}>
        <div style={{
          maxWidth: '1400px',
          margin: '0 auto',
          padding: '16px 24px'
        }}>
          <div style={{
            display: 'flex',
            flexDirection: 'column',
            gap: '16px'
          }}>
            {/* Search */}
            <div style={{ flex: 1 }}>
              <input
                type="text"
                placeholder="Search projects by name, description, or industry..."
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                style={{
                  width: '100%',
                  padding: '12px 16px',
                  backgroundColor: '#000',
                  border: '1px solid rgba(255, 255, 255, 0.2)',
                  borderRadius: '8px',
                  color: '#fff',
                  fontSize: '16px',
                  outline: 'none'
                }}
              />
            </div>

            {/* Filter Controls */}
            <div style={{
              display: 'flex',
              gap: '8px',
              flexWrap: 'wrap'
            }}>
              <button
                onClick={() => setShowFilters(!showFilters)}
                style={{
                  padding: '8px 16px',
                  borderRadius: '8px',
                  border: '1px solid rgba(255, 255, 255, 0.2)',
                  backgroundColor: showFilters ? '#3b82f6' : 'rgba(255, 255, 255, 0.05)',
                  color: showFilters ? '#fff' : '#9ca3af',
                  fontSize: '14px',
                  cursor: 'pointer'
                }}
              >
                🔽 Filters {(selectedCategory !== 'all' || selectedStage !== 'all') && '•'}
              </button>

              <select
                value={sortBy}
                onChange={(e) => setSortBy(e.target.value)}
                style={{
                  padding: '8px 16px',
                  backgroundColor: 'rgba(255, 255, 255, 0.05)',
                  border: '1px solid rgba(255, 255, 255, 0.2)',
                  borderRadius: '8px',
                  color: '#fff',
                  fontSize: '14px',
                  outline: 'none'
                }}
              >
                {SORT_OPTIONS.map(option => (
                  <option key={option.id} value={option.id} style={{ backgroundColor: '#000' }}>
                    {option.icon} {option.name}
                  </option>
                ))}
              </select>

              {/* View Mode Toggle */}
              <div style={{
                display: 'flex',
                backgroundColor: 'rgba(255, 255, 255, 0.05)',
                borderRadius: '8px',
                border: '1px solid rgba(255, 255, 255, 0.2)'
              }}>
                {(['grid', 'list'] as const).map(mode => (
                  <button
                    key={mode}
                    onClick={() => setViewMode(mode)}
                    style={{
                      padding: '8px 12px',
                      backgroundColor: viewMode === mode ? '#3b82f6' : 'transparent',
                      color: viewMode === mode ? '#fff' : '#9ca3af',
                      border: 'none',
                      borderRadius: mode === 'grid' ? '8px 0 0 8px' : '0 8px 8px 0',
                      cursor: 'pointer',
                      fontSize: '14px'
                    }}
                  >
                    {mode === 'grid' ? '⊞' : '☰'}
                  </button>
                ))}
              </div>
            </div>

            {/* Expanded Filters */}
            <AnimatePresence>
              {showFilters && (
                <motion.div
                  initial={{ height: 0, opacity: 0 }}
                  animate={{ height: 'auto', opacity: 1 }}
                  exit={{ height: 0, opacity: 0 }}
                  style={{ overflow: 'hidden' }}
                >
                  <div style={{
                    paddingTop: '16px',
                    display: 'flex',
                    flexDirection: 'column',
                    gap: '16px'
                  }}>
                    {/* Category Filter */}
                    <div>
                      <p style={{
                        fontSize: '14px',
                        color: '#9ca3af',
                        marginBottom: '8px'
                      }}>
                        Industry
                      </p>
                      <div style={{
                        display: 'flex',
                        flexWrap: 'wrap',
                        gap: '8px'
                      }}>
                        {CATEGORIES.map(cat => (
                          <button
                            key={cat.id}
                            onClick={() => setSelectedCategory(cat.id)}
                            style={{
                              padding: '6px 12px',
                              borderRadius: '6px',
                              fontSize: '12px',
                              backgroundColor: selectedCategory === cat.id ? '#3b82f6' : 'rgba(255, 255, 255, 0.05)',
                              color: selectedCategory === cat.id ? '#fff' : '#9ca3af',
                              border: '1px solid rgba(255, 255, 255, 0.1)',
                              cursor: 'pointer'
                            }}
                          >
                            {cat.icon} {cat.name}
                          </button>
                        ))}
                      </div>
                    </div>

                    {/* Stage Filter */}
                    <div>
                      <p style={{
                        fontSize: '14px',
                        color: '#9ca3af',
                        marginBottom: '8px'
                      }}>
                        Project Stage
                      </p>
                      <div style={{
                        display: 'flex',
                        flexWrap: 'wrap',
                        gap: '8px'
                      }}>
                        {PROJECT_STAGES.map(stage => (
                          <button
                            key={stage.id}
                            onClick={() => setSelectedStage(stage.id)}
                            style={{
                              padding: '6px 12px',
                              borderRadius: '6px',
                              fontSize: '12px',
                              backgroundColor: selectedStage === stage.id ? stage.color : 'rgba(255, 255, 255, 0.05)',
                              color: selectedStage === stage.id ? '#fff' : '#9ca3af',
                              border: `1px solid ${stage.color}`,
                              cursor: 'pointer'
                            }}
                          >
                            {stage.name}
                          </button>
                        ))}
                      </div>
                    </div>
                  </div>
                </motion.div>
              )}
            </AnimatePresence>
          </div>
        </div>
      </div>

      {/* Stats Bar */}
      <div style={{
        backgroundColor: 'rgba(255, 255, 255, 0.02)',
        borderBottom: '1px solid rgba(255, 255, 255, 0.1)'
      }}>
        <div style={{
          maxWidth: '1400px',
          margin: '0 auto',
          padding: '12px 24px'
        }}>
          <div style={{
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'space-between',
            fontSize: '14px'
          }}>
            <div style={{
              display: 'flex',
              alignItems: 'center',
              gap: '24px'
            }}>
              <span style={{ color: '#9ca3af' }}>
                <span style={{ color: '#fff', fontWeight: '600' }}>{filteredProjects.length}</span> projects found
              </span>
              <span style={{ color: '#9ca3af' }}>
                <span style={{ color: '#fff', fontWeight: '600' }}>{projects.filter(p => getProjectStage(p) === 'launching').length}</span> launching
              </span>
              <span style={{ color: '#9ca3af' }}>
                <span style={{ color: '#fff', fontWeight: '600' }}>{projects.reduce((sum, p) => sum + p.pivots.length, 0)}</span> total pivots
              </span>
            </div>
            <div style={{
              display: 'flex',
              alignItems: 'center',
              gap: '8px'
            }}>
              <div style={{
                width: '8px',
                height: '8px',
                backgroundColor: '#10b981',
                borderRadius: '50%',
                animation: 'pulse 2s infinite'
              }}></div>
              <span style={{ color: '#9ca3af' }}>Live updates</span>
            </div>
          </div>
        </div>
      </div>

      {/* Main Content */}
      <div style={{
        maxWidth: '1400px',
        margin: '0 auto',
        padding: '32px 24px'
      }}>
        {/* Project Grid/List */}
        <AnimatePresence mode="wait">
          {viewMode === 'grid' && (
            <motion.div
              key="grid"
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
              style={{
                display: 'grid',
                gridTemplateColumns: 'repeat(auto-fit, minmax(350px, 1fr))',
                gap: '24px'
              }}
            >
              {filteredProjects.map((project, index) => (
                <motion.div
                  key={project.code}
                  initial={{ opacity: 0, y: 20 }}
                  animate={{ opacity: 1, y: 0 }}
                  transition={{ delay: index * 0.05 }}
                  style={{
                    backgroundColor: 'rgba(255, 255, 255, 0.05)',
                    border: '1px solid rgba(255, 255, 255, 0.1)',
                    borderRadius: '12px',
                    padding: '24px',
                    cursor: 'pointer',
                    transition: 'all 0.2s'
                  }}
                  onClick={() => handleProjectClick(project)}
                  onMouseEnter={(e) => {
                    e.currentTarget.style.borderColor = 'rgba(255, 255, 255, 0.3)';
                    e.currentTarget.style.transform = 'scale(1.02)';
                  }}
                  onMouseLeave={(e) => {
                    e.currentTarget.style.borderColor = 'rgba(255, 255, 255, 0.1)';
                    e.currentTarget.style.transform = 'scale(1)';
                  }}
                >
                  <div style={{
                    display: 'flex',
                    flexDirection: 'column',
                    height: '100%'
                  }}>
                    {/* Header */}
                    <div style={{
                      display: 'flex',
                      alignItems: 'flex-start',
                      justifyContent: 'space-between',
                      marginBottom: '12px'
                    }}>
                      <div style={{
                        display: 'flex',
                        alignItems: 'center',
                        gap: '8px'
                      }}>
                        <div
                          style={{
                            width: '8px',
                            height: '8px',
                            borderRadius: '50%',
                            backgroundColor: getStageColor(getProjectStage(project))
                          }}
                        />
                        <span style={{
                          fontSize: '12px',
                          color: '#9ca3af',
                          textTransform: 'uppercase',
                          letterSpacing: '0.05em'
                        }}>
                          {getProjectStage(project)}
                        </span>
                      </div>
                      <span style={{
                        fontSize: '12px',
                        color: '#6b7280',
                        fontFamily: 'monospace'
                      }}>
                        {project.code}
                      </span>
                    </div>

                    {/* Content */}
                    <h3 style={{
                      fontSize: '18px',
                      fontWeight: '600',
                      color: '#fff',
                      marginBottom: '8px',
                      lineHeight: '1.3'
                    }}>
                      {project.projectName || 'Untitled Project'}
                    </h3>
                    <p style={{
                      color: '#9ca3af',
                      fontSize: '14px',
                      marginBottom: '16px',
                      lineHeight: '1.4',
                      flex: 1
                    }}>
                      {project.description || 'No description available'}
                    </p>

                    {/* Progress Bar */}
                    <div style={{ marginBottom: '16px' }}>
                      <div style={{
                        display: 'flex',
                        alignItems: 'center',
                        justifyContent: 'space-between',
                        fontSize: '12px',
                        marginBottom: '4px'
                      }}>
                        <span style={{ color: '#9ca3af' }}>Progress</span>
                        <span style={{ color: '#9ca3af' }}>{getProjectProgress(project)}%</span>
                      </div>
                      <div style={{
                        height: '6px',
                        backgroundColor: 'rgba(255, 255, 255, 0.1)',
                        borderRadius: '3px',
                        overflow: 'hidden'
                      }}>
                        <div
                          style={{
                            height: '100%',
                            background: 'linear-gradient(to right, #3b82f6, #7c3aed)',
                            width: `${getProjectProgress(project)}%`,
                            transition: 'width 0.5s'
                          }}
                        />
                      </div>
                    </div>

                    {/* Stats */}
                    <div style={{
                      display: 'flex',
                      alignItems: 'center',
                      justifyContent: 'space-between',
                      fontSize: '12px',
                      color: '#9ca3af'
                    }}>
                      <div style={{
                        display: 'flex',
                        alignItems: 'center',
                        gap: '12px'
                      }}>
                        <span>👁 {projectStats[project.code]?.views || 0}</span>
                        <span>🔄 {project.pivots.length}</span>
                      </div>
                      <span>{formatRelativeTime(project.lastModified)}</span>
                    </div>
                  </div>
                </motion.div>
              ))}
            </motion.div>
          )}

          {viewMode === 'list' && (
            <motion.div
              key="list"
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
              style={{
                display: 'flex',
                flexDirection: 'column',
                gap: '16px'
              }}
            >
              {filteredProjects.map((project, index) => (
                <motion.div
                  key={project.code}
                  initial={{ opacity: 0, x: -20 }}
                  animate={{ opacity: 1, x: 0 }}
                  transition={{ delay: index * 0.05 }}
                  style={{
                    backgroundColor: 'rgba(255, 255, 255, 0.05)',
                    border: '1px solid rgba(255, 255, 255, 0.1)',
                    borderRadius: '12px',
                    padding: '24px',
                    cursor: 'pointer',
                    transition: 'all 0.2s'
                  }}
                  onClick={() => handleProjectClick(project)}
                  onMouseEnter={(e) => {
                    e.currentTarget.style.borderColor = 'rgba(255, 255, 255, 0.3)';
                  }}
                  onMouseLeave={(e) => {
                    e.currentTarget.style.borderColor = 'rgba(255, 255, 255, 0.1)';
                  }}
                >
                  <div style={{
                    display: 'flex',
                    alignItems: 'center',
                    justifyContent: 'space-between'
                  }}>
                    <div style={{ flex: 1 }}>
                      <div style={{
                        display: 'flex',
                        alignItems: 'center',
                        gap: '12px',
                        marginBottom: '8px'
                      }}>
                        <div
                          style={{
                            width: '12px',
                            height: '12px',
                            borderRadius: '50%',
                            backgroundColor: getStageColor(getProjectStage(project))
                          }}
                        />
                        <h3 style={{
                          fontSize: '18px',
                          fontWeight: '600',
                          color: '#fff',
                          margin: 0
                        }}>
                          {project.projectName || 'Untitled Project'}
                        </h3>
                        <span style={{
                          fontSize: '12px',
                          color: '#9ca3af',
                          textTransform: 'uppercase',
                          letterSpacing: '0.05em'
                        }}>
                          {getProjectStage(project)}
                        </span>
                      </div>
                      <p style={{
                        color: '#9ca3af',
                        marginBottom: '12px',
                        lineHeight: '1.4'
                      }}>
                        {project.description || 'No description available'}
                      </p>

                      {/* Value Prop Preview */}
                      {project.bmcData?.valuePropositions && (
                        <p style={{
                          fontSize: '14px',
                          color: '#9ca3af',
                          marginBottom: '12px',
                          fontStyle: 'italic'
                        }}>
                          "{project.bmcData.valuePropositions}"
                        </p>
                      )}

                      <div style={{
                        display: 'flex',
                        alignItems: 'center',
                        gap: '24px',
                        fontSize: '14px',
                        color: '#9ca3af'
                      }}>
                        <span>📊 {getProjectProgress(project)}% complete</span>
                        <span>👁 {projectStats[project.code]?.views || 0} views</span>
                        <span>🔄 {project.pivots.length} pivots</span>
                        <span>📅 {formatRelativeTime(project.lastModified)}</span>
                        <span style={{
                          fontFamily: 'monospace',
                          fontSize: '12px'
                        }}>
                          {project.code}
                        </span>
                      </div>
                    </div>

                    {/* Action Button */}
                    <div style={{ marginLeft: '24px' }}>
                      <button
                        style={{
                          padding: '8px 16px',
                          backgroundColor: 'transparent',
                          color: '#9ca3af',
                          border: '1px solid rgba(255, 255, 255, 0.2)',
                          borderRadius: '6px',
                          fontSize: '14px',
                          cursor: 'pointer'
                        }}
                        onClick={(e) => {
                          e.stopPropagation();
                          handleProjectClick(project);
                        }}
                      >
                        View Details
                      </button>
                    </div>
                  </div>
                </motion.div>
              ))}
            </motion.div>
          )}
        </AnimatePresence>

        {/* Empty State */}
        {filteredProjects.length === 0 && (
          <div style={{
            textAlign: 'center',
            padding: '64px 0'
          }}>
            <div style={{
              fontSize: '48px',
              marginBottom: '16px'
            }}>
              🔍
            </div>
            <h3 style={{
              fontSize: '20px',
              fontWeight: '600',
              color: '#fff',
              marginBottom: '8px'
            }}>
              No projects found
            </h3>
            <p style={{
              color: '#9ca3af',
              marginBottom: '24px'
            }}>
              Try adjusting your filters or search query
            </p>
            <button
              onClick={() => {
                setSearchQuery('');
                setSelectedCategory('all');
                setSelectedStage('all');
              }}
              style={{
                padding: '12px 24px',
                backgroundColor: '#3b82f6',
                color: '#fff',
                border: 'none',
                borderRadius: '8px',
                fontSize: '14px',
                fontWeight: '500',
                cursor: 'pointer'
              }}
            >
              Clear Filters
            </button>
          </div>
        )}
      </div>

      {/* Animation keyframes */}
      <style>{`
        @keyframes pulse {
          0% { opacity: 1; }
          50% { opacity: 0.5; }
          100% { opacity: 1; }
        }

        @media (max-width: 768px) {
          .grid-projects {
            grid-template-columns: 1fr !important;
          }

          nav > div {
            flex-direction: column !important;
            gap: 16px !important;
          }

          .filter-controls {
            flex-direction: column !important;
            align-items: stretch !important;
          }
        }
      `}</style>
    </div>
  );
};

export default PublicProjectsFixed;