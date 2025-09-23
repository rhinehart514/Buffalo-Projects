import { useState, useEffect } from 'react';
import { motion } from 'framer-motion';
import { useNavigate } from 'react-router-dom';
import { Workspace } from '../../types';

interface PublicProjectValueProps {
  workspace: Workspace;
  onClose: () => void;
}

interface MentorProfile {
  id: string;
  name: string;
  expertise: string[];
  company?: string;
  linkedIn?: string;
  availability: 'available' | 'busy' | 'offline';
  mentoringSessions: number;
  rating: number;
}

interface ProjectEngagement {
  views: number;
  uniqueVisitors: number;
  avgTimeSpent: string;
  topReferrers: string[];
  peakTrafficTime: string;
  conversionRate: number; // % who clicked external links
}

const PublicProjectValue = ({ workspace, onClose }: PublicProjectValueProps) => {
  const navigate = useNavigate();
  const [activeTab, setActiveTab] = useState<'analytics' | 'mentors' | 'promotion'>('analytics');
  const [mentorRequests, setMentorRequests] = useState<MentorProfile[]>([]);
  const [engagement, setEngagement] = useState<ProjectEngagement | null>(null);
  const [promotionEligible, setPromotionEligible] = useState(false);

  useEffect(() => {
    // Check promotion eligibility based on engagement
    const checkEligibility = () => {
      const views = workspace.viewCount || 0;
      const likes = workspace.likeCount || 0;
      const completeness = calculateCompleteness();

      // Projects become eligible for promotion after:
      // - 50+ views OR
      // - 10+ likes OR
      // - 80%+ profile completeness
      setPromotionEligible(views >= 50 || likes >= 10 || completeness >= 80);
    };

    checkEligibility();
    loadEngagementData();
    loadMentorRequests();
  }, [workspace]);

  const calculateCompleteness = () => {
    let score = 0;
    const checks = [
      workspace.description?.length > 50,
      workspace.publicLink,
      workspace.githubStats,
      (workspace as any).techStack?.length > 0,
      (workspace as any).screenshots?.length > 0,
      workspace.bmcData && Object.values(workspace.bmcData).filter(v => v).length > 5,
      workspace.pivots?.length > 0,
      workspace.journal?.length > 2
    ];

    score = (checks.filter(Boolean).length / checks.length) * 100;
    return Math.round(score);
  };

  const loadEngagementData = () => {
    // Simulate loading real engagement data
    setEngagement({
      views: workspace.viewCount || Math.floor(Math.random() * 500),
      uniqueVisitors: Math.floor((workspace.viewCount || 0) * 0.7),
      avgTimeSpent: '2m 34s',
      topReferrers: ['LinkedIn', 'Google', 'Buffalo Projects Home'],
      peakTrafficTime: 'Weekdays 2-4 PM',
      conversionRate: 12.5
    });
  };

  const loadMentorRequests = () => {
    // Simulate mentor interest based on project quality
    const mockMentors: MentorProfile[] = [];

    if (workspace.githubStats && workspace.githubStats.stars > 10) {
      mockMentors.push({
        id: '1',
        name: 'Sarah Chen',
        expertise: ['Technical Architecture', 'Scaling'],
        company: 'Former Stripe',
        linkedIn: 'https://linkedin.com/in/sarahchen',
        availability: 'available',
        mentoringSessions: 47,
        rating: 4.8
      });
    }

    if (workspace.category === 'startup' || workspace.category === 'enterprise') {
      mockMentors.push({
        id: '2',
        name: 'Mike Rodriguez',
        expertise: ['Go-to-Market', 'Sales'],
        company: '43North Alumni',
        availability: 'available',
        mentoringSessions: 23,
        rating: 4.9
      });
    }

    setMentorRequests(mockMentors);
  };

  const getPromotionTier = () => {
    const views = workspace.viewCount || 0;
    const likes = workspace.likeCount || 0;

    if (views > 1000 || likes > 100) {return 'platinum';}
    if (views > 500 || likes > 50) {return 'gold';}
    if (views > 100 || likes > 20) {return 'silver';}
    return 'bronze';
  };

  return (
    <motion.div
      initial={{ opacity: 0 }}
      animate={{ opacity: 1 }}
      exit={{ opacity: 0 }}
      className="fixed inset-0 bg-black/80 backdrop-blur-sm z-50 flex items-center justify-center p-4"
      onClick={onClose}
    >
      <motion.div
        initial={{ scale: 0.9, y: 20 }}
        animate={{ scale: 1, y: 0 }}
        exit={{ scale: 0.9, y: 20 }}
        className="bg-zinc-900 rounded-2xl max-w-4xl w-full max-h-[90vh] overflow-hidden"
        onClick={e => e.stopPropagation()}
      >
        {/* Header */}
        <div className="border-b border-zinc-800 p-6">
          <div className="flex items-center justify-between mb-4">
            <h2 className="text-2xl font-bold text-white">
              Public Project Dashboard
            </h2>
            <button
              onClick={onClose}
              className="p-2 hover:bg-zinc-800 rounded-lg transition-colors"
            >
              <svg className="w-5 h-5 text-zinc-400" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M6 18L18 6M6 6l12 12" />
              </svg>
            </button>
          </div>

          {/* Project Status Bar */}
          <div className="flex items-center gap-6 text-sm">
            <div>
              <span className="text-zinc-500">Status:</span>
              <span className="ml-2 text-green-400 font-medium">Public</span>
            </div>
            <div>
              <span className="text-zinc-500">Profile Completeness:</span>
              <span className="ml-2 text-white font-medium">{calculateCompleteness()}%</span>
            </div>
            <div>
              <span className="text-zinc-500">Promotion Tier:</span>
              <span className={`ml-2 font-medium ${
                getPromotionTier() === 'platinum' ? 'text-purple-400' :
                getPromotionTier() === 'gold' ? 'text-yellow-400' :
                getPromotionTier() === 'silver' ? 'text-gray-400' :
                'text-orange-400'
              }`}>
                {getPromotionTier().toUpperCase()}
              </span>
            </div>
          </div>
        </div>

        {/* Tabs */}
        <div className="flex border-b border-zinc-800">
          {(['analytics', 'mentors', 'promotion'] as const).map(tab => (
            <button
              key={tab}
              onClick={() => setActiveTab(tab)}
              className={`flex-1 py-4 px-6 text-sm font-medium transition-colors relative ${
                activeTab === tab ? 'text-white' : 'text-zinc-500 hover:text-zinc-300'
              }`}
            >
              {tab.charAt(0).toUpperCase() + tab.slice(1)}
              {tab === 'mentors' && mentorRequests.length > 0 && (
                <span className="ml-2 px-2 py-0.5 bg-blue-500 text-white text-xs rounded-full">
                  {mentorRequests.length}
                </span>
              )}
              {activeTab === tab && (
                <div className="absolute bottom-0 left-0 right-0 h-0.5 bg-blue-400" />
              )}
            </button>
          ))}
        </div>

        {/* Content */}
        <div className="p-6 overflow-y-auto max-h-[60vh]">
          {activeTab === 'analytics' && engagement && (
            <div className="space-y-6">
              <div className="grid grid-cols-3 gap-4">
                <div className="bg-zinc-800/50 rounded-xl p-4">
                  <div className="text-3xl font-bold text-white">{engagement.views}</div>
                  <div className="text-sm text-zinc-400 mt-1">Total Views</div>
                  <div className="text-xs text-green-400 mt-2">↑ 23% this week</div>
                </div>
                <div className="bg-zinc-800/50 rounded-xl p-4">
                  <div className="text-3xl font-bold text-white">{engagement.uniqueVisitors}</div>
                  <div className="text-sm text-zinc-400 mt-1">Unique Visitors</div>
                  <div className="text-xs text-blue-400 mt-2">{engagement.avgTimeSpent} avg</div>
                </div>
                <div className="bg-zinc-800/50 rounded-xl p-4">
                  <div className="text-3xl font-bold text-white">{engagement.conversionRate}%</div>
                  <div className="text-sm text-zinc-400 mt-1">Click-through Rate</div>
                  <div className="text-xs text-purple-400 mt-2">To external links</div>
                </div>
              </div>

              <div className="bg-zinc-800/50 rounded-xl p-4">
                <h3 className="text-lg font-semibold text-white mb-3">Traffic Sources</h3>
                <div className="space-y-2">
                  {engagement.topReferrers.map(source => (
                    <div key={source} className="flex items-center justify-between">
                      <span className="text-zinc-300">{source}</span>
                      <div className="w-32 bg-zinc-700 rounded-full h-2 overflow-hidden">
                        <div
                          className="h-full bg-gradient-to-r from-blue-500 to-cyan-500"
                          style={{ width: `${Math.random() * 100}%` }}
                        />
                      </div>
                    </div>
                  ))}
                </div>
              </div>

              <div className="bg-gradient-to-r from-blue-500/10 to-purple-500/10 rounded-xl p-4 border border-blue-500/20">
                <h3 className="text-lg font-semibold text-white mb-2">💡 Growth Tip</h3>
                <p className="text-zinc-300 text-sm">
                  Your peak traffic is during {engagement.peakTrafficTime}. Consider posting updates
                  during this time for maximum engagement.
                </p>
              </div>
            </div>
          )}

          {activeTab === 'mentors' && (
            <div className="space-y-4">
              {mentorRequests.length > 0 ? (
                <>
                  <div className="bg-green-500/10 border border-green-500/20 rounded-xl p-4 mb-6">
                    <p className="text-green-400 text-sm">
                      🎉 {mentorRequests.length} mentor{mentorRequests.length > 1 ? 's are' : ' is'} interested in your project!
                    </p>
                  </div>

                  {mentorRequests.map(mentor => (
                    <div key={mentor.id} className="bg-zinc-800/50 rounded-xl p-6 hover:bg-zinc-800/70 transition-colors">
                      <div className="flex items-start justify-between">
                        <div className="flex-1">
                          <div className="flex items-center gap-3 mb-2">
                            <div className="w-12 h-12 rounded-full bg-gradient-to-br from-blue-500 to-purple-500" />
                            <div>
                              <h3 className="text-lg font-semibold text-white">{mentor.name}</h3>
                              <p className="text-sm text-zinc-400">{mentor.company}</p>
                            </div>
                            <span className={`px-2 py-1 rounded-full text-xs ${
                              mentor.availability === 'available'
                                ? 'bg-green-500/20 text-green-400'
                                : 'bg-yellow-500/20 text-yellow-400'
                            }`}>
                              {mentor.availability}
                            </span>
                          </div>

                          <div className="flex flex-wrap gap-2 mb-3">
                            {mentor.expertise.map(skill => (
                              <span key={skill} className="px-3 py-1 bg-zinc-700 rounded-lg text-xs text-zinc-300">
                                {skill}
                              </span>
                            ))}
                          </div>

                          <div className="flex items-center gap-4 text-sm text-zinc-400">
                            <span>⭐ {mentor.rating}/5.0</span>
                            <span>{mentor.mentoringSessions} sessions</span>
                            {mentor.linkedIn && (
                              <a href={mentor.linkedIn} className="text-blue-400 hover:underline">
                                LinkedIn →
                              </a>
                            )}
                          </div>
                        </div>

                        <button className="px-4 py-2 bg-blue-500 text-white rounded-lg hover:bg-blue-600 transition-colors text-sm font-medium">
                          Connect
                        </button>
                      </div>
                    </div>
                  ))}
                </>
              ) : (
                <div className="text-center py-12">
                  <div className="text-6xl mb-4">🎯</div>
                  <h3 className="text-xl font-semibold text-white mb-2">No mentor requests yet</h3>
                  <p className="text-zinc-400 mb-6">
                    Mentors are matched based on project quality and engagement.
                  </p>
                  <div className="bg-zinc-800/50 rounded-xl p-4 text-left max-w-md mx-auto">
                    <p className="text-sm text-zinc-300 font-medium mb-2">To attract mentors:</p>
                    <ul className="space-y-1 text-sm text-zinc-400">
                      <li>• Complete your project profile (currently {calculateCompleteness()}%)</li>
                      <li>• Get 50+ views or 10+ likes</li>
                      <li>• Add GitHub stats or live demo</li>
                      <li>• Document your pivots and learnings</li>
                    </ul>
                  </div>
                </div>
              )}
            </div>
          )}

          {activeTab === 'promotion' && (
            <div className="space-y-6">
              {promotionEligible ? (
                <>
                  <div className="bg-gradient-to-r from-yellow-500/10 to-orange-500/10 border border-yellow-500/20 rounded-xl p-6">
                    <h3 className="text-xl font-semibold text-white mb-2">
                      🚀 Your project is eligible for promotion!
                    </h3>
                    <p className="text-zinc-300 mb-4">
                      Based on your engagement metrics, you can now access our promotion tools.
                    </p>

                    <div className="grid grid-cols-2 gap-4">
                      <button className="p-4 bg-zinc-800 rounded-lg hover:bg-zinc-700 transition-colors text-left">
                        <div className="text-2xl mb-2">📱</div>
                        <div className="font-medium text-white">Social Media Kit</div>
                        <div className="text-xs text-zinc-400 mt-1">Generate posts for LinkedIn, Twitter</div>
                      </button>

                      <button className="p-4 bg-zinc-800 rounded-lg hover:bg-zinc-700 transition-colors text-left">
                        <div className="text-2xl mb-2">📧</div>
                        <div className="font-medium text-white">Email Template</div>
                        <div className="text-xs text-zinc-400 mt-1">Reach out to investors, partners</div>
                      </button>

                      <button className="p-4 bg-zinc-800 rounded-lg hover:bg-zinc-700 transition-colors text-left">
                        <div className="text-2xl mb-2">🎯</div>
                        <div className="font-medium text-white">Feature Request</div>
                        <div className="text-xs text-zinc-400 mt-1">Get featured on homepage</div>
                      </button>

                      <button className="p-4 bg-zinc-800 rounded-lg hover:bg-zinc-700 transition-colors text-left">
                        <div className="text-2xl mb-2">🏆</div>
                        <div className="font-medium text-white">43North Prep</div>
                        <div className="text-xs text-zinc-400 mt-1">Application assistance</div>
                      </button>
                    </div>
                  </div>

                  <div className="bg-zinc-800/50 rounded-xl p-4">
                    <h3 className="text-lg font-semibold text-white mb-3">Promotion History</h3>
                    <div className="space-y-2 text-sm">
                      <div className="flex items-center justify-between text-zinc-300">
                        <span>Featured on Homepage</span>
                        <span className="text-zinc-500">Not yet</span>
                      </div>
                      <div className="flex items-center justify-between text-zinc-300">
                        <span>Newsletter Mention</span>
                        <span className="text-zinc-500">Not yet</span>
                      </div>
                      <div className="flex items-center justify-between text-zinc-300">
                        <span>Social Media Post</span>
                        <span className="text-zinc-500">Not yet</span>
                      </div>
                    </div>
                  </div>
                </>
              ) : (
                <div className="text-center py-12">
                  <div className="text-6xl mb-4">🎪</div>
                  <h3 className="text-xl font-semibold text-white mb-2">Unlock Promotion Tools</h3>
                  <p className="text-zinc-400 mb-6">
                    Build your audience to access Buffalo Projects promotion features
                  </p>

                  <div className="bg-zinc-800/50 rounded-xl p-6 max-w-md mx-auto">
                    <h4 className="font-medium text-white mb-3">Requirements (need one):</h4>
                    <div className="space-y-3">
                      <div className="flex items-center justify-between">
                        <span className="text-sm text-zinc-300">50+ project views</span>
                        <span className={`text-sm ${(workspace.viewCount || 0) >= 50 ? 'text-green-400' : 'text-zinc-500'}`}>
                          {(workspace.viewCount || 0)}/50
                        </span>
                      </div>
                      <div className="flex items-center justify-between">
                        <span className="text-sm text-zinc-300">10+ likes</span>
                        <span className={`text-sm ${(workspace.likeCount || 0) >= 10 ? 'text-green-400' : 'text-zinc-500'}`}>
                          {(workspace.likeCount || 0)}/10
                        </span>
                      </div>
                      <div className="flex items-center justify-between">
                        <span className="text-sm text-zinc-300">80%+ profile complete</span>
                        <span className={`text-sm ${calculateCompleteness() >= 80 ? 'text-green-400' : 'text-zinc-500'}`}>
                          {calculateCompleteness()}%
                        </span>
                      </div>
                    </div>
                  </div>
                </div>
              )}
            </div>
          )}
        </div>

        {/* Footer */}
        <div className="border-t border-zinc-800 p-6">
          <div className="flex items-center justify-between">
            <p className="text-sm text-zinc-500">
              Making your project public helps the Buffalo ecosystem grow
            </p>
            <div className="flex items-center gap-3">
              <button
                onClick={() => navigate(`/workspace/${workspace.code}/settings`)}
                className="px-4 py-2 text-zinc-300 hover:text-white transition-colors"
              >
                Settings
              </button>
              <button
                onClick={() => navigate(`/showcase/${workspace.code}`)}
                className="px-4 py-2 bg-blue-500 text-white rounded-lg hover:bg-blue-600 transition-colors"
              >
                View Public Profile
              </button>
            </div>
          </div>
        </div>
      </motion.div>
    </motion.div>
  );
};

export default PublicProjectValue;