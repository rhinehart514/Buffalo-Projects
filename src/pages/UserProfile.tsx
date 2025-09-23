import { useState, useEffect } from 'react';
import { useParams, useNavigate } from 'react-router-dom';
import { motion } from 'framer-motion';
import { useAuthStore } from '../stores/authStore';
import { useWorkspaceStore } from '../stores/workspaceStore';
import ProjectCard from '../components/projects/ProjectCard';
import type { Workspace } from '../types';

const UserProfile = () => {
  const { userId } = useParams<{ userId?: string }>();
  const navigate = useNavigate();
  const { user, isAuthenticated } = useAuthStore();
  const { getUserWorkspaces } = useWorkspaceStore();

  const [activeTab, setActiveTab] = useState<'ventures' | 'class' | 'activity' | 'settings'>('ventures');
  const [userProjects, setUserProjects] = useState<Workspace[]>([]);
  const [loading, setLoading] = useState(true);
  const [isOwnProfile, setIsOwnProfile] = useState(false);

  useEffect(() => {
    // Determine if this is the user's own profile
    const ownProfile = !userId || (user && userId === user.uid);
    setIsOwnProfile(ownProfile || false);

    if (ownProfile && !isAuthenticated) {
      navigate('/signin');
      return;
    }

    loadUserData();
  }, [userId, user, isAuthenticated]);

  const loadUserData = async () => {
    try {
      setLoading(true);
      if (isOwnProfile && user) {
        // Load user's own projects
        const allProjects = await getUserWorkspaces();
        setUserProjects(allProjects);
      } else if (userId) {
        // TODO: Load public profile data for other users
        // For now, just show empty state
        setUserProjects([]);
      }
    } catch (error) {
      console.error('Error loading user data:', error);
    } finally {
      setLoading(false);
    }
  };

  const getDisplayUser = () => {
    if (isOwnProfile && user) {
      return user;
    }
    // TODO: Load other user's public profile data
    return null;
  };

  const displayUser = getDisplayUser();

  if (loading) {
    return (
      <div className="min-h-screen bg-white flex items-center justify-center">
        <div className="animate-spin rounded-full h-12 w-12 border-b-2 border-blue-600"></div>
      </div>
    );
  }

  if (!displayUser) {
    return (
      <div className="min-h-screen bg-white flex items-center justify-center">
        <div className="text-center">
          <h2 className="text-2xl font-bold text-zinc-900 mb-4">Profile Not Found</h2>
          <p className="text-zinc-600 mb-6">The profile you&apos;re looking for doesn&apos;t exist.</p>
          <button
            onClick={() => navigate('/')}
            className="px-6 py-2 bg-zinc-900 text-white font-medium rounded-lg hover:bg-zinc-800 transition-colors"
          >
            Return Home
          </button>
        </div>
      </div>
    );
  }

  const getUserDisplayName = () => {
    if (displayUser.firstName && displayUser.lastName) {
      return `${displayUser.firstName} ${displayUser.lastName}`;
    }
    return displayUser.displayName || displayUser.email || 'User';
  };

  const getInitials = () => {
    if (displayUser.displayName) {
      return displayUser.displayName.split(' ').map(n => n[0]).join('').toUpperCase();
    }
    return displayUser.email?.[0]?.toUpperCase() || 'U';
  };

  // Separate projects by category - focus on personal/startup vs class
  const startupProjects = userProjects.filter(p => p.category === 'startup' || p.category === 'personal');
  const classProjects = userProjects.filter(p => p.category === 'class');
  const publicStartupProjects = startupProjects.filter(p => p.isPublic);

  const stats = {
    totalProjects: userProjects.length,
    startupProjects: startupProjects.length,
    classProjects: classProjects.length,
    publicProjects: publicStartupProjects.length,
    totalPivots: startupProjects.reduce((sum, p) => sum + p.pivots.length, 0), // Only count startup pivots
    joinedDate: displayUser.createdAt ? new Date(displayUser.createdAt).toLocaleDateString() : 'Recently'
  };

  return (
    <div className="min-h-screen bg-white">
      {/* Header */}
      <header className="bg-white border-b border-zinc-200">
        <div className="max-w-6xl mx-auto px-6 h-16 flex items-center justify-between">
          <button
            onClick={() => navigate('/')}
            className="text-sm font-semibold tracking-tight text-zinc-900"
          >
            Buffalo Projects
          </button>
          <nav className="flex items-center gap-8">
            <button
              onClick={() => navigate('/projects')}
              className="text-zinc-600 hover:text-zinc-900 text-sm transition-colors"
            >
              Explore
            </button>
            {isOwnProfile ? (
              <button
                onClick={() => navigate('/dashboard')}
                className="text-zinc-600 hover:text-zinc-900 text-sm transition-colors"
              >
                Dashboard
              </button>
            ) : (
              <button
                onClick={() => navigate('/signin')}
                className="text-zinc-600 hover:text-zinc-900 text-sm transition-colors"
              >
                Sign In
              </button>
            )}
          </nav>
        </div>
      </header>

      {/* Profile Header */}
      <section className="bg-zinc-50 py-8 sm:py-12">
        <div className="max-w-6xl mx-auto px-4 sm:px-6">
          <div className="flex flex-col sm:flex-row items-start gap-6 sm:gap-8">
            {/* Avatar */}
            <div className="flex-shrink-0 mx-auto sm:mx-0">
              {displayUser.photoURL ? (
                <img
                  src={displayUser.photoURL}
                  alt={getUserDisplayName()}
                  className="w-20 h-20 sm:w-24 sm:h-24 rounded-full object-cover border-4 border-white shadow-lg"
                />
              ) : (
                <div className="w-20 h-20 sm:w-24 sm:h-24 rounded-full bg-blue-600 flex items-center justify-center text-white text-lg sm:text-2xl font-bold border-4 border-white shadow-lg">
                  {getInitials()}
                </div>
              )}
            </div>

            {/* User Info */}
            <div className="flex-1 min-w-0 text-center sm:text-left">
              <h1 className="text-2xl sm:text-3xl font-bold text-zinc-900 mb-2">
                {getUserDisplayName()}
              </h1>

              {displayUser.bio && (
                <p className="text-lg text-zinc-600 mb-4 max-w-2xl">
                  {displayUser.bio}
                </p>
              )}

              <div className="flex flex-wrap gap-4 text-sm text-zinc-500 mb-6">
                {displayUser.buffaloConnection && (
                  <span className="flex items-center gap-1">
                    <svg className="w-4 h-4" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                      <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M17.657 16.657L13.414 20.9a1.998 1.998 0 01-2.827 0l-4.244-4.243a8 8 0 1111.314 0z" />
                      <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M15 11a3 3 0 11-6 0 3 3 0 016 0z" />
                    </svg>
                    {displayUser.buffaloConnection}
                  </span>
                )}
                <span className="flex items-center gap-1">
                  <svg className="w-4 h-4" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M8 7V3m8 4V3m-9 8h10M5 21h14a2 2 0 002-2V7a2 2 0 00-2-2H5a2 2 0 00-2 2v12a2 2 0 002 2z" />
                  </svg>
                  Joined {stats.joinedDate}
                </span>
                {displayUser.entrepreneurshipExperience && (
                  <span className="px-2 py-1 bg-blue-100 text-blue-700 rounded-full text-xs font-medium capitalize">
                    {displayUser.entrepreneurshipExperience.replace('_', ' ')}
                  </span>
                )}
              </div>

              {/* Stats */}
              <div className="flex gap-4 sm:gap-6 justify-center sm:justify-start">
                <div className="text-center">
                  <div className="text-xl sm:text-2xl font-bold text-blue-600">{stats.startupProjects}</div>
                  <div className="text-xs sm:text-sm text-zinc-500">Ventures</div>
                </div>
                <div className="text-center">
                  <div className="text-xl sm:text-2xl font-bold text-zinc-900">{stats.publicProjects}</div>
                  <div className="text-xs sm:text-sm text-zinc-500">Public</div>
                </div>
                <div className="text-center">
                  <div className="text-xl sm:text-2xl font-bold text-zinc-900">{stats.totalPivots}</div>
                  <div className="text-xs sm:text-sm text-zinc-500">Pivots</div>
                </div>
                {stats.classProjects > 0 && (
                  <div className="text-center">
                    <div className="text-xl sm:text-2xl font-bold text-zinc-600">{stats.classProjects}</div>
                    <div className="text-xs sm:text-sm text-zinc-500">Class</div>
                  </div>
                )}
              </div>
            </div>

            {/* Actions */}
            {isOwnProfile && (
              <div className="flex gap-2">
                <button
                  onClick={() => setActiveTab('settings')}
                  className="px-4 py-2 border border-zinc-300 text-zinc-700 font-medium rounded-lg hover:bg-zinc-50 transition-colors"
                >
                  Edit Profile
                </button>
                <button
                  onClick={() => navigate('/workspace/new')}
                  className="px-4 py-2 bg-blue-600 text-white font-medium rounded-lg hover:bg-blue-700 transition-colors"
                >
                  New Project
                </button>
              </div>
            )}
          </div>
        </div>
      </section>

      {/* Navigation Tabs */}
      <nav className="border-b border-zinc-200 bg-white sticky top-16 z-10">
        <div className="max-w-6xl mx-auto px-6">
          <div className="flex gap-8">
            {[
              { id: 'ventures', label: 'Ventures', count: stats.startupProjects },
              ...(stats.classProjects > 0 ? [{ id: 'class', label: 'Class Work', count: stats.classProjects }] : []),
              { id: 'activity', label: 'Activity' },
              ...(isOwnProfile ? [{ id: 'settings', label: 'Settings' }] : [])
            ].map(tab => (
              <button
                key={tab.id}
                onClick={() => setActiveTab(tab.id as 'ventures' | 'class' | 'activity' | 'settings')}
                className={`py-4 px-1 border-b-2 transition-colors ${
                  activeTab === tab.id
                    ? 'border-blue-600 text-blue-600'
                    : 'border-transparent text-zinc-500 hover:text-zinc-700'
                }`}
              >
                {tab.label}
                {tab.count !== undefined && (
                  <span className="ml-1 text-xs bg-zinc-100 text-zinc-600 px-2 py-1 rounded-full">
                    {tab.count}
                  </span>
                )}
              </button>
            ))}
          </div>
        </div>
      </nav>

      {/* Content */}
      <div className="max-w-6xl mx-auto px-6 py-8">
        <motion.div
          key={activeTab}
          initial={{ opacity: 0, y: 20 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.3 }}
        >
          {activeTab === 'ventures' && (
            <div>
              {publicStartupProjects.length > 0 ? (
                <div className="grid md:grid-cols-2 lg:grid-cols-3 gap-6">
                  {publicStartupProjects.map((project, index) => (
                    <ProjectCard key={project.code} workspace={project} index={index} />
                  ))}
                </div>
              ) : (
                <div className="text-center py-12">
                  <div className="text-6xl mb-4">🚀</div>
                  <h3 className="text-xl font-semibold text-zinc-900 mb-2">
                    {isOwnProfile ? 'No Public Ventures Yet' : 'No Public Ventures'}
                  </h3>
                  <p className="text-zinc-600 mb-6">
                    {isOwnProfile
                      ? 'Share your entrepreneurial ventures with the Buffalo startup community.'
                      : 'This entrepreneur hasn\'t shared any public ventures yet.'
                    }
                  </p>
                  {isOwnProfile && (
                    <button
                      onClick={() => navigate('/workspace/new')}
                      className="px-6 py-2 bg-blue-600 text-white font-medium rounded-lg hover:bg-blue-700 transition-colors"
                    >
                      Start Your First Venture
                    </button>
                  )}
                </div>
              )}
            </div>
          )}

          {activeTab === 'class' && (
            <div>
              {classProjects.length > 0 ? (
                <div className="grid md:grid-cols-2 lg:grid-cols-3 gap-6">
                  {classProjects.map((project, index) => (
                    <ProjectCard key={project.code} workspace={project} index={index} />
                  ))}
                </div>
              ) : (
                <div className="text-center py-12">
                  <div className="text-6xl mb-4">🎓</div>
                  <h3 className="text-xl font-semibold text-zinc-900 mb-2">No Class Projects</h3>
                  <p className="text-zinc-600">Academic projects will appear here when available.</p>
                </div>
              )}
            </div>
          )}

          {activeTab === 'activity' && (
            <div className="text-center py-12">
              <div className="text-6xl mb-4">📈</div>
              <h3 className="text-xl font-semibold text-zinc-900 mb-2">Activity Timeline</h3>
              <p className="text-zinc-600">Coming soon - track pivots, milestones, and achievements.</p>
            </div>
          )}

          {activeTab === 'settings' && isOwnProfile && (
            <div className="max-w-2xl">
              <h2 className="text-2xl font-bold text-zinc-900 mb-6">Profile Settings</h2>
              <div className="space-y-6">
                <div className="bg-zinc-50 p-6 rounded-lg">
                  <h3 className="text-lg font-semibold text-zinc-900 mb-4">Profile Information</h3>
                  <p className="text-zinc-600">
                    Update your profile information, bio, and Buffalo connection details.
                  </p>
                  <button className="mt-4 px-4 py-2 bg-blue-600 text-white font-medium rounded-lg hover:bg-blue-700 transition-colors">
                    Edit Profile
                  </button>
                </div>

                <div className="bg-zinc-50 p-6 rounded-lg">
                  <h3 className="text-lg font-semibold text-zinc-900 mb-4">Privacy & Sharing</h3>
                  <p className="text-zinc-600">
                    Control what information is visible on your public profile.
                  </p>
                  <button className="mt-4 px-4 py-2 border border-zinc-300 text-zinc-700 font-medium rounded-lg hover:bg-zinc-50 transition-colors">
                    Privacy Settings
                  </button>
                </div>
              </div>
            </div>
          )}
        </motion.div>
      </div>
    </div>
  );
};

export default UserProfile;