import { useEffect, useState } from 'react';
import { useParams, useNavigate } from 'react-router-dom';
import GitHubService from '../../services/githubService';
import {
  StarIcon, ForkIcon, UsersIcon, DownloadIcon, ExternalLinkIcon,
  GithubIcon, GlobeIcon, ActivityIcon, TrendingUpIcon, ZapIcon,
  ShieldIcon, CodeIcon, BookIcon, MessageIcon
} from './ShowcaseIcons';

interface GitHubStats {
  stars: number;
  forks: number;
  contributors: number;
  issues: number;
  downloads?: number;
  language: string;
  topics: string[];
  license?: string;
  lastCommit?: string;
}

interface ProjectShowcase {
  id: string;
  name: string;
  tagline: string;
  description: string;
  githubUrl?: string;
  liveUrl?: string;
  demoUrl?: string;
  docsUrl?: string;

  // Metrics
  githubStats?: GitHubStats;
  npmDownloadIcons?: number;
  activeUsers?: number;

  // Content
  features: string[];
  techStack: string[];
  screenshots: string[];
  testimonials?: Array<{
    author: string;
    role: string;
    content: string;
  }>;

  // SEO
  tags: string[];
  category: string;
  stage: 'idea' | 'mvp' | 'beta' | 'production';

  // Creator
  creator: {
    name: string;
    avatar?: string;
    bio?: string;
    links?: {
      twitter?: string;
      linkedin?: string;
      website?: string;
    };
  };
}

