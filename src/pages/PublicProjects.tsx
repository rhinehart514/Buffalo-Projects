import React, { useState, useEffect } from 'react';
import { motion } from 'framer-motion';
import { useNavigate } from 'react-router-dom';
import { Workspace } from '../types';
import { ProjectService } from '../services/projectService';
import { CommunityService, ProjectStats } from '../services/communityService';
import { Button } from '../components/ui/Button';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '../components/ui/Card';

const PublicProjects = () => {
  const navigate = useNavigate();
  const [projects, setProjects] = useState<Workspace[]>([]);
  const [filteredProjects, setFilteredProjects] = useState<Workspace[]>([]);
  const [projectStats, setProjectStats] = useState<Record<string, ProjectStats>>({});
  const [userUpvotes, setUserUpvotes] = useState<string[]>([]);
  const [loading, setLoading] = useState(true);
  const [searchQuery, setSearchQuery] = useState('');
  const [selectedCategory, setSelectedCategory] = useState('all');

  useEffect(() => {
    loadPublicProjects();
  }, []);

  useEffect(() => {
    filterProjects();
  }, [projects, searchQuery, selectedCategory]);

  const loadPublicProjects = async () => {
    try {
      setLoading(true);
      const publicProjects = ProjectService.getPublicProjects();
      setProjects(publicProjects);
      setFilteredProjects(publicProjects);
      
      // Load stats for all projects
      const stats: Record<string, ProjectStats> = {};
      publicProjects.forEach(project => {
        stats[project.code] = CommunityService.getProjectStats(project.code);
        // Record view for each displayed project
        CommunityService.recordProjectView(project.code);
      });
      setProjectStats(stats);
      
      // Load user's upvotes
      const userActivity = CommunityService.getUserActivity();
      setUserUpvotes(userActivity.upvotedProjects);
    } catch (error) {
      console.error('Error loading public projects:', error);
    } finally {
      setLoading(false);
    }
  };

  const filterProjects = () => {
    let filtered = [...projects];

    // Apply search filter
    if (searchQuery.trim()) {
      filtered = ProjectService.searchWorkspaces(searchQuery, false);
    }

    // Apply category filter
    if (selectedCategory !== 'all') {
      filtered = filtered.filter(p => p.category === selectedCategory);
    }

    setFilteredProjects(filtered);
  };

  const categories = [
    { id: 'all', name: 'All Projects', icon: '🌍' },
    { id: 'tech', name: 'Technology', icon: '💻' },
    { id: 'health', name: 'Healthcare', icon: '🏥' },
    { id: 'education', name: 'Education', icon: '🎓' },
    { id: 'sustainability', name: 'Sustainability', icon: '🌱' },
    { id: 'retail', name: 'Retail', icon: '🛍️' },
    { id: 'social', name: 'Social Impact', icon: '🤝' },
  ];

  const getProjectProgress = (workspace: Workspace): number => {
    // Calculate simple progress based on filled fields
    const fields = [
      workspace.bmcData?.valuePropositions,
      workspace.bmcData?.customerSegments,
      workspace.bmcData?.revenueStreams,
      workspace.bmcData?.channels,
      workspace.bmcData?.customerRelationships,
      workspace.bmcData?.keyResources,
      workspace.bmcData?.keyActivities,
      workspace.bmcData?.keyPartners,
      workspace.bmcData?.costStructure,
    ];
    
    const filledFields = fields.filter(f => f && f.trim().length > 0).length;
    return Math.round((filledFields / 9) * 100);
  };

  const formatDate = (dateString: string) => {
    const date = new Date(dateString);
    return date.toLocaleDateString('en-US', { 
      month: 'short', 
      day: 'numeric', 
      year: 'numeric' 
    });
  };

  if (loading) {
    return (
      <div className="min-h-screen bg-[#000000] flex items-center justify-center">
        <div className="text-center">
          <div className="w-12 h-12 border-2 border-[#0070f3] border-t-transparent rounded-full animate-spin mx-auto mb-4"></div>
          <p className="text-[#737373]">Loading public projects...</p>
        </div>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-[#000000] pb-20">
      {/* Header */}
      <div className="border-b border-[#262626] bg-[#000000]/95 backdrop-blur-sm sticky top-0 z-40">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
          <div className="flex items-center justify-between h-16">
            <div className="flex items-center space-x-4">
              <button
                onClick={() => navigate('/')}
                className="flex items-center space-x-2 text-[#737373] hover:text-white transition-colors"
              >
                <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M15 19l-7-7 7-7" />
                </svg>
                <span>Back</span>
              </button>
              <div className="w-px h-6 bg-[#262626]"></div>
              <h1 className="text-xl font-semibold text-white">Public Projects</h1>
            </div>
            <div className="flex items-center space-x-4">
              <span className="text-sm text-[#737373]">{filteredProjects.length} projects</span>
            </div>
          </div>
        </div>
      </div>

      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-8">
        {/* Search and Filters */}
        <div className="mb-8 space-y-6">
          <div className="relative">
            <input
              type="text"
              placeholder="Search projects..."
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              className="w-full bg-[#111111] border border-[#262626] rounded-lg pl-12 pr-4 py-3 text-white placeholder-[#737373] focus:outline-none focus:border-[#0070f3] transition-colors"
            />
            <svg className="absolute left-4 top-1/2 transform -translate-y-1/2 w-5 h-5 text-[#737373]" fill="none" stroke="currentColor" viewBox="0 0 24 24">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M21 21l-6-6m2-5a7 7 0 11-14 0 7 7 0 0114 0z" />
            </svg>
          </div>

          {/* Category Filter */}
          <div className="flex flex-wrap gap-2">
            {categories.map((category) => (
              <motion.button
                key={category.id}
                onClick={() => setSelectedCategory(category.id)}
                className={`px-4 py-2 rounded-lg border transition-all ${
                  selectedCategory === category.id
                    ? 'bg-[#0070f3] border-[#0070f3] text-white'
                    : 'bg-[#111111] border-[#262626] text-[#a3a3a3] hover:border-[#404040]'
                }`}
                whileHover={{ scale: 1.02 }}
                whileTap={{ scale: 0.98 }}
              >
                <span className="mr-2">{category.icon}</span>
                <span className="text-sm">{category.name}</span>
              </motion.button>
            ))}
          </div>
        </div>

        {/* Projects Grid */}
        {filteredProjects.length === 0 ? (
          <Card variant="default">
            <CardContent className="text-center py-12">
              <div className="text-4xl mb-4">🔍</div>
              <h3 className="text-lg font-semibold text-white mb-2">No projects found</h3>
              <p className="text-[#737373] mb-6">
                {searchQuery ? 'Try adjusting your search terms' : 'Be the first to share a project!'}
              </p>
              <Button variant="primary" onClick={() => navigate('/get-started')}>
                Start Your Project
              </Button>
            </CardContent>
          </Card>
        ) : (
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
            {filteredProjects.map((project) => {
              const progress = getProjectProgress(project);
              const stats = projectStats[project.code] || { upvotes: 0, views: 0, promoted: false };
              const isUpvoted = userUpvotes.includes(project.code);
              
              const handleUpvote = (e: React.MouseEvent) => {
                e.stopPropagation();
                const result = CommunityService.upvoteProject(project.code);
                if (result.success) {
                  // Update local state
                  setProjectStats(prev => ({
                    ...prev,
                    [project.code]: { ...stats, upvotes: result.newCount }
                  }));
                  if (isUpvoted) {
                    setUserUpvotes(prev => prev.filter(code => code !== project.code));
                  } else {
                    setUserUpvotes(prev => [...prev, project.code]);
                  }
                }
              };
              
              return (
                <motion.div
                  key={project.code}
                  initial={{ opacity: 0, y: 20 }}
                  animate={{ opacity: 1, y: 0 }}
                  transition={{ duration: 0.3 }}
                >
                  <Card 
                    variant="default" 
                    className="hover:border-[#404040] transition-all group relative"
                  >
                    {stats.promoted && (
                      <div className="absolute -top-2 -right-2 bg-gradient-to-r from-[#f59e0b] to-[#ff6b35] text-white text-xs px-2 py-1 rounded-full z-10">
                        ✨ Featured
                      </div>
                    )}
                    
                    <div onClick={() => navigate(`/workspace/${project.code}`)} className="cursor-pointer">
                      <CardHeader>
                        <div className="flex items-start justify-between">
                          <div>
                            <CardTitle className="text-lg group-hover:text-[#0070f3] transition-colors">
                              {project.projectName}
                            </CardTitle>
                            <CardDescription className="mt-1">
                              {project.description || 'No description provided'}
                            </CardDescription>
                          </div>
                          {project.category && (
                            <span className="text-2xl">
                              {categories.find(c => c.id === project.category)?.icon || '📁'}
                            </span>
                          )}
                        </div>
                      </CardHeader>
                      <CardContent>
                        <div className="space-y-4">
                          {/* Progress Bar */}
                          <div>
                            <div className="flex items-center justify-between text-xs mb-1">
                              <span className="text-[#737373]">Progress</span>
                              <span className="text-white">{progress}%</span>
                            </div>
                            <div className="w-full bg-[#262626] rounded-full h-2">
                              <div 
                                className="bg-gradient-to-r from-[#0070f3] to-[#00d4ff] h-2 rounded-full transition-all duration-500"
                                style={{ width: `${progress}%` }}
                              />
                            </div>
                          </div>

                          {/* Key Value Prop Preview */}
                          {project.bmcData?.valuePropositions && (
                            <div className="text-sm text-[#a3a3a3] line-clamp-2">
                              <span className="text-[#737373]">Value: </span>
                              {project.bmcData.valuePropositions}
                            </div>
                          )}
                        </div>
                      </CardContent>
                    </div>
                    
                    {/* Footer with stats and upvote */}
                    <div className="px-6 pb-4">
                      <div className="flex items-center justify-between pt-3 border-t border-[#262626]">
                        <div className="flex items-center space-x-4 text-xs text-[#737373]">
                          <span className="flex items-center space-x-1">
                            <svg className="w-3 h-3" fill="currentColor" viewBox="0 0 20 20">
                              <path d="M10 12a2 2 0 100-4 2 2 0 000 4z" />
                              <path fillRule="evenodd" d="M.458 10C1.732 5.943 5.522 3 10 3s8.268 2.943 9.542 7c-1.274 4.057-5.064 7-9.542 7S1.732 14.057.458 10zM14 10a4 4 0 11-8 0 4 4 0 018 0z" clipRule="evenodd" />
                            </svg>
                            <span>{stats.views}</span>
                          </span>
                          <span>•</span>
                          <span>{formatDate(project.lastModified)}</span>
                        </div>
                        
                        <button
                          onClick={handleUpvote}
                          className={`flex items-center space-x-2 px-3 py-1 rounded-lg transition-all ${
                            isUpvoted 
                              ? 'bg-[#0070f3]/20 text-[#0070f3] border border-[#0070f3]/50' 
                              : 'bg-[#262626] text-[#737373] hover:text-white hover:bg-[#404040] border border-[#262626]'
                          }`}
                        >
                          <svg 
                            className="w-4 h-4" 
                            fill={isUpvoted ? 'currentColor' : 'none'} 
                            stroke="currentColor" 
                            viewBox="0 0 24 24"
                          >
                            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M5 15l7-7 7 7" />
                          </svg>
                          <span className="text-sm font-medium">{stats.upvotes}</span>
                        </button>
                      </div>
                    </div>
                  </Card>
                </motion.div>
              );
            })}
          </div>
        )}

        {/* Share Your Project CTA */}
        <motion.div
          initial={{ opacity: 0, y: 20 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ delay: 0.5 }}
          className="mt-12"
        >
          <Card className="bg-gradient-to-r from-[#111111] to-[#1a1a1a] border-[#262626]">
            <CardContent className="text-center py-8">
              <h3 className="text-xl font-semibold text-white mb-3">Have a project to share?</h3>
              <p className="text-[#a3a3a3] mb-6 max-w-md mx-auto">
                Share your entrepreneurial journey with the Buffalo community and inspire others.
              </p>
              <Button 
                variant="primary"
                onClick={() => navigate('/get-started')}
                className="px-8"
              >
                Start Building
              </Button>
            </CardContent>
          </Card>
        </motion.div>
      </div>
    </div>
  );
};

export default PublicProjects;