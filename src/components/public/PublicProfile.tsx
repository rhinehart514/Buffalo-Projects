import React, { useState, useEffect } from 'react';
import { PublicProfile as PublicProfileType } from '../../types';
import { getEmbedConfig, isEmbedUrlSafe } from '../../utils/embedUtils';
import { EmbedRenderer } from './EmbedRenderer';
import { Button } from '../ui/Button';
import { Card } from '../ui/Card';
import { formatRelativeTime } from '../../lib/utils';
import BusinessModelCanvas from '../tools/BusinessModelCanvas';

interface PublicProfileProps {
  profile: PublicProfileType;
  onEdit?: () => void;
  isOwner?: boolean;
}

export const PublicProfile: React.FC<PublicProfileProps> = ({
  profile,
  onEdit,
  isOwner = false
}) => {
  const [activeTab, setActiveTab] = useState<'overview' | 'embeds' | 'canvas' | 'team'>('overview');
  const [likes, setLikes] = useState(profile.likes);
  const [hasLiked, setHasLiked] = useState(false);

  useEffect(() => {
    // Check if user has already liked
    const likedProfiles = JSON.parse(localStorage.getItem('likedProfiles') || '[]');
    setHasLiked(likedProfiles.includes(profile.code));
  }, [profile.code]);

  const handleLike = () => {
    if (hasLiked) { return; }

    setLikes(prev => prev + 1);
    setHasLiked(true);

    // Store in localStorage
    const likedProfiles = JSON.parse(localStorage.getItem('likedProfiles') || '[]');
    likedProfiles.push(profile.code);
    localStorage.setItem('likedProfiles', JSON.stringify(likedProfiles));

    // TODO: Update in database when backend is ready
  };

  const renderEmbeds = () => {
    const embeds = [];

    // Framer embed
    if (profile.embeds.framer?.url && isEmbedUrlSafe(profile.embeds.framer.url)) {
      const config = getEmbedConfig(profile.embeds.framer.url);
      embeds.push(
        <div key="framer" className="mb-8">
          <EmbedRenderer
            config={config}
            title={profile.embeds.framer.title || 'Framer Component'}
            description={profile.embeds.framer.description}
          />
        </div>
      );
    }

    // Figma embed
    if (profile.embeds.figma?.url && isEmbedUrlSafe(profile.embeds.figma.url)) {
      const config = getEmbedConfig(profile.embeds.figma.url);
      embeds.push(
        <div key="figma" className="mb-8">
          <EmbedRenderer
            config={config}
            title={profile.embeds.figma.title || 'Figma Design'}
          />
        </div>
      );
    }

    // YouTube embed
    if (profile.embeds.youtube?.url && isEmbedUrlSafe(profile.embeds.youtube.url)) {
      const config = getEmbedConfig(profile.embeds.youtube.url);
      embeds.push(
        <div key="youtube" className="mb-8">
          <EmbedRenderer
            config={config}
            title="Demo Video"
          />
        </div>
      );
    }

    // CodePen embed
    if (profile.embeds.codepen?.url && isEmbedUrlSafe(profile.embeds.codepen.url)) {
      const config = getEmbedConfig(profile.embeds.codepen.url);
      embeds.push(
        <div key="codepen" className="mb-8">
          <EmbedRenderer
            config={config}
            title="Interactive Demo"
          />
        </div>
      );
    }

    return embeds.length > 0 ? embeds : (
      <div className="text-center py-12">
        <p className="text-zinc-500">No embeds added yet</p>
        {isOwner && (
          <Button onClick={onEdit} className="mt-4">
            Add Embeds
          </Button>
        )}
      </div>
    );
  };

  return (
    <div className="min-h-screen bg-black">
      {/* Hero Section */}
      <div className="relative h-64 bg-gradient-to-b from-zinc-900 to-black">
        {profile.assets?.coverImage && (
          <img
            src={profile.assets.coverImage}
            alt="Cover"
            className="absolute inset-0 w-full h-full object-cover opacity-30"
          />
        )}
        <div className="absolute inset-0 bg-gradient-to-t from-black to-transparent" />

        <div className="relative max-w-6xl mx-auto px-6 h-full flex items-end pb-8">
          <div className="flex items-end justify-between w-full">
            <div className="flex items-center space-x-6">
              {profile.assets?.logo && (
                <img
                  src={profile.assets.logo}
                  alt={profile.projectName}
                  className="w-24 h-24 rounded-lg border-2 border-zinc-800 bg-black"
                />
              )}
              <div>
                <h1 className="text-3xl font-bold text-white mb-2">
                  {profile.projectName}
                </h1>
                <div className="flex items-center space-x-4 text-sm">
                  <span className="text-zinc-400">{profile.creator || 'Anonymous'}</span>
                  <span className="text-zinc-600">•</span>
                  <span className="text-zinc-400 capitalize">{profile.category}</span>
                  <span className="text-zinc-600">•</span>
                  <span className="text-zinc-400">{profile.stage}</span>
                  {profile.location && (
                    <>
                      <span className="text-zinc-600">•</span>
                      <span className="text-zinc-400 capitalize">📍 {profile.location}</span>
                    </>
                  )}
                </div>
              </div>
            </div>

            <div className="flex items-center space-x-3">
              <Button
                variant="outline"
                onClick={handleLike}
                disabled={hasLiked}
              >
                {hasLiked ? '❤️' : '🤍'} {likes}
              </Button>
              {isOwner && (
                <Button variant="primary" onClick={onEdit}>
                  Edit Profile
                </Button>
              )}
            </div>
          </div>
        </div>
      </div>

      {/* Navigation Tabs */}
      <div className="bg-zinc-900 border-b border-zinc-800 sticky top-0 z-10">
        <div className="max-w-6xl mx-auto px-6">
          <div className="flex space-x-8">
            {['overview', 'embeds', 'canvas', 'team'].map((tab) => (
              <button
                key={tab}
                onClick={() => setActiveTab(tab as any)}
                className={`py-3 px-1 border-b-2 transition-colors capitalize ${
                  activeTab === tab
                    ? 'border-[#0070f3] text-white'
                    : 'border-transparent text-zinc-400 hover:text-white'
                }`}
              >
                {tab === 'embeds' ? '🔗 Embeds' :
                 tab === 'canvas' ? '📊 Canvas' :
                 tab === 'team' ? '👥 Team' :
                 '📋 Overview'}
              </button>
            ))}
          </div>
        </div>
      </div>

      {/* Content */}
      <div className="max-w-6xl mx-auto px-6 py-8">
        {activeTab === 'overview' && (
          <div className="grid grid-cols-1 lg:grid-cols-3 gap-8">
            <div className="lg:col-span-2 space-y-6">
              {/* Description */}
              <Card className="p-6 bg-zinc-900 border-zinc-800">
                <h2 className="text-lg font-semibold text-white mb-3">About</h2>
                <p className="text-zinc-300 leading-relaxed">
                  {profile.description || 'No description provided'}
                </p>
              </Card>

              {/* Milestones */}
              {profile.projectData.milestones && profile.projectData.milestones.length > 0 && (
                <Card className="p-6 bg-zinc-900 border-zinc-800">
                  <h2 className="text-lg font-semibold text-white mb-4">Milestones</h2>
                  <div className="space-y-4">
                    {profile.projectData.milestones.map((milestone, idx) => (
                      <div key={idx} className="flex items-start space-x-3">
                        <div className="w-2 h-2 rounded-full bg-[#0070f3] mt-2" />
                        <div className="flex-1">
                          <h3 className="font-medium text-white">{milestone.title}</h3>
                          <p className="text-sm text-zinc-400 mt-1">{milestone.description}</p>
                          <p className="text-xs text-zinc-600 mt-1">{milestone.date}</p>
                        </div>
                      </div>
                    ))}
                  </div>
                </Card>
              )}

              {/* Screenshots */}
              {profile.assets?.screenshots && profile.assets.screenshots.length > 0 && (
                <Card className="p-6 bg-zinc-900 border-zinc-800">
                  <h2 className="text-lg font-semibold text-white mb-4">Screenshots</h2>
                  <div className="grid grid-cols-2 gap-4">
                    {profile.assets.screenshots.map((screenshot, idx) => (
                      <img
                        key={idx}
                        src={screenshot}
                        alt={`Screenshot ${idx + 1}`}
                        className="rounded-lg border border-zinc-800 hover:scale-105 transition-transform cursor-pointer"
                        onClick={() => window.open(screenshot, '_blank')}
                      />
                    ))}
                  </div>
                </Card>
              )}
            </div>

            {/* Sidebar */}
            <div className="space-y-6">
              {/* Quick Links */}
              <Card className="p-6 bg-zinc-900 border-zinc-800">
                <h3 className="text-sm font-semibold text-white mb-4">Links</h3>
                <div className="space-y-2">
                  {profile.embeds.website && (
                    <a
                      href={profile.embeds.website}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="flex items-center text-sm text-zinc-400 hover:text-white transition-colors"
                    >
                      🌐 Website
                    </a>
                  )}
                  {profile.embeds.demo && (
                    <a
                      href={profile.embeds.demo}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="flex items-center text-sm text-zinc-400 hover:text-white transition-colors"
                    >
                      🚀 Live Demo
                    </a>
                  )}
                  {profile.embeds.github?.repoUrl && (
                    <a
                      href={profile.embeds.github.repoUrl}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="flex items-center text-sm text-zinc-400 hover:text-white transition-colors"
                    >
                      💻 GitHub
                    </a>
                  )}
                  {profile.embeds.pitch && (
                    <a
                      href={profile.embeds.pitch}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="flex items-center text-sm text-zinc-400 hover:text-white transition-colors"
                    >
                      📊 Pitch Deck
                    </a>
                  )}
                </div>
              </Card>

              {/* Stats */}
              <Card className="p-6 bg-zinc-900 border-zinc-800">
                <h3 className="text-sm font-semibold text-white mb-4">Stats</h3>
                <div className="space-y-3">
                  <div className="flex items-center justify-between">
                    <span className="text-sm text-zinc-400">Views</span>
                    <span className="text-sm text-white font-medium">{profile.views}</span>
                  </div>
                  <div className="flex items-center justify-between">
                    <span className="text-sm text-zinc-400">Likes</span>
                    <span className="text-sm text-white font-medium">{likes}</span>
                  </div>
                  <div className="flex items-center justify-between">
                    <span className="text-sm text-zinc-400">Pivots</span>
                    <span className="text-sm text-white font-medium">
                      {profile.projectData.pivotHistory?.length || 0}
                    </span>
                  </div>
                  <div className="flex items-center justify-between">
                    <span className="text-sm text-zinc-400">Updated</span>
                    <span className="text-sm text-white font-medium">
                      {formatRelativeTime(profile.lastModified)}
                    </span>
                  </div>
                </div>
              </Card>

              {/* Tags */}
              {profile.tags.length > 0 && (
                <Card className="p-6 bg-zinc-900 border-zinc-800">
                  <h3 className="text-sm font-semibold text-white mb-3">Tags</h3>
                  <div className="flex flex-wrap gap-2">
                    {profile.tags.map((tag) => (
                      <span
                        key={tag}
                        className="px-2 py-1 bg-zinc-800 text-zinc-300 text-xs rounded-full"
                      >
                        {tag}
                      </span>
                    ))}
                  </div>
                </Card>
              )}
            </div>
          </div>
        )}

        {activeTab === 'embeds' && (
          <div className="max-w-4xl mx-auto">
            {renderEmbeds()}
          </div>
        )}

        {activeTab === 'canvas' && (
          <div>
            {profile.projectData.bmcData ? (
              <BusinessModelCanvas
                projectCode={profile.code}
                initialData={profile.projectData.bmcData}
                onStateChange={() => {}}
                className="max-w-full"
              />
            ) : (
              <div className="text-center py-12">
                <p className="text-zinc-500">No Business Model Canvas data available</p>
              </div>
            )}
          </div>
        )}

        {activeTab === 'team' && (
          <div className="max-w-3xl mx-auto">
            {profile.projectData.teamMembers && profile.projectData.teamMembers.length > 0 ? (
              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                {profile.projectData.teamMembers.map((member, idx) => (
                  <Card key={idx} className="p-6 bg-zinc-900 border-zinc-800">
                    <h3 className="font-semibold text-white mb-1">{member.name}</h3>
                    <p className="text-sm text-zinc-400 mb-3">{member.role}</p>
                    {member.linkedin && (
                      <a
                        href={member.linkedin}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="text-sm text-[#0070f3] hover:underline"
                      >
                        LinkedIn →
                      </a>
                    )}
                  </Card>
                ))}
              </div>
            ) : (
              <div className="text-center py-12">
                <p className="text-zinc-500">No team members listed</p>
                {isOwner && (
                  <Button onClick={onEdit} className="mt-4">
                    Add Team Members
                  </Button>
                )}
              </div>
            )}
          </div>
        )}
      </div>
    </div>
  );
};