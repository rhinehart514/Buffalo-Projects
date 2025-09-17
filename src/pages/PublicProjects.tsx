import React, { useState, useEffect } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import { useNavigate } from 'react-router-dom';
import { Workspace } from '../types';
import { ProjectService } from '../services/projectService';
import { CommunityService, ProjectStats } from '../services/communityService';
import { Button } from '../components/ui/Button';
import { Card } from '../components/ui/Card';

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

const PublicProjects = () => {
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
  const [viewMode, setViewMode] = useState<'grid' | 'list' | 'spotlight'>('grid');

  // UI states
  const [showFilters, setShowFilters] = useState(false);
  const [featuredProject, setFeaturedProject] = useState<Workspace | null>(null);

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
        const featured = publicProjects.reduce((best, current) => {
          const bestProgress = getProjectProgress(best);
          const currentProgress = getProjectProgress(current);
          return currentProgress > bestProgress ? current : best;
        });
        setFeaturedProject(featured);
      }
    } catch (error) {
      console.error('Error loading public projects:', error);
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

  const formatDate = (dateString: string) => {
    const date = new Date(dateString);
    const now = new Date();
    const diffTime = Math.abs(now.getTime() - date.getTime());
    const diffDays = Math.ceil(diffTime / (1000 * 60 * 60 * 24));

    if (diffDays < 1) return 'Today';
    if (diffDays === 1) return 'Yesterday';
    if (diffDays < 7) return `${diffDays} days ago`;
    if (diffDays < 30) return `${Math.floor(diffDays / 7)} weeks ago`;
    return date.toLocaleDateString('en-US', { month: 'short', day: 'numeric', year: 'numeric' });
  };

  const handleProjectClick = (project: Workspace) => {
    navigate(`/workspace/${project.code}?mode=showcase`);
  };

  const handleUpvote = (projectCode: string, e: React.MouseEvent) => {
    e.stopPropagation();
    CommunityService.toggleProjectUpvote(projectCode);
    loadPublicProjects(); // Reload to update stats
  };

  if (loading) {
    return (
      <div className="min-h-screen bg-black flex items-center justify-center">
        <div className="text-center">
          <div className="animate-spin rounded-full h-12 w-12 border-b-2 border-[#0070f3] mx-auto mb-4"></div>
          <p className="text-[#a3a3a3]">Loading projects...</p>
        </div>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-black">
      {/* Header */}
      <header className="bg-black border-b border-zinc-800 sticky top-0 z-40 backdrop-blur-md bg-black/80">
        <div className="max-w-7xl mx-auto px-6 py-4">
          <div className="flex items-center justify-between">
            <div className="flex items-center space-x-4">
              <button onClick={() => navigate('/')} className="text-zinc-400 hover:text-white transition-colors">
                ← Back
              </button>
              <div>
                <h1 className="text-2xl font-bold text-white">Buffalo Projects Gallery</h1>
                <p className="text-sm text-zinc-500">Discover innovative ventures from Buffalo's entrepreneurial community</p>
              </div>
            </div>
            <Button onClick={() => navigate('/workspace/new')} variant="primary">
              Start Your Project
            </Button>
          </div>
        </div>
      </header>

      {/* Search and Filters Bar */}
      <div className="bg-zinc-900 border-b border-zinc-800 sticky top-[73px] z-30">
        <div className="max-w-7xl mx-auto px-6 py-4">
          <div className="flex flex-col lg:flex-row gap-4">
            {/* Search */}
            <div className="flex-1">
              <input
                type="text"
                placeholder="Search projects by name, description, or industry..."
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                className="w-full px-4 py-2 bg-black border border-zinc-700 rounded-lg text-white placeholder-zinc-500 focus:outline-none focus:border-[#0070f3] transition-colors"
              />
            </div>

            {/* Filter Controls */}
            <div className="flex gap-2">
              <button
                onClick={() => setShowFilters(!showFilters)}
                className={`px-4 py-2 rounded-lg border transition-colors ${
                  showFilters
                    ? 'bg-[#0070f3] border-[#0070f3] text-white'
                    : 'bg-zinc-800 border-zinc-700 text-zinc-300 hover:text-white'
                }`}
              >
                🔽 Filters {(selectedCategory !== 'all' || selectedStage !== 'all') && '•'}
              </button>

              {/* Sort Dropdown */}
              <select
                value={sortBy}
                onChange={(e) => setSortBy(e.target.value)}
                className="px-4 py-2 bg-zinc-800 border border-zinc-700 rounded-lg text-white focus:outline-none focus:border-[#0070f3] transition-colors"
              >
                {SORT_OPTIONS.map(option => (
                  <option key={option.id} value={option.id}>
                    {option.icon} {option.name}
                  </option>
                ))}
              </select>

              {/* View Mode Toggle */}
              <div className="flex bg-zinc-800 rounded-lg border border-zinc-700">
                {(['grid', 'list', 'spotlight'] as const).map(mode => (
                  <button
                    key={mode}
                    onClick={() => setViewMode(mode)}
                    className={`px-3 py-2 transition-colors ${
                      viewMode === mode
                        ? 'bg-[#0070f3] text-white'
                        : 'text-zinc-400 hover:text-white'
                    } ${mode === 'grid' ? 'rounded-l-lg' : mode === 'spotlight' ? 'rounded-r-lg' : ''}`}
                  >
                    {mode === 'grid' ? '⊞' : mode === 'list' ? '☰' : '★'}
                  </button>
                ))}
              </div>
            </div>
          </div>

          {/* Expanded Filters */}
          <AnimatePresence>
            {showFilters && (
              <motion.div
                initial={{ height: 0, opacity: 0 }}
                animate={{ height: 'auto', opacity: 1 }}
                exit={{ height: 0, opacity: 0 }}
                className="overflow-hidden"
              >
                <div className="pt-4 space-y-4">
                  {/* Category Filter */}
                  <div>
                    <p className="text-sm text-zinc-400 mb-2">Industry</p>
                    <div className="flex flex-wrap gap-2">
                      {CATEGORIES.map(cat => (
                        <button
                          key={cat.id}
                          onClick={() => setSelectedCategory(cat.id)}
                          className={`px-3 py-1.5 rounded-lg text-sm transition-colors ${
                            selectedCategory === cat.id
                              ? 'bg-[#0070f3] text-white'
                              : 'bg-zinc-800 text-zinc-400 hover:text-white hover:bg-zinc-700'
                          }`}
                        >
                          {cat.icon} {cat.name}
                        </button>
                      ))}
                    </div>
                  </div>

                  {/* Stage Filter */}
                  <div>
                    <p className="text-sm text-zinc-400 mb-2">Project Stage</p>
                    <div className="flex flex-wrap gap-2">
                      {PROJECT_STAGES.map(stage => (
                        <button
                          key={stage.id}
                          onClick={() => setSelectedStage(stage.id)}
                          className={`px-3 py-1.5 rounded-lg text-sm transition-colors ${
                            selectedStage === stage.id
                              ? 'text-white'
                              : 'text-zinc-400 hover:text-white'
                          }`}
                          style={{
                            backgroundColor: selectedStage === stage.id ? stage.color : '#27272a',
                            borderColor: stage.color,
                            borderWidth: '1px',
                            borderStyle: 'solid'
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

      {/* Stats Bar */}
      <div className="bg-zinc-950 border-b border-zinc-800">
        <div className="max-w-7xl mx-auto px-6 py-3">
          <div className="flex items-center justify-between text-sm">
            <div className="flex items-center space-x-6">
              <span className="text-zinc-400">
                <span className="text-white font-semibold">{filteredProjects.length}</span> projects found
              </span>
              <span className="text-zinc-400">
                <span className="text-white font-semibold">{projects.filter(p => getProjectStage(p) === 'launching').length}</span> launching
              </span>
              <span className="text-zinc-400">
                <span className="text-white font-semibold">{projects.reduce((sum, p) => sum + p.pivots.length, 0)}</span> total pivots
              </span>
            </div>
            <div className="flex items-center space-x-2">
              <div className="w-2 h-2 bg-green-500 rounded-full animate-pulse"></div>
              <span className="text-zinc-400">Live updates</span>
            </div>
          </div>
        </div>
      </div>

      {/* Main Content */}
      <div className="max-w-7xl mx-auto px-6 py-8">
        {/* Featured Project (Spotlight Mode) */}
        {viewMode === 'spotlight' && featuredProject && (
          <motion.div
            initial={{ opacity: 0, y: 20 }}
            animate={{ opacity: 1, y: 0 }}
            className="mb-8"
          >
            <h2 className="text-xl font-semibold text-white mb-4">Featured Project</h2>
            <Card
              className="p-8 bg-gradient-to-br from-zinc-900 to-black border-[#0070f3]/30 cursor-pointer hover:border-[#0070f3]/50 transition-all"
              onClick={() => handleProjectClick(featuredProject)}
            >
              <div className="flex items-start justify-between">
                <div className="flex-1">
                  <div className="flex items-center space-x-3 mb-2">
                    <div
                      className="w-3 h-3 rounded-full"
                      style={{ backgroundColor: getStageColor(getProjectStage(featuredProject)) }}
                    />
                    <span className="text-sm text-zinc-400 uppercase tracking-wide">
                      {getProjectStage(featuredProject)}
                    </span>
                    <span className="text-sm text-[#0070f3]">Featured</span>
                  </div>
                  <h3 className="text-2xl font-bold text-white mb-2">
                    {featuredProject.projectName || 'Untitled Project'}
                  </h3>
                  <p className="text-zinc-400 mb-4 text-lg">
                    {featuredProject.description || 'No description available'}
                  </p>

                  {/* Value Proposition */}
                  {featuredProject.bmcData?.valuePropositions && (
                    <div className="mb-4">
                      <p className="text-sm text-zinc-500 mb-1">Value Proposition</p>
                      <p className="text-white">{featuredProject.bmcData.valuePropositions}</p>
                    </div>
                  )}

                  {/* Stats */}
                  <div className="flex items-center space-x-6 text-sm">
                    <span className="text-zinc-400">
                      📊 {getProjectProgress(featuredProject)}% complete
                    </span>
                    <span className="text-zinc-400">
                      👁 {projectStats[featuredProject.code]?.views || 0} views
                    </span>
                    <span className="text-zinc-400">
                      🔄 {featuredProject.pivots.length} pivots
                    </span>
                    <span className="text-zinc-400">
                      📅 {formatDate(featuredProject.lastModified)}
                    </span>
                  </div>
                </div>

                {/* Progress Visual */}
                <div className="ml-8">
                  <div className="relative w-32 h-32">
                    <svg className="transform -rotate-90 w-32 h-32">
                      <circle
                        cx="64"
                        cy="64"
                        r="56"
                        stroke="#27272a"
                        strokeWidth="8"
                        fill="none"
                      />
                      <circle
                        cx="64"
                        cy="64"
                        r="56"
                        stroke="#0070f3"
                        strokeWidth="8"
                        fill="none"
                        strokeDasharray={`${2 * Math.PI * 56}`}
                        strokeDashoffset={`${2 * Math.PI * 56 * (1 - getProjectProgress(featuredProject) / 100)}`}
                        className="transition-all duration-500"
                      />
                    </svg>
                    <div className="absolute inset-0 flex items-center justify-center">
                      <span className="text-2xl font-bold text-white">
                        {getProjectProgress(featuredProject)}%
                      </span>
                    </div>
                  </div>
                </div>
              </div>
            </Card>
          </motion.div>
        )}

        {/* Project Grid/List */}
        <AnimatePresence mode="wait">
          {viewMode === 'grid' && (
            <motion.div
              key="grid"
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
              className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6"
            >
              {filteredProjects.map((project, index) => (
                <motion.div
                  key={project.code}
                  initial={{ opacity: 0, y: 20 }}
                  animate={{ opacity: 1, y: 0 }}
                  transition={{ delay: index * 0.05 }}
                >
                  <Card
                    className="h-full p-6 bg-zinc-900 border-zinc-800 hover:border-zinc-600 transition-all cursor-pointer hover:transform hover:scale-105"
                    onClick={() => handleProjectClick(project)}
                  >
                    <div className="flex flex-col h-full">
                      {/* Header */}
                      <div className="flex items-start justify-between mb-3">
                        <div className="flex items-center space-x-2">
                          <div
                            className="w-2 h-2 rounded-full"
                            style={{ backgroundColor: getStageColor(getProjectStage(project)) }}
                          />
                          <span className="text-xs text-zinc-500 uppercase tracking-wide">
                            {getProjectStage(project)}
                          </span>
                        </div>
                        <span className="text-xs text-zinc-600 font-mono">{project.code}</span>
                      </div>

                      {/* Content */}
                      <h3 className="text-lg font-semibold text-white mb-2 line-clamp-1">
                        {project.projectName || 'Untitled Project'}
                      </h3>
                      <p className="text-zinc-400 text-sm mb-4 line-clamp-2 flex-1">
                        {project.description || 'No description available'}
                      </p>

                      {/* Progress Bar */}
                      <div className="mb-4">
                        <div className="flex items-center justify-between text-xs mb-1">
                          <span className="text-zinc-500">Progress</span>
                          <span className="text-zinc-400">{getProjectProgress(project)}%</span>
                        </div>
                        <div className="h-1.5 bg-zinc-800 rounded-full overflow-hidden">
                          <div
                            className="h-full bg-gradient-to-r from-[#0070f3] to-[#7c3aed] transition-all duration-500"
                            style={{ width: `${getProjectProgress(project)}%` }}
                          />
                        </div>
                      </div>

                      {/* Stats */}
                      <div className="flex items-center justify-between text-xs text-zinc-500">
                        <div className="flex items-center space-x-3">
                          <span>👁 {projectStats[project.code]?.views || 0}</span>
                          <span>🔄 {project.pivots.length}</span>
                        </div>
                        <span>{formatDate(project.lastModified)}</span>
                      </div>
                    </div>
                  </Card>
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
              className="space-y-4"
            >
              {filteredProjects.map((project, index) => (
                <motion.div
                  key={project.code}
                  initial={{ opacity: 0, x: -20 }}
                  animate={{ opacity: 1, x: 0 }}
                  transition={{ delay: index * 0.05 }}
                >
                  <Card
                    className="p-6 bg-zinc-900 border-zinc-800 hover:border-zinc-600 transition-all cursor-pointer"
                    onClick={() => handleProjectClick(project)}
                  >
                    <div className="flex items-center justify-between">
                      <div className="flex-1">
                        <div className="flex items-center space-x-3 mb-2">
                          <div
                            className="w-3 h-3 rounded-full"
                            style={{ backgroundColor: getStageColor(getProjectStage(project)) }}
                          />
                          <h3 className="text-lg font-semibold text-white">
                            {project.projectName || 'Untitled Project'}
                          </h3>
                          <span className="text-xs text-zinc-500 uppercase tracking-wide">
                            {getProjectStage(project)}
                          </span>
                        </div>
                        <p className="text-zinc-400 mb-3">
                          {project.description || 'No description available'}
                        </p>

                        {/* Value Prop Preview */}
                        {project.bmcData?.valuePropositions && (
                          <p className="text-sm text-zinc-500 mb-3 italic">
                            "{project.bmcData.valuePropositions}"
                          </p>
                        )}

                        <div className="flex items-center space-x-6 text-sm text-zinc-500">
                          <span>📊 {getProjectProgress(project)}% complete</span>
                          <span>👁 {projectStats[project.code]?.views || 0} views</span>
                          <span>🔄 {project.pivots.length} pivots</span>
                          <span>📅 {formatDate(project.lastModified)}</span>
                          <span className="font-mono text-xs">{project.code}</span>
                        </div>
                      </div>

                      {/* Action Buttons */}
                      <div className="ml-6 flex items-center space-x-2">
                        <Button
                          variant="outline"
                          size="sm"
                          onClick={(e) => {
                            e.stopPropagation();
                            handleProjectClick(project);
                          }}
                        >
                          View Details
                        </Button>
                      </div>
                    </div>
                  </Card>
                </motion.div>
              ))}
            </motion.div>
          )}
        </AnimatePresence>

        {/* Empty State */}
        {filteredProjects.length === 0 && (
          <div className="text-center py-16">
            <div className="text-6xl mb-4">🔍</div>
            <h3 className="text-xl font-semibold text-white mb-2">No projects found</h3>
            <p className="text-zinc-400 mb-6">Try adjusting your filters or search query</p>
            <Button onClick={() => {
              setSearchQuery('');
              setSelectedCategory('all');
              setSelectedStage('all');
            }}>
              Clear Filters
            </Button>
          </div>
        )}
      </div>
    </div>
  );
};

export default PublicProjects;