export default function ProjectShowcaseView() {
  const { code } = useParams();
  const navigate = useNavigate();
  const [project, setProject] = useState<ProjectShowcase | null>(null);
  const [loading, setLoading] = useState(true);
  const [activeTab, setActiveTab] = useState<'overview' | 'features' | 'metrics' | 'community'>('overview');
  const [hasLiked, setHasLiked] = useState(false);
  const [likeCount, setLikeCount] = useState(0);
  // const [viewCount, setViewCount] = useState(0);

  useEffect(() => {
    loadProject();
    trackView();
  }, [code]);

  const trackView = () => {
    if (!code) {return;}

    // Track unique views
    const viewedProjects = JSON.parse(localStorage.getItem('viewed_projects') || '{}');
    const lastViewed = viewedProjects[code];
    const now = Date.now();

    // Only count as new view if more than 1 hour since last view
    if (!lastViewed || now - lastViewed > 3600000) {
      viewedProjects[code] = now;
      localStorage.setItem('viewed_projects', JSON.stringify(viewedProjects));

      // Increment view count in workspace
      incrementViewCount();
    }
  };

  const incrementViewCount = () => {
    const workspacesData = localStorage.getItem('buffalo-projects-workspaces');
    if (workspacesData) {
      const workspaces = JSON.parse(workspacesData);
      const wsIndex = workspaces.findIndex((w: any) => w.code === code);
      if (wsIndex !== -1) {
        workspaces[wsIndex].viewCount = (workspaces[wsIndex].viewCount || 0) + 1;
        localStorage.setItem('buffalo-projects-workspaces', JSON.stringify(workspaces));
        // setViewCount(workspaces[wsIndex].viewCount);
      }
    }
  };

  const handleLike = () => {
    if (hasLiked) {return;}

    const workspacesData = localStorage.getItem('buffalo-projects-workspaces');
    if (workspacesData) {
      const workspaces = JSON.parse(workspacesData);
      const wsIndex = workspaces.findIndex((w: any) => w.code === code);
      if (wsIndex !== -1) {
        workspaces[wsIndex].likeCount = (workspaces[wsIndex].likeCount || 0) + 1;
        localStorage.setItem('buffalo-projects-workspaces', JSON.stringify(workspaces));
        setLikeCount(workspaces[wsIndex].likeCount);
        setHasLiked(true);

        // Store liked status
        const likedProjects = JSON.parse(localStorage.getItem('liked_projects') || '[]');
        likedProjects.push(code);
        localStorage.setItem('liked_projects', JSON.stringify(likedProjects));
      }
    }
  };

  const loadProject = async () => {
    try {
      // Load from localStorage - check multiple storage formats
      let workspace = null;

      // Try buffalo-projects-workspaces format
      const workspacesData = localStorage.getItem('buffalo-projects-workspaces');
      if (workspacesData) {
        const workspaces = JSON.parse(workspacesData);
        workspace = workspaces.find((w: any) => w.code === code);
      }

      // Try individual workspace format as fallback
      if (!workspace) {
        const storedWorkspace = localStorage.getItem(`buffalo_workspace_${code}`);
        if (storedWorkspace) {
          workspace = JSON.parse(storedWorkspace);
        }
      }

      if (!workspace) {
        navigate('/');
        return;
      }

      // Transform workspace to showcase format
      const showcase: ProjectShowcase = {
        id: workspace.code,
        name: workspace.projectName,
        tagline: workspace.tagline || '',
        description: workspace.description,
        githubUrl: workspace.githubUrl,
        liveUrl: workspace.publicLink,
        features: workspace.features || [],
        techStack: workspace.techStack || [],
        screenshots: workspace.screenshots || [],
        tags: workspace.tags || [],
        category: workspace.category || 'technology',
        stage: detectProjectStage(workspace),
        creator: {
          name: workspace.creatorName || 'Anonymous',
          bio: workspace.creatorBio
        },
        githubStats: workspace.githubStats
      };

      // Fetch real GitHub stats if URL is available
      if (workspace.githubUrl || workspace.publicLink?.includes('github.com')) {
        const githubUrl = workspace.githubUrl || workspace.publicLink;
        const stats = await GitHubService.fetchRepoStats(githubUrl);
        if (stats) {
          showcase.githubStats = stats;
        }
      }

      setProject(showcase);

      // Set engagement metrics
      // setViewCount(workspace.viewCount || 0);
      setLikeCount(workspace.likeCount || 0);

      // Check if user has liked this project
      const likedProjects = JSON.parse(localStorage.getItem('liked_projects') || '[]');
      setHasLiked(likedProjects.includes(code));
    } catch (error) {
      console.error('Failed to load project:', error);
      navigate('/');
    } finally {
      setLoading(false);
    }
  };

  const detectProjectStage = (workspace: any): ProjectShowcase['stage'] => {
    if (workspace.githubStats?.stars > 100) {return 'production';}
    if (workspace.publicLink) {return 'beta';}
    if (workspace.features?.length > 3) {return 'mvp';}
    return 'idea';
  };

  if (loading) {
    return (
      <div className="min-h-screen bg-black flex items-center justify-center">
        <div className="text-center">
          <div className="inline-flex items-center gap-3">
            <div className="w-2 h-2 bg-blue-400 rounded-full animate-bounce" style={{ animationDelay: '0ms' }} />
            <div className="w-2 h-2 bg-blue-400 rounded-full animate-bounce" style={{ animationDelay: '150ms' }} />
            <div className="w-2 h-2 bg-blue-400 rounded-full animate-bounce" style={{ animationDelay: '300ms' }} />
          </div>
          <p className="mt-4 text-zinc-400">Loading project showcase...</p>
        </div>
      </div>
    );
  }

  if (!project) {
    return null;
  }

  return (
    <div className="min-h-screen bg-black text-white">
      {/* Buffalo Projects Branded Navigation */}
      <nav className="border-b border-zinc-800 bg-black/50 backdrop-blur-sm sticky top-0 z-50">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
          <div className="flex justify-between items-center h-16">
            <button
              onClick={() => navigate('/')}
              className="text-xl font-bold hover:text-blue-400 transition-colors"
            >
              Buffalo Projects
            </button>
            <div className="flex items-center gap-4">
              <button
                onClick={() => navigate(`/workspace/${code}`)}
                className="px-4 py-2 text-sm text-zinc-400 hover:text-white transition-colors"
              >
                View Canvas
              </button>
              <button
                onClick={() => navigate('/projects')}
                className="px-4 py-2 text-sm text-zinc-400 hover:text-white transition-colors"
              >
                Browse Projects
              </button>
            </div>
          </div>
        </div>
      </nav>

      {/* Hero Section with Buffalo Branding */}
      <header className="bg-gradient-to-b from-zinc-900 to-black border-b border-zinc-800">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-12">
          <div className="flex items-start justify-between">
            <div className="flex-1">
              <div className="flex items-center gap-4 mb-3">
                <h1 className="text-5xl font-bold bg-gradient-to-r from-white to-zinc-400 bg-clip-text text-transparent">
                  {project.name}
                </h1>
                <span className={`px-3 py-1 rounded-full text-xs font-semibold ${
                  project.stage === 'production' ? 'bg-green-500/20 text-green-400 border border-green-500/30' :
                  project.stage === 'beta' ? 'bg-blue-500/20 text-blue-400 border border-blue-500/30' :
                  project.stage === 'mvp' ? 'bg-purple-500/20 text-purple-400 border border-purple-500/30' :
                  'bg-zinc-500/20 text-zinc-400 border border-zinc-500/30'
                }`}>
                  {project.stage.toUpperCase()}
                </span>
              </div>
              <p className="text-xl text-zinc-400 mb-6 max-w-2xl">{project.tagline}</p>

              {/* Quick Stats with Buffalo Design */}
              <div className="flex flex-wrap gap-6">
                {project.githubStats && (
                  <>
                    <div className="flex items-center gap-2 bg-white/5 backdrop-blur-sm px-4 py-2 rounded-lg border border-white/10">
                      <StarIcon className="h-5 w-5 text-yellow-400" />
                      <span className="font-bold text-lg">{project.githubStats.stars.toLocaleString()}</span>
                      <span className="text-zinc-500 text-sm">stars</span>
                    </div>
                    <div className="flex items-center gap-2 bg-white/5 backdrop-blur-sm px-4 py-2 rounded-lg border border-white/10">
                      <ForkIcon className="h-5 w-5 text-blue-400" />
                      <span className="font-bold text-lg">{project.githubStats.forks.toLocaleString()}</span>
                      <span className="text-zinc-500 text-sm">forks</span>
                    </div>
                    <div className="flex items-center gap-2 bg-white/5 backdrop-blur-sm px-4 py-2 rounded-lg border border-white/10">
                      <UsersIcon className="h-5 w-5 text-purple-400" />
                      <span className="font-bold text-lg">{project.githubStats.contributors}</span>
                      <span className="text-zinc-500 text-sm">contributors</span>
                    </div>
                  </>
                )}
                {project.npmDownloadIcons && (
                  <div className="flex items-center gap-1">
                    <DownloadIcon className="h-4 w-4 text-gray-400" />
                    <span className="font-semibold">{project.npmDownloadIcons.toLocaleString()}</span>
                    <span className="text-gray-500">downloads/month</span>
                  </div>
                )}
              </div>
            </div>

            {/* Action Buttons */}
            <div className="flex gap-3">
              <button
                onClick={handleLike}
                className={`flex items-center gap-2 px-4 py-3 rounded-xl transition-all ${
                  hasLiked
                    ? 'bg-pink-500/20 text-pink-400 border border-pink-500/30 cursor-default'
                    : 'bg-white/10 backdrop-blur-sm border border-white/20 text-white hover:bg-white/20'
                }`}
                disabled={hasLiked}
              >
                <svg className="w-5 h-5" fill={hasLiked ? 'currentColor' : 'none'} stroke="currentColor" viewBox="0 0 24 24">
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M4.318 6.318a4.5 4.5 0 000 6.364L12 20.364l7.682-7.682a4.5 4.5 0 00-6.364-6.364L12 7.636l-1.318-1.318a4.5 4.5 0 00-6.364 0z" />
                </svg>
                <span>{likeCount} {likeCount === 1 ? 'Like' : 'Likes'}</span>
              </button>
              {project.liveUrl && (
                <a
                  href={project.liveUrl}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="flex items-center gap-2 px-6 py-3 bg-white text-black font-semibold rounded-xl hover:bg-white/90 transition-all shadow-lg shadow-white/10"
                >
                  <GlobeIcon className="h-4 w-4" />
                  View Live
                </a>
              )}
              {project.githubUrl && (
                <a
                  href={project.githubUrl}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="flex items-center gap-2 px-6 py-3 bg-white/10 backdrop-blur-sm border border-white/20 text-white font-medium rounded-xl hover:bg-white/20 transition-all"
                >
                  <GithubIcon className="h-4 w-4" />
                  View on GitHub
                </a>
              )}
            </div>
          </div>

          {/* Tech Stack Pills with Buffalo Branding */}
          <div className="flex flex-wrap gap-2 mt-8">
            {project.techStack.map((tech, idx) => (
              <span
                key={idx}
                className="px-3 py-1.5 bg-gradient-to-r from-blue-500/10 to-cyan-500/10 border border-blue-500/20 text-blue-400 rounded-lg text-sm font-medium"
              >
                {tech}
              </span>
            ))}
          </div>
        </div>
      </header>

      {/* Tab Navigation with Buffalo Dark Theme */}
      <nav className="bg-zinc-900/50 backdrop-blur-sm border-b border-zinc-800 sticky top-16 z-40">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
          <div className="flex gap-1">
            {(['overview', 'features', 'metrics', 'community'] as const).map(tab => (
              <button
                key={tab}
                onClick={() => setActiveTab(tab)}
                className={`py-4 px-6 font-medium text-sm transition-all relative ${
                  activeTab === tab
                    ? 'text-white'
                    : 'text-zinc-500 hover:text-zinc-300'
                }`}
              >
                {tab.charAt(0).toUpperCase() + tab.slice(1)}
                {activeTab === tab && (
                  <div className="absolute bottom-0 left-0 right-0 h-0.5 bg-gradient-to-r from-blue-400 to-cyan-400" />
                )}
              </button>
            ))}
          </div>
        </div>
      </nav>

      {/* Content with Buffalo Dark Theme */}
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-12">
        {activeTab === 'overview' && (
          <div className="grid grid-cols-1 lg:grid-cols-3 gap-8">
            {/* Main Content */}
            <div className="lg:col-span-2 space-y-8">
              <section>
                <h2 className="text-2xl font-bold mb-4 text-white">About</h2>
                <p className="text-zinc-400 leading-relaxed text-lg">{project.description}</p>
              </section>

              {project.features.length > 0 && (
                <section>
                  <h2 className="text-2xl font-bold mb-6 text-white">Key Features</h2>
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                    {project.features.slice(0, 6).map((feature, idx) => (
                      <div key={idx} className="flex items-start gap-3 p-4 bg-white/5 rounded-lg border border-white/10 hover:bg-white/10 transition-colors">
                        <ZapIcon className="h-5 w-5 text-blue-400 mt-0.5 flex-shrink-0" />
                        <span className="text-zinc-300">{feature}</span>
                      </div>
                    ))}
                  </div>
                </section>
              )}

              {project.screenshots.length > 0 && (
                <section>
                  <h2 className="text-2xl font-bold mb-6 text-white">Screenshots</h2>
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                    {project.screenshots.map((screenshot, idx) => (
                      <div key={idx} className="relative group overflow-hidden rounded-xl border border-zinc-800">
                        <img
                          src={screenshot}
                          alt={`Screenshot ${idx + 1}`}
                          className="w-full h-auto transition-transform group-hover:scale-105"
                        />
                        <div className="absolute inset-0 bg-gradient-to-t from-black/50 to-transparent opacity-0 group-hover:opacity-100 transition-opacity" />
                      </div>
                    ))}
                  </div>
                </section>
              )}
            </div>

            {/* Sidebar with Buffalo Branding */}
            <aside className="space-y-6">
              {/* Creator Card */}
              <div className="bg-white/5 backdrop-blur-sm rounded-xl border border-white/10 p-6">
                <h3 className="font-semibold mb-4 text-white">Created By</h3>
                <div className="flex items-center gap-3">
                  {project.creator.avatar ? (
                    <img
                      src={project.creator.avatar}
                      alt={project.creator.name}
                      className="h-12 w-12 rounded-full border border-white/20"
                    />
                  ) : (
                    <div className="h-12 w-12 rounded-full bg-zinc-800 flex items-center justify-center border border-zinc-700">
                      <UsersIcon className="h-6 w-6 text-zinc-400" />
                    </div>
                  )}
                  <div>
                    <div className="font-medium text-white">{project.creator.name}</div>
                    {project.creator.bio && (
                      <div className="text-sm text-zinc-400">{project.creator.bio}</div>
                    )}
                  </div>
                </div>
              </div>

              {/* Quick Links */}
              <div className="bg-white/5 backdrop-blur-sm rounded-xl border border-white/10 p-6">
                <h3 className="font-semibold mb-4 text-white">Resources</h3>
                <div className="space-y-3">
                  {project.docsUrl && (
                    <a
                      href={project.docsUrl}
                      className="flex items-center gap-2 text-gray-600 hover:text-blue-600"
                    >
                      <BookIcon className="h-4 w-4" />
                      Documentation
                      <ExternalLinkIcon className="h-3 w-3 ml-auto" />
                    </a>
                  )}
                  {project.demoUrl && (
                    <a
                      href={project.demoUrl}
                      className="flex items-center gap-2 text-gray-600 hover:text-blue-600"
                    >
                      <ActivityIcon className="h-4 w-4" />
                      Live Demo
                      <ExternalLinkIcon className="h-3 w-3 ml-auto" />
                    </a>
                  )}
                  {project.githubStats && (
                    <a
                      href={`${project.githubUrl}/issues`}
                      className="flex items-center gap-2 text-gray-600 hover:text-blue-600"
                    >
                      <MessageIcon className="h-4 w-4" />
                      Discussions ({project.githubStats.issues})
                      <ExternalLinkIcon className="h-3 w-3 ml-auto" />
                    </a>
                  )}
                </div>
              </div>

              {/* Tags */}
              <div className="bg-white rounded-lg border p-6">
                <h3 className="font-semibold mb-4">Tags</h3>
                <div className="flex flex-wrap gap-2">
                  {project.tags.map((tag, idx) => (
                    <span
                      key={idx}
                      className="px-2 py-1 bg-gray-100 text-gray-600 rounded text-sm"
                    >
                      #{tag}
                    </span>
                  ))}
                </div>
              </div>
            </aside>
          </div>
        )}

        {activeTab === 'features' && (
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
            {project.features.map((feature, idx) => (
              <div key={idx} className="bg-white rounded-lg border p-6">
                <div className="flex items-start gap-4">
                  <div className="p-2 bg-blue-50 rounded-lg">
                    <ZapIcon className="h-6 w-6 text-blue-600" />
                  </div>
                  <div>
                    <h3 className="font-semibold mb-1">{feature}</h3>
                    <p className="text-sm text-gray-600">
                      Enhance your workflow with this powerful capability
                    </p>
                  </div>
                </div>
              </div>
            ))}
          </div>
        )}

        {activeTab === 'metrics' && (
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-6">
            <div className="bg-gradient-to-br from-yellow-500/10 to-orange-500/10 rounded-xl border border-yellow-500/20 p-6 hover:from-yellow-500/15 hover:to-orange-500/15 transition-all">
              <div className="flex items-center gap-3 mb-4">
                <StarIcon className="h-8 w-8 text-yellow-400" />
                <div>
                  <div className="text-3xl font-bold text-white">{(project.githubStats?.stars || 0).toLocaleString()}</div>
                  <div className="text-sm text-zinc-400">GitHub Stars</div>
                </div>
              </div>
              <div className="text-xs text-green-400 font-medium">+12% this month</div>
            </div>

            <div className="bg-gradient-to-br from-blue-500/10 to-cyan-500/10 rounded-xl border border-blue-500/20 p-6 hover:from-blue-500/15 hover:to-cyan-500/15 transition-all">
              <div className="flex items-center gap-3 mb-4">
                <DownloadIcon className="h-8 w-8 text-blue-400" />
                <div>
                  <div className="text-3xl font-bold text-white">{((project as any).npmDownloads || 0).toLocaleString()}</div>
                  <div className="text-sm text-zinc-400">Monthly Downloads</div>
                </div>
              </div>
              <div className="text-xs text-green-400 font-medium">+5% this week</div>
            </div>

            <div className="bg-gradient-to-br from-purple-500/10 to-pink-500/10 rounded-xl border border-purple-500/20 p-6 hover:from-purple-500/15 hover:to-pink-500/15 transition-all">
              <div className="flex items-center gap-3 mb-4">
                <UsersIcon className="h-8 w-8 text-purple-400" />
                <div>
                  <div className="text-3xl font-bold text-white">{project.githubStats?.contributors || 0}</div>
                  <div className="text-sm text-zinc-400">Contributors</div>
                </div>
              </div>
              <div className="text-xs text-zinc-500">Active community</div>
            </div>

            <div className="bg-gradient-to-br from-green-500/10 to-emerald-500/10 rounded-xl border border-green-500/20 p-6 hover:from-green-500/15 hover:to-emerald-500/15 transition-all">
              <div className="flex items-center gap-3 mb-4">
                <TrendingUpIcon className="h-8 w-8 text-green-400" />
                <div>
                  <div className="text-3xl font-bold text-white">98%</div>
                  <div className="text-sm text-zinc-400">Growth Rate</div>
                </div>
              </div>
              <div className="text-xs text-green-400 font-medium">Trending up</div>
            </div>
          </div>
        )}

        {activeTab === 'community' && (
          <div className="space-y-8">
            {project.testimonials && project.testimonials.length > 0 && (
              <section>
                <h2 className="text-2xl font-bold mb-6 text-white">What People Are Saying</h2>
                <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
                  {project.testimonials.map((testimonial, idx) => (
                    <div key={idx} className="bg-white/5 backdrop-blur-sm rounded-xl border border-white/10 p-6 hover:bg-white/10 transition-colors">
                      <p className="text-zinc-300 mb-4 italic">"{testimonial.content}"</p>
                      <div className="flex items-center gap-3">
                        <div className="h-10 w-10 rounded-full bg-gradient-to-br from-blue-500 to-purple-500" />
                        <div>
                          <div className="font-medium text-white">{testimonial.author}</div>
                          <div className="text-sm text-zinc-400">{testimonial.role}</div>
                        </div>
                      </div>
                    </div>
                  ))}
                </div>
              </section>
            )}

            <section>
              <h2 className="text-2xl font-bold mb-6">Get Involved</h2>
              <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
                <a
                  href={`${project.githubUrl}/issues/new`}
                  className="bg-white rounded-lg border p-6 hover:border-blue-500 transition-colors"
                >
                  <ShieldIcon className="h-8 w-8 text-blue-600 mb-3" />
                  <h3 className="font-semibold mb-2">Report Issues</h3>
                  <p className="text-sm text-gray-600">
                    Found a bug? Let us know so we can fix it
                  </p>
                </a>

                <a
                  href={`${project.githubUrl}/fork`}
                  className="bg-white rounded-lg border p-6 hover:border-blue-500 transition-colors"
                >
                  <CodeIcon className="h-8 w-8 text-purple-600 mb-3" />
                  <h3 className="font-semibold mb-2">Contribute Code</h3>
                  <p className="text-sm text-gray-600">
                    Fork the repo and submit your improvements
                  </p>
                </a>

                <a
                  href={`${project.githubUrl}/discussions`}
                  className="bg-white rounded-lg border p-6 hover:border-blue-500 transition-colors"
                >
                  <MessageIcon className="h-8 w-8 text-green-600 mb-3" />
                  <h3 className="font-semibold mb-2">Join Discussion</h3>
                  <p className="text-sm text-gray-600">
                    Share ideas and connect with other users
                  </p>
                </a>
              </div>
            </section>
          </div>
        )}
      </div>
    </div>
  );
}