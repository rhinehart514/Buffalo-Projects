import React, { useState, useMemo } from 'react';
import { motion } from 'framer-motion';
import { Workspace } from '../../types';

interface DashboardProps {
  workspace: Workspace;
  onToolSelect: (tool: string) => void;
}

const ProfessionalDashboard: React.FC<DashboardProps> = ({ workspace, onToolSelect }) => {
  const [selectedTimeRange, setSelectedTimeRange] = useState<'7d' | '30d' | 'all'>('30d');
  // const [expandedSection, setExpandedSection] = useState<string | null>(null);

  // Calculate comprehensive metrics
  const metrics = useMemo(() => {
    const bmcCompletion = Object.values(workspace.bmcData || {})
      .filter(v => v && v.trim().length > 0).length;
    const leanCompletion = Object.values(workspace.leanCanvasData || {})
      .filter(v => v && v?.trim?.()?.length > 0).length;

    const totalDays = Math.floor(
      (Date.now() - new Date(workspace.createdAt).getTime()) / (1000 * 60 * 60 * 24)
    );

    const avgWordsPerSection = Object.values(workspace.bmcData || {})
      .filter(v => v && v.trim().length > 0)
      .reduce((acc, v) => acc + v.split(' ').length, 0) / (bmcCompletion || 1);

    return {
      projectHealth: calculateProjectHealth(workspace),
      completionRate: Math.round(((bmcCompletion + leanCompletion) / 18) * 100),
      totalActiveDays: totalDays || 1,
      documentsCount: workspace.documents?.length || 0,
      interviewsCount: workspace.interviews?.length || 0,
      journalEntries: workspace.journal?.length || 0,
      pivotsCount: workspace.pivots?.length || 0,
      avgWordsPerSection: Math.round(avgWordsPerSection),
      lastActivity: getLastActivity(workspace),
      momentum: calculateMomentum(workspace),
    };
  }, [workspace]);

  // Calculate project health score
  function calculateProjectHealth(ws: Workspace): number {
    let score = 0;
    const weights = {
      canvasCompletion: 30,
      documentation: 20,
      customerValidation: 25,
      pivotAdaptability: 15,
      consistency: 10
    };

    // Canvas completion
    const canvasFields = Object.values(ws.bmcData || {}).filter(v => v?.trim?.()?.length > 0).length;
    score += (canvasFields / 9) * weights.canvasCompletion;

    // Documentation
    const hasDocuments = (ws.documents?.length || 0) > 0;
    const hasJournal = (ws.journal?.length || 0) > 2;
    score += (hasDocuments ? weights.documentation / 2 : 0) + (hasJournal ? weights.documentation / 2 : 0);

    // Customer validation
    const hasInterviews = (ws.interviews?.length || 0) > 0;
    score += hasInterviews ? weights.customerValidation : 0;

    // Pivot adaptability
    const hasPivots = (ws.pivots?.length || 0) > 0;
    score += hasPivots ? weights.pivotAdaptability : weights.pivotAdaptability / 2;

    // Consistency (regular updates)
    const daysSinceUpdate = Math.floor(
      (Date.now() - new Date(ws.lastModified).getTime()) / (1000 * 60 * 60 * 24)
    );
    score += daysSinceUpdate < 7 ? weights.consistency : daysSinceUpdate < 30 ? weights.consistency / 2 : 0;

    return Math.round(score);
  }

  // Calculate momentum (trend)
  function calculateMomentum(ws: Workspace): 'rising' | 'stable' | 'declining' {
    const daysSinceUpdate = Math.floor(
      (Date.now() - new Date(ws.lastModified).getTime()) / (1000 * 60 * 60 * 24)
    );

    if (daysSinceUpdate < 3) {return 'rising';}
    if (daysSinceUpdate < 14) {return 'stable';}
    return 'declining';
  }

  // Get last activity description
  function getLastActivity(ws: Workspace): string {
    const lastModified = new Date(ws.lastModified);
    const hoursSince = Math.floor((Date.now() - lastModified.getTime()) / (1000 * 60 * 60));

    if (hoursSince < 1) {return 'Active now';}
    if (hoursSince < 24) {return `${hoursSince} hours ago`;}
    if (hoursSince < 168) {return `${Math.floor(hoursSince / 24)} days ago`;}
    return `${Math.floor(hoursSince / 168)} weeks ago`;
  }

  // Get actionable insights
  const insights = useMemo(() => {
    const suggestions = [];

    // Canvas completion insights
    if (metrics.completionRate < 50) {
      suggestions.push({
        priority: 'high',
        icon: '🎯',
        title: 'Complete Your Business Model',
        description: 'Your canvas is only ' + metrics.completionRate + '% complete. Focus on value proposition and customer segments first.',
        action: () => onToolSelect('canvas'),
        actionLabel: 'Open Canvas'
      });
    }

    // Customer validation
    if (metrics.interviewsCount === 0) {
      suggestions.push({
        priority: 'high',
        icon: '👥',
        title: 'Validate with Customers',
        description: 'No customer interviews recorded. Talking to potential customers is crucial for success.',
        action: () => onToolSelect('interview-guide'),
        actionLabel: 'Start Interviews'
      });
    }

    // Documentation
    if (metrics.documentsCount === 0) {
      suggestions.push({
        priority: 'medium',
        icon: '📄',
        title: 'Add Supporting Documents',
        description: 'Upload pitch decks, research, or business plans to keep everything in one place.',
        action: () => onToolSelect('documents'),
        actionLabel: 'Add Documents'
      });
    }

    // Momentum
    if (metrics.momentum === 'declining') {
      suggestions.push({
        priority: 'medium',
        icon: '📈',
        title: 'Regain Momentum',
        description: 'Your project has been inactive for a while. Set aside 30 minutes to make progress.',
        action: () => onToolSelect('journal'),
        actionLabel: 'Add Update'
      });
    }

    // MVP Planning
    if (!workspace.mvpPlan || Object.keys(workspace.mvpPlan).length === 0) {
      suggestions.push({
        priority: 'medium',
        icon: '🚀',
        title: 'Plan Your MVP',
        description: 'Define your minimum viable product to start building and testing quickly.',
        action: () => onToolSelect('mvp-planner'),
        actionLabel: 'Plan MVP'
      });
    }

    return suggestions.sort((a, b) => {
      const priorityOrder: { [key: string]: number } = { high: 0, medium: 1, low: 2 };
      return priorityOrder[a.priority] - priorityOrder[b.priority];
    });
  }, [metrics, workspace, onToolSelect]);

  // Activity timeline data
  const activityTimeline = useMemo(() => {
    const activities: any[] = [];

    // Add journal entries
    workspace.journal?.forEach(entry => {
      activities.push({
        type: 'journal',
        date: new Date(entry.timestamp),
        title: 'Journal Entry',
        description: entry.content.substring(0, 100) + '...',
        icon: '📝'
      });
    });

    // Add pivots
    workspace.pivots?.forEach(pivot => {
      activities.push({
        type: 'pivot',
        date: new Date(pivot.date),
        title: 'Pivot Recorded',
        description: `Changed: ${pivot.fields.join(', ')}`,
        icon: '🔄'
      });
    });

    // Add interviews
    workspace.interviews?.forEach(interview => {
      activities.push({
        type: 'interview',
        date: new Date(interview.date),
        title: 'Customer Interview',
        description: `${(interview as any).customerName || 'Unknown'} - ${(interview as any).customerType || 'Unknown'}`,
        icon: '👤'
      });
    });

    return activities
      .sort((a, b) => b.date.getTime() - a.date.getTime())
      .slice(0, 10);
  }, [workspace]);

  // Progress rings data
  const progressRings = [
    {
      label: 'Business Model',
      value: Math.round((Object.values(workspace.bmcData || {}).filter(v => v?.trim?.()?.length > 0).length / 9) * 100),
      color: 'blue'
    },
    {
      label: 'Lean Canvas',
      value: Math.round((Object.values(workspace.leanCanvasData || {}).filter(v => v?.trim?.()?.length > 0).length / 9) * 100),
      color: 'purple'
    },
    {
      label: 'MVP Planning',
      value: workspace.mvpPlan?.features?.length ? Math.min(100, workspace.mvpPlan.features.length * 20) : 0,
      color: 'green'
    }
  ];

  return (
    <div className="space-y-6">
      {/* Header with Project Status */}
      <motion.div
        initial={{ opacity: 0, y: -20 }}
        animate={{ opacity: 1, y: 0 }}
        className="bg-gradient-to-r from-gray-900 to-gray-800 rounded-2xl p-6 border border-gray-700"
      >
        <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-6">
          <div>
            <h1 className="text-3xl font-bold text-white mb-2">{workspace.projectName}</h1>
            <p className="text-gray-400">{workspace.description || 'Building something amazing'}</p>

            <div className="flex items-center gap-4 mt-4">
              <div className="flex items-center gap-2">
                <div className={`w-3 h-3 rounded-full animate-pulse ${
                  metrics.momentum === 'rising' ? 'bg-green-400' :
                  metrics.momentum === 'stable' ? 'bg-yellow-400' : 'bg-red-400'
                }`} />
                <span className="text-sm text-gray-300">
                  {metrics.momentum.charAt(0).toUpperCase() + metrics.momentum.slice(1)} Momentum
                </span>
              </div>
              <span className="text-sm text-gray-500">•</span>
              <span className="text-sm text-gray-400">Last active {metrics.lastActivity}</span>
            </div>
          </div>

          {/* Project Health Score */}
          <div className="flex items-center gap-6">
            <div className="text-center">
              <div className="relative w-32 h-32">
                <svg className="w-32 h-32 transform -rotate-90">
                  <circle
                    cx="64"
                    cy="64"
                    r="56"
                    stroke="currentColor"
                    strokeWidth="12"
                    fill="none"
                    className="text-gray-700"
                  />
                  <motion.circle
                    initial={{ strokeDashoffset: 352 }}
                    animate={{ strokeDashoffset: 352 - (352 * metrics.projectHealth) / 100 }}
                    transition={{ duration: 1, ease: "easeOut" }}
                    cx="64"
                    cy="64"
                    r="56"
                    stroke="currentColor"
                    strokeWidth="12"
                    fill="none"
                    strokeDasharray="352"
                    className={
                      metrics.projectHealth > 70 ? 'text-green-500' :
                      metrics.projectHealth > 40 ? 'text-yellow-500' : 'text-red-500'
                    }
                  />
                </svg>
                <div className="absolute inset-0 flex flex-col items-center justify-center">
                  <span className="text-3xl font-bold text-white">{metrics.projectHealth}%</span>
                  <span className="text-xs text-gray-400">Health Score</span>
                </div>
              </div>
            </div>
          </div>
        </div>
      </motion.div>

      {/* Key Metrics Grid */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
        {[
          { label: 'Active Days', value: metrics.totalActiveDays, icon: '📅', suffix: 'days' },
          { label: 'Completion', value: metrics.completionRate, icon: '✅', suffix: '%' },
          { label: 'Documents', value: metrics.documentsCount, icon: '📄', suffix: '' },
          { label: 'Interviews', value: metrics.interviewsCount, icon: '👥', suffix: '' },
          { label: 'Journal Entries', value: metrics.journalEntries, icon: '📝', suffix: '' },
          { label: 'Pivots', value: metrics.pivotsCount, icon: '🔄', suffix: '' },
          { label: 'Avg. Detail', value: metrics.avgWordsPerSection, icon: '📊', suffix: ' words' },
          { label: 'Versions', value: workspace.versions?.length || 0, icon: '🗂️', suffix: '' },
        ].map((metric, index) => (
          <motion.div
            key={metric.label}
            initial={{ opacity: 0, scale: 0.9 }}
            animate={{ opacity: 1, scale: 1 }}
            transition={{ delay: index * 0.05 }}
            className="bg-gray-900/50 backdrop-blur-sm rounded-xl p-4 border border-gray-800 hover:border-gray-700 transition-colors"
          >
            <div className="flex items-center justify-between mb-2">
              <span className="text-2xl">{metric.icon}</span>
              <span className="text-xs text-gray-500">{metric.label}</span>
            </div>
            <div className="text-2xl font-bold text-white">
              {metric.value}{metric.suffix}
            </div>
          </motion.div>
        ))}
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        {/* Progress Overview */}
        <motion.div
          initial={{ opacity: 0, x: -20 }}
          animate={{ opacity: 1, x: 0 }}
          className="lg:col-span-1 bg-gray-900/50 backdrop-blur-sm rounded-xl p-6 border border-gray-800"
        >
          <h2 className="text-lg font-semibold text-white mb-4">Tool Progress</h2>
          <div className="space-y-4">
            {progressRings.map((ring, index) => (
              <div key={ring.label} className="flex items-center justify-between">
                <span className="text-sm text-gray-400">{ring.label}</span>
                <div className="flex items-center gap-3">
                  <div className="w-24 h-2 bg-gray-700 rounded-full overflow-hidden">
                    <motion.div
                      initial={{ width: 0 }}
                      animate={{ width: `${ring.value}%` }}
                      transition={{ delay: index * 0.1, duration: 0.5 }}
                      className={`h-full bg-gradient-to-r ${
                        ring.color === 'blue' ? 'from-blue-500 to-blue-600' :
                        ring.color === 'purple' ? 'from-purple-500 to-purple-600' :
                        'from-green-500 to-green-600'
                      }`}
                    />
                  </div>
                  <span className="text-sm text-white font-medium w-10 text-right">{ring.value}%</span>
                </div>
              </div>
            ))}
          </div>

          {/* Quick Actions */}
          <div className="mt-6 pt-6 border-t border-gray-800">
            <h3 className="text-sm font-medium text-gray-400 mb-3">Quick Actions</h3>
            <div className="grid grid-cols-2 gap-2">
              <button
                onClick={() => onToolSelect('canvas')}
                className="px-3 py-2 bg-gray-800 hover:bg-gray-700 text-white text-sm rounded-lg transition-colors"
              >
                Edit Canvas
              </button>
              <button
                onClick={() => onToolSelect('journal')}
                className="px-3 py-2 bg-gray-800 hover:bg-gray-700 text-white text-sm rounded-lg transition-colors"
              >
                Add Entry
              </button>
              <button
                onClick={() => onToolSelect('interview-guide')}
                className="px-3 py-2 bg-gray-800 hover:bg-gray-700 text-white text-sm rounded-lg transition-colors"
              >
                Interview
              </button>
              <button
                onClick={() => onToolSelect('mvp-planner')}
                className="px-3 py-2 bg-gray-800 hover:bg-gray-700 text-white text-sm rounded-lg transition-colors"
              >
                Plan MVP
              </button>
            </div>
          </div>
        </motion.div>

        {/* Actionable Insights */}
        <motion.div
          initial={{ opacity: 0, y: 20 }}
          animate={{ opacity: 1, y: 0 }}
          className="lg:col-span-2 bg-gray-900/50 backdrop-blur-sm rounded-xl p-6 border border-gray-800"
        >
          <div className="flex items-center justify-between mb-4">
            <h2 className="text-lg font-semibold text-white">Recommended Actions</h2>
            <span className="text-xs text-gray-500">{insights.length} suggestions</span>
          </div>

          <div className="space-y-3">
            {insights.length > 0 ? (
              insights.map((insight, index) => (
                <motion.div
                  key={index}
                  initial={{ opacity: 0, x: 20 }}
                  animate={{ opacity: 1, x: 0 }}
                  transition={{ delay: index * 0.1 }}
                  className={`p-4 rounded-lg border transition-all hover:scale-[1.02] cursor-pointer ${
                    insight.priority === 'high'
                      ? 'bg-red-900/20 border-red-600/30 hover:border-red-500/50'
                      : 'bg-yellow-900/20 border-yellow-600/30 hover:border-yellow-500/50'
                  }`}
                  onClick={insight.action}
                >
                  <div className="flex items-start gap-3">
                    <span className="text-2xl flex-shrink-0">{insight.icon}</span>
                    <div className="flex-1">
                      <h3 className="text-sm font-medium text-white mb-1">{insight.title}</h3>
                      <p className="text-xs text-gray-400 mb-2">{insight.description}</p>
                      <button className="text-xs text-blue-400 hover:text-blue-300 font-medium">
                        {insight.actionLabel} →
                      </button>
                    </div>
                    {insight.priority === 'high' && (
                      <span className="px-2 py-1 bg-red-500/20 text-red-400 text-xs rounded">
                        High Priority
                      </span>
                    )}
                  </div>
                </motion.div>
              ))
            ) : (
              <div className="text-center py-8 text-gray-500">
                <span className="text-4xl">🎉</span>
                <p className="mt-2">Great job! No urgent actions needed.</p>
              </div>
            )}
          </div>
        </motion.div>
      </div>

      {/* Activity Timeline */}
      <motion.div
        initial={{ opacity: 0 }}
        animate={{ opacity: 1 }}
        transition={{ delay: 0.3 }}
        className="bg-gray-900/50 backdrop-blur-sm rounded-xl p-6 border border-gray-800"
      >
        <div className="flex items-center justify-between mb-4">
          <h2 className="text-lg font-semibold text-white">Recent Activity</h2>
          <div className="flex gap-2">
            {['7d', '30d', 'all'].map((range) => (
              <button
                key={range}
                onClick={() => setSelectedTimeRange(range as any)}
                className={`px-3 py-1 text-xs rounded-lg transition-colors ${
                  selectedTimeRange === range
                    ? 'bg-blue-600 text-white'
                    : 'bg-gray-800 text-gray-400 hover:bg-gray-700'
                }`}
              >
                {range === 'all' ? 'All Time' : `Last ${range}`}
              </button>
            ))}
          </div>
        </div>

        <div className="relative">
          {activityTimeline.length > 0 ? (
            <div className="space-y-4">
              {activityTimeline.map((activity, index) => (
                <motion.div
                  key={index}
                  initial={{ opacity: 0, x: -20 }}
                  animate={{ opacity: 1, x: 0 }}
                  transition={{ delay: index * 0.05 }}
                  className="flex items-start gap-4 group"
                >
                  <div className="flex-shrink-0 w-10 h-10 bg-gray-800 rounded-full flex items-center justify-center group-hover:bg-gray-700 transition-colors">
                    <span className="text-lg">{activity.icon}</span>
                  </div>
                  <div className="flex-1 pb-4 border-b border-gray-800">
                    <div className="flex items-center justify-between mb-1">
                      <h4 className="text-sm font-medium text-white">{activity.title}</h4>
                      <span className="text-xs text-gray-500">
                        {activity.date.toLocaleDateString()}
                      </span>
                    </div>
                    <p className="text-xs text-gray-400">{activity.description}</p>
                  </div>
                </motion.div>
              ))}
            </div>
          ) : (
            <div className="text-center py-12 text-gray-500">
              <span className="text-4xl">📭</span>
              <p className="mt-2">No activity recorded yet</p>
              <button
                onClick={() => onToolSelect('journal')}
                className="mt-4 px-4 py-2 bg-gray-800 hover:bg-gray-700 text-white text-sm rounded-lg transition-colors"
              >
                Add First Entry
              </button>
            </div>
          )}
        </div>
      </motion.div>

      {/* Milestone Tracker */}
      <motion.div
        initial={{ opacity: 0, y: 20 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ delay: 0.4 }}
        className="bg-gradient-to-r from-blue-900/20 to-purple-900/20 rounded-xl p-6 border border-blue-600/30"
      >
        <h2 className="text-lg font-semibold text-white mb-4">🏆 Milestones</h2>
        <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
          {[
            {
              name: 'First Steps',
              achieved: metrics.completionRate > 0,
              description: 'Start your business model'
            },
            {
              name: 'Halfway There',
              achieved: metrics.completionRate >= 50,
              description: 'Complete 50% of your canvas'
            },
            {
              name: 'Customer Champion',
              achieved: metrics.interviewsCount >= 3,
              description: 'Conduct 3+ interviews'
            },
            {
              name: 'Pivot Master',
              achieved: metrics.pivotsCount >= 1,
              description: 'Record your first pivot'
            },
          ].map((milestone, index) => (
            <motion.div
              key={milestone.name}
              initial={{ opacity: 0, scale: 0.9 }}
              animate={{ opacity: 1, scale: 1 }}
              transition={{ delay: index * 0.1 }}
              className={`p-4 rounded-lg border transition-all ${
                milestone.achieved
                  ? 'bg-green-900/20 border-green-600/30'
                  : 'bg-gray-900/20 border-gray-700'
              }`}
            >
              <div className="text-2xl mb-2">{milestone.achieved ? '✅' : '🔒'}</div>
              <h4 className="text-sm font-medium text-white">{milestone.name}</h4>
              <p className="text-xs text-gray-400 mt-1">{milestone.description}</p>
            </motion.div>
          ))}
        </div>
      </motion.div>
    </div>
  );
};

export default ProfessionalDashboard;