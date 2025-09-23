/**
 * User Profile Page - Fixed with inline styles
 */

import React, { useState, useEffect } from 'react';
import { useParams, useNavigate } from 'react-router-dom';
import { motion } from 'framer-motion';
import { useAuthStore } from '../stores/authStore';
import { useWorkspaceStore } from '../stores/workspaceStore';
import ProjectCard from '../components/projects/ProjectCard';
import type { Workspace } from '../types';

const UserProfileFixed = () => {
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
      <div style={{
        minHeight: '100vh',
        backgroundColor: '#000',
        display: 'flex',
        alignItems: 'center',
        justifyContent: 'center'
      }}>
        <div style={{
          width: '48px',
          height: '48px',
          border: '3px solid rgba(59, 130, 246, 0.1)',
          borderTop: '3px solid #3b82f6',
          borderRadius: '50%',
          animation: 'spin 1s linear infinite'
        }}></div>
        <style>{`
          @keyframes spin {
            0% { transform: rotate(0deg); }
            100% { transform: rotate(360deg); }
          }
        `}</style>
      </div>
    );
  }

  if (!displayUser) {
    return (
      <div style={{
        minHeight: '100vh',
        backgroundColor: '#000',
        display: 'flex',
        alignItems: 'center',
        justifyContent: 'center',
        color: '#fff'
      }}>
        <div style={{ textAlign: 'center' }}>
          <h2 style={{
            fontSize: '24px',
            fontWeight: 'bold',
            marginBottom: '16px'
          }}>
            Profile Not Found
          </h2>
          <p style={{
            color: '#9ca3af',
            marginBottom: '24px'
          }}>
            The profile you're looking for doesn't exist.
          </p>
          <button
            onClick={() => navigate('/')}
            style={{
              padding: '12px 24px',
              backgroundColor: '#fff',
              color: '#000',
              fontWeight: '500',
              borderRadius: '8px',
              border: 'none',
              cursor: 'pointer'
            }}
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
    <div style={{
      minHeight: '100vh',
      backgroundColor: '#000',
      color: '#fff'
    }}>
      {/* Header */}
      <header style={{
        backgroundColor: '#000',
        borderBottom: '1px solid rgba(255, 255, 255, 0.1)'
      }}>
        <div style={{
          maxWidth: '1200px',
          margin: '0 auto',
          padding: '0 24px',
          height: '64px',
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'space-between'
        }}>
          <button
            onClick={() => navigate('/')}
            style={{
              fontSize: '18px',
              fontWeight: '600',
              color: '#60a5fa',
              background: 'none',
              border: 'none',
              cursor: 'pointer'
            }}
          >
            Buffalo Projects
          </button>
          <nav style={{
            display: 'flex',
            alignItems: 'center',
            gap: '32px'
          }}>
            <button
              onClick={() => navigate('/projects')}
              style={{
                color: '#9ca3af',
                background: 'none',
                border: 'none',
                cursor: 'pointer',
                fontSize: '14px'
              }}
            >
              Explore
            </button>
            {isOwnProfile ? (
              <button
                onClick={() => navigate('/dashboard')}
                style={{
                  color: '#9ca3af',
                  background: 'none',
                  border: 'none',
                  cursor: 'pointer',
                  fontSize: '14px'
                }}
              >
                Dashboard
              </button>
            ) : (
              <button
                onClick={() => navigate('/signin')}
                style={{
                  color: '#9ca3af',
                  background: 'none',
                  border: 'none',
                  cursor: 'pointer',
                  fontSize: '14px'
                }}
              >
                Sign In
              </button>
            )}
          </nav>
        </div>
      </header>

      {/* Profile Header */}
      <section style={{
        backgroundColor: 'rgba(255, 255, 255, 0.02)',
        padding: '48px 0'
      }}>
        <div style={{
          maxWidth: '1200px',
          margin: '0 auto',
          padding: '0 24px'
        }}>
          <div style={{
            display: 'flex',
            flexDirection: 'column',
            alignItems: 'flex-start',
            gap: '32px'
          }}>
            {/* Avatar */}
            <div style={{
              display: 'flex',
              alignItems: 'center',
              gap: '24px',
              width: '100%'
            }}>
              <div style={{ flexShrink: 0 }}>
                {displayUser.photoURL ? (
                  <img
                    src={displayUser.photoURL}
                    alt={getUserDisplayName()}
                    style={{
                      width: '96px',
                      height: '96px',
                      borderRadius: '50%',
                      objectFit: 'cover',
                      border: '4px solid rgba(255, 255, 255, 0.1)'
                    }}
                  />
                ) : (
                  <div style={{
                    width: '96px',
                    height: '96px',
                    borderRadius: '50%',
                    backgroundColor: '#3b82f6',
                    display: 'flex',
                    alignItems: 'center',
                    justifyContent: 'center',
                    color: '#fff',
                    fontSize: '32px',
                    fontWeight: 'bold',
                    border: '4px solid rgba(255, 255, 255, 0.1)'
                  }}>
                    {getInitials()}
                  </div>
                )}
              </div>

              {/* User Info */}
              <div style={{ flex: 1, minWidth: 0 }}>
                <h1 style={{
                  fontSize: '32px',
                  fontWeight: 'bold',
                  marginBottom: '8px'
                }}>
                  {getUserDisplayName()}
                </h1>

                {displayUser.bio && (
                  <p style={{
                    fontSize: '18px',
                    color: '#9ca3af',
                    marginBottom: '16px',
                    lineHeight: '1.5'
                  }}>
                    {displayUser.bio}
                  </p>
                )}

                <div style={{
                  display: 'flex',
                  flexWrap: 'wrap',
                  gap: '16px',
                  fontSize: '14px',
                  color: '#9ca3af',
                  marginBottom: '24px'
                }}>
                  {displayUser.buffaloConnection && (
                    <span style={{
                      display: 'flex',
                      alignItems: 'center',
                      gap: '4px'
                    }}>
                      <svg style={{ width: '16px', height: '16px' }} fill="none" viewBox="0 0 24 24" stroke="currentColor">
                        <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M17.657 16.657L13.414 20.9a1.998 1.998 0 01-2.827 0l-4.244-4.243a8 8 0 1111.314 0z" />
                        <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M15 11a3 3 0 11-6 0 3 3 0 016 0z" />
                      </svg>
                      {displayUser.buffaloConnection}
                    </span>
                  )}
                  <span style={{
                    display: 'flex',
                    alignItems: 'center',
                    gap: '4px'
                  }}>
                    <svg style={{ width: '16px', height: '16px' }} fill="none" viewBox="0 0 24 24" stroke="currentColor">
                      <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M8 7V3m8 4V3m-9 8h10M5 21h14a2 2 0 002-2V7a2 2 0 00-2-2H5a2 2 0 00-2 2v12a2 2 0 002 2z" />
                    </svg>
                    Joined {stats.joinedDate}
                  </span>
                  {displayUser.entrepreneurshipExperience && (
                    <span style={{
                      padding: '4px 8px',
                      backgroundColor: 'rgba(59, 130, 246, 0.1)',
                      color: '#60a5fa',
                      borderRadius: '12px',
                      fontSize: '12px',
                      fontWeight: '500',
                      textTransform: 'capitalize'
                    }}>
                      {displayUser.entrepreneurshipExperience.replace('_', ' ')}
                    </span>
                  )}
                </div>

                {/* Stats */}
                <div style={{
                  display: 'flex',
                  gap: '24px'
                }}>
                  <div style={{ textAlign: 'center' }}>
                    <div style={{
                      fontSize: '24px',
                      fontWeight: 'bold',
                      color: '#3b82f6'
                    }}>
                      {stats.startupProjects}
                    </div>
                    <div style={{
                      fontSize: '12px',
                      color: '#9ca3af'
                    }}>
                      Ventures
                    </div>
                  </div>
                  <div style={{ textAlign: 'center' }}>
                    <div style={{
                      fontSize: '24px',
                      fontWeight: 'bold',
                      color: '#fff'
                    }}>
                      {stats.publicProjects}
                    </div>
                    <div style={{
                      fontSize: '12px',
                      color: '#9ca3af'
                    }}>
                      Public
                    </div>
                  </div>
                  <div style={{ textAlign: 'center' }}>
                    <div style={{
                      fontSize: '24px',
                      fontWeight: 'bold',
                      color: '#fff'
                    }}>
                      {stats.totalPivots}
                    </div>
                    <div style={{
                      fontSize: '12px',
                      color: '#9ca3af'
                    }}>
                      Pivots
                    </div>
                  </div>
                  {stats.classProjects > 0 && (
                    <div style={{ textAlign: 'center' }}>
                      <div style={{
                        fontSize: '24px',
                        fontWeight: 'bold',
                        color: '#9ca3af'
                      }}>
                        {stats.classProjects}
                      </div>
                      <div style={{
                        fontSize: '12px',
                        color: '#9ca3af'
                      }}>
                        Class
                      </div>
                    </div>
                  )}
                </div>
              </div>

              {/* Actions */}
              {isOwnProfile && (
                <div style={{
                  display: 'flex',
                  gap: '8px'
                }}>
                  <button
                    onClick={() => setActiveTab('settings')}
                    style={{
                      padding: '12px 16px',
                      border: '1px solid rgba(255, 255, 255, 0.2)',
                      backgroundColor: 'transparent',
                      color: '#9ca3af',
                      fontWeight: '500',
                      borderRadius: '8px',
                      cursor: 'pointer',
                      fontSize: '14px'
                    }}
                  >
                    Edit Profile
                  </button>
                  <button
                    onClick={() => navigate('/create')}
                    style={{
                      padding: '12px 16px',
                      backgroundColor: '#3b82f6',
                      color: '#fff',
                      fontWeight: '500',
                      borderRadius: '8px',
                      border: 'none',
                      cursor: 'pointer',
                      fontSize: '14px'
                    }}
                  >
                    New Project
                  </button>
                </div>
              )}
            </div>
          </div>
        </div>
      </section>

      {/* Navigation Tabs */}
      <nav style={{
        borderBottom: '1px solid rgba(255, 255, 255, 0.1)',
        backgroundColor: '#000',
        position: 'sticky',
        top: '64px',
        zIndex: 10
      }}>
        <div style={{
          maxWidth: '1200px',
          margin: '0 auto',
          padding: '0 24px'
        }}>
          <div style={{
            display: 'flex',
            gap: '32px'
          }}>
            {[
              { id: 'ventures', label: 'Ventures', count: stats.startupProjects },
              ...(stats.classProjects > 0 ? [{ id: 'class', label: 'Class Work', count: stats.classProjects }] : []),
              { id: 'activity', label: 'Activity' },
              ...(isOwnProfile ? [{ id: 'settings', label: 'Settings' }] : [])
            ].map(tab => (
              <button
                key={tab.id}
                onClick={() => setActiveTab(tab.id as 'ventures' | 'class' | 'activity' | 'settings')}
                style={{
                  padding: '16px 4px',
                  borderBottom: activeTab === tab.id ? '2px solid #3b82f6' : '2px solid transparent',
                  color: activeTab === tab.id ? '#3b82f6' : '#9ca3af',
                  background: 'none',
                  border: 'none',
                  cursor: 'pointer',
                  fontSize: '14px',
                  fontWeight: '500',
                  display: 'flex',
                  alignItems: 'center',
                  gap: '4px'
                }}
              >
                {tab.label}
                {tab.count !== undefined && (
                  <span style={{
                    fontSize: '12px',
                    backgroundColor: 'rgba(255, 255, 255, 0.1)',
                    color: '#9ca3af',
                    padding: '2px 6px',
                    borderRadius: '10px'
                  }}>
                    {tab.count}
                  </span>
                )}
              </button>
            ))}
          </div>
        </div>
      </nav>

      {/* Content */}
      <div style={{
        maxWidth: '1200px',
        margin: '0 auto',
        padding: '32px 24px'
      }}>
        <motion.div
          key={activeTab}
          initial={{ opacity: 0, y: 20 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.3 }}
        >
          {activeTab === 'ventures' && (
            <div>
              {publicStartupProjects.length > 0 ? (
                <div style={{
                  display: 'grid',
                  gridTemplateColumns: 'repeat(auto-fit, minmax(300px, 1fr))',
                  gap: '24px'
                }}>
                  {publicStartupProjects.map((project, index) => (
                    <ProjectCard key={project.code} workspace={project} index={index} />
                  ))}
                </div>
              ) : (
                <div style={{
                  textAlign: 'center',
                  padding: '48px 0'
                }}>
                  <div style={{
                    fontSize: '48px',
                    marginBottom: '16px'
                  }}>
                    🚀
                  </div>
                  <h3 style={{
                    fontSize: '20px',
                    fontWeight: '600',
                    marginBottom: '8px'
                  }}>
                    {isOwnProfile ? 'No Public Ventures Yet' : 'No Public Ventures'}
                  </h3>
                  <p style={{
                    color: '#9ca3af',
                    marginBottom: '24px',
                    lineHeight: '1.5'
                  }}>
                    {isOwnProfile
                      ? 'Share your entrepreneurial ventures with the Buffalo startup community.'
                      : 'This entrepreneur hasn\'t shared any public ventures yet.'
                    }
                  </p>
                  {isOwnProfile && (
                    <button
                      onClick={() => navigate('/create')}
                      style={{
                        padding: '12px 24px',
                        backgroundColor: '#3b82f6',
                        color: '#fff',
                        fontWeight: '500',
                        borderRadius: '8px',
                        border: 'none',
                        cursor: 'pointer'
                      }}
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
                <div style={{
                  display: 'grid',
                  gridTemplateColumns: 'repeat(auto-fit, minmax(300px, 1fr))',
                  gap: '24px'
                }}>
                  {classProjects.map((project, index) => (
                    <ProjectCard key={project.code} workspace={project} index={index} />
                  ))}
                </div>
              ) : (
                <div style={{
                  textAlign: 'center',
                  padding: '48px 0'
                }}>
                  <div style={{
                    fontSize: '48px',
                    marginBottom: '16px'
                  }}>
                    🎓
                  </div>
                  <h3 style={{
                    fontSize: '20px',
                    fontWeight: '600',
                    marginBottom: '8px'
                  }}>
                    No Class Projects
                  </h3>
                  <p style={{ color: '#9ca3af' }}>
                    Academic projects will appear here when available.
                  </p>
                </div>
              )}
            </div>
          )}

          {activeTab === 'activity' && (
            <div style={{
              textAlign: 'center',
              padding: '48px 0'
            }}>
              <div style={{
                fontSize: '48px',
                marginBottom: '16px'
              }}>
                📈
              </div>
              <h3 style={{
                fontSize: '20px',
                fontWeight: '600',
                marginBottom: '8px'
              }}>
                Activity Timeline
              </h3>
              <p style={{ color: '#9ca3af' }}>
                Coming soon - track pivots, milestones, and achievements.
              </p>
            </div>
          )}

          {activeTab === 'settings' && isOwnProfile && (
            <div style={{ maxWidth: '600px' }}>
              <h2 style={{
                fontSize: '24px',
                fontWeight: 'bold',
                marginBottom: '24px'
              }}>
                Profile Settings
              </h2>
              <div style={{
                display: 'flex',
                flexDirection: 'column',
                gap: '24px'
              }}>
                <div style={{
                  backgroundColor: 'rgba(255, 255, 255, 0.05)',
                  padding: '24px',
                  borderRadius: '12px'
                }}>
                  <h3 style={{
                    fontSize: '18px',
                    fontWeight: '600',
                    marginBottom: '16px'
                  }}>
                    Profile Information
                  </h3>
                  <p style={{
                    color: '#9ca3af',
                    marginBottom: '16px'
                  }}>
                    Update your profile information, bio, and Buffalo connection details.
                  </p>
                  <button style={{
                    padding: '12px 16px',
                    backgroundColor: '#3b82f6',
                    color: '#fff',
                    fontWeight: '500',
                    borderRadius: '8px',
                    border: 'none',
                    cursor: 'pointer'
                  }}>
                    Edit Profile
                  </button>
                </div>

                <div style={{
                  backgroundColor: 'rgba(255, 255, 255, 0.05)',
                  padding: '24px',
                  borderRadius: '12px'
                }}>
                  <h3 style={{
                    fontSize: '18px',
                    fontWeight: '600',
                    marginBottom: '16px'
                  }}>
                    Privacy & Sharing
                  </h3>
                  <p style={{
                    color: '#9ca3af',
                    marginBottom: '16px'
                  }}>
                    Control what information is visible on your public profile.
                  </p>
                  <button style={{
                    padding: '12px 16px',
                    border: '1px solid rgba(255, 255, 255, 0.2)',
                    backgroundColor: 'transparent',
                    color: '#9ca3af',
                    fontWeight: '500',
                    borderRadius: '8px',
                    cursor: 'pointer'
                  }}>
                    Privacy Settings
                  </button>
                </div>
              </div>
            </div>
          )}
        </motion.div>
      </div>

      {/* Mobile responsive styles */}
      <style>{`
        @media (max-width: 768px) {
          .profile-header {
            flex-direction: column !important;
            text-align: center !important;
          }

          .profile-actions {
            flex-direction: column !important;
            width: 100% !important;
          }

          .profile-stats {
            justify-content: center !important;
          }

          .profile-tabs {
            flex-wrap: wrap !important;
            gap: 16px !important;
          }

          .profile-content-grid {
            grid-template-columns: 1fr !important;
          }
        }
      `}</style>
    </div>
  );
};

export default UserProfileFixed;