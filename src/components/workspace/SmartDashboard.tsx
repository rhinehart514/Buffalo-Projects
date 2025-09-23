import { useState } from 'react';
import { motion } from 'framer-motion';
import { Workspace } from '../../types';
import { useNavigate } from 'react-router-dom';

interface SmartDashboardProps {
  workspace: Workspace;
  onToolSelect: (tool: string) => void;
}

const SmartDashboard: React.FC<SmartDashboardProps> = ({ workspace, onToolSelect }) => {
  const navigate = useNavigate();
  const [timeRange, setTimeRange] = useState<'7d' | '30d' | 'all'>('7d');
  // const [selectedMetric, setSelectedMetric] = useState<string | null>(null);

  // Calculate metrics
  const calculateMetrics = () => {
    const bmcProgress = Object.values(workspace.bmcData || {}).filter(v => v?.trim?.().length > 0).length;
    const leanProgress = Object.values(workspace.leanCanvasData || {}).filter(v => v?.trim?.().length > 0).length;
    const totalDocs = (workspace.documents?.length || 0) + (workspace.contextNotes?.length || 0);
    const interviews = workspace.interviews?.length || 0;
    const journalEntries = workspace.journal?.length || 0;
    const mvpFeatures = workspace.mvpPlan?.features?.length || 0;

    // Calculate days active
    const createdDate = new Date(workspace.createdAt);
    const today = new Date();
    const daysActive = Math.floor((today.getTime() - createdDate.getTime()) / (1000 * 60 * 60 * 24));

    // Calculate momentum (activity in last 7 days)
    const recentActivity = workspace.journal?.filter(entry => {
      const entryDate = new Date(entry.timestamp);
      const daysSinceEntry = Math.floor((today.getTime() - entryDate.getTime()) / (1000 * 60 * 60 * 24));
      return daysSinceEntry <= 7;
    }).length || 0;

    // Overall completion score
    const overallScore = Math.round(
      ((bmcProgress / 9) * 30) +
      ((leanProgress / 9) * 20) +
      (Math.min(interviews / 5, 1) * 20) +
      (Math.min(mvpFeatures / 10, 1) * 15) +
      (Math.min(totalDocs / 5, 1) * 15)
    );

    return {
      bmcProgress,
      leanProgress,
      totalDocs,
      interviews,
      journalEntries,
      mvpFeatures,
      daysActive,
      recentActivity,
      overallScore,
      momentum: recentActivity > 2 ? 'high' : recentActivity > 0 ? 'medium' : 'low'
    };
  };

  const metrics = calculateMetrics();

  // Get next actions based on current state
  const getNextActions = () => {
    const actions = [];

    if (metrics.bmcProgress < 9) {
      actions.push({
        id: 'complete-bmc',
        priority: 'high',
        title: 'Complete Business Model Canvas',
        description: `${9 - metrics.bmcProgress} sections remaining`,
        tool: 'canvas',
        icon: '🎨',
        color: 'blue'
      });
    }

    if (metrics.interviews === 0) {
      actions.push({
        id: 'first-interview',
        priority: 'high',
        title: 'Conduct First Customer Interview',
        description: 'Validate your assumptions',
        tool: 'interview-guide',
        icon: '👥',
        color: 'green'
      });
    }

    if (metrics.leanProgress === 0) {
      actions.push({
        id: 'start-lean',
        priority: 'medium',
        title: 'Start Lean Canvas',
        description: 'Problem-solution fit',
        tool: 'lean-canvas',
        icon: '🚀',
        color: 'purple'
      });
    }

    if (metrics.mvpFeatures === 0) {
      actions.push({
        id: 'plan-mvp',
        priority: 'medium',
        title: 'Plan Your MVP',
        description: 'Define core features',
        tool: 'mvp-planner',
        icon: '⚡',
        color: 'yellow'
      });
    }

    if (metrics.totalDocs === 0) {
      actions.push({
        id: 'add-context',
        priority: 'low',
        title: 'Add Project Context',
        description: 'Upload research & notes',
        tool: 'documents',
        icon: '📄',
        color: 'gray'
      });
    }

    return actions.sort((a, b) => {
      const priority: { [key: string]: number } = { high: 0, medium: 1, low: 2 };
      return priority[a.priority] - priority[b.priority];
    }).slice(0, 4);
  };

  const nextActions = getNextActions();

  // Activity chart data
  const getActivityData = () => {
    const days = timeRange === '7d' ? 7 : timeRange === '30d' ? 30 : 60;
    const data = [];
    const today = new Date();

    for (let i = days - 1; i >= 0; i--) {
      const date = new Date(today);
      date.setDate(date.getDate() - i);

      // Count activities for this day
      const dayActivity = workspace.journal?.filter(entry => {
        const entryDate = new Date(entry.timestamp);
        return entryDate.toDateString() === date.toDateString();
      }).length || 0;

      data.push({
        date: date.toLocaleDateString('en-US', { month: 'short', day: 'numeric' }),
        value: dayActivity,
        height: Math.max(10, dayActivity * 20)
      });
    }

    return data;
  };

  const activityData = getActivityData();

  return (
    <div className="space-y-6">
      {/* Hero Section with Key Metrics */}
      <motion.div
        initial={{ opacity: 0, y: -20 }}
        animate={{ opacity: 1, y: 0 }}
        className="bg-gradient-to-br from-blue-900/20 via-purple-900/20 to-pink-900/20 rounded-2xl p-8 border border-gray-800"
      >
        <div className="flex flex-col lg:flex-row lg:items-center lg:justify-between gap-6">
          <div>
            <h1 className="text-3xl font-bold text-white mb-2">
              Welcome back! 👋
            </h1>
            <p className="text-gray-400">
              {workspace.projectName} · Day {metrics.daysActive} of your journey
            </p>
          </div>

          <div className="flex items-center gap-4">
            <div className="text-center">
              <div className="text-4xl font-bold text-white">
                {metrics.overallScore}%
              </div>
              <div className="text-sm text-gray-400">Overall Progress</div>
            </div>
            <div className="w-px h-12 bg-gray-700" />
            <div className="text-center">
              <div className="flex items-center gap-2">
                <div className={`w-2 h-2 rounded-full animate-pulse ${
                  metrics.momentum === 'high' ? 'bg-green-400' :
                  metrics.momentum === 'medium' ? 'bg-yellow-400' : 'bg-red-400'
                }`} />
                <span className="text-xl font-semibold text-white capitalize">
                  {metrics.momentum}
                </span>
              </div>
              <div className="text-sm text-gray-400">Momentum</div>
            </div>
          </div>
        </div>
      </motion.div>

      {/* Quick Stats Grid */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
        <MetricCard
          icon="🎨"
          title="Canvas Progress"
          value={`${Math.round((metrics.bmcProgress / 9) * 100)}%`}
          subtitle={`${metrics.bmcProgress}/9 sections`}
          color="blue"
          onClick={() => onToolSelect('canvas')}
        />
        <MetricCard
          icon="👥"
          title="Interviews"
          value={metrics.interviews}
          subtitle={metrics.interviews === 0 ? 'Start validating' : 'Insights gathered'}
          color="green"
          onClick={() => onToolSelect('interview-guide')}
        />
        <MetricCard
          icon="📝"
          title="Journal Entries"
          value={metrics.journalEntries}
          subtitle={`${metrics.recentActivity} this week`}
          color="purple"
          onClick={() => onToolSelect('journal')}
        />
        <MetricCard
          icon="⚡"
          title="MVP Features"
          value={metrics.mvpFeatures}
          subtitle={metrics.mvpFeatures === 0 ? 'Plan your MVP' : 'Features defined'}
          color="yellow"
          onClick={() => onToolSelect('mvp-planner')}
        />
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        {/* Activity Chart */}
        <motion.div
          className="lg:col-span-2 bg-gray-900/50 backdrop-blur-sm rounded-xl p-6 border border-gray-800"
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          transition={{ delay: 0.1 }}
        >
          <div className="flex items-center justify-between mb-6">
            <h2 className="text-lg font-semibold text-white">Activity Timeline</h2>
            <div className="flex gap-2">
              {(['7d', '30d', 'all'] as const).map((range) => (
                <button
                  key={range}
                  onClick={() => setTimeRange(range)}
                  className={`px-3 py-1 rounded-lg text-sm transition-colors ${
                    timeRange === range
                      ? 'bg-blue-600 text-white'
                      : 'bg-gray-800 text-gray-400 hover:text-white'
                  }`}
                >
                  {range === 'all' ? 'All Time' : `Last ${range}`}
                </button>
              ))}
            </div>
          </div>

          {/* Activity Bars */}
          <div className="relative h-32">
            <div className="absolute inset-0 flex items-end justify-between gap-1">
              {activityData.map((day, index) => (
                <motion.div
                  key={index}
                  className="flex-1 group relative"
                  initial={{ height: 0 }}
                  animate={{ height: day.height }}
                  transition={{ delay: index * 0.01 }}
                >
                  <div
                    className={`w-full bg-gradient-to-t from-blue-600 to-purple-600 rounded-t opacity-80 hover:opacity-100 transition-opacity cursor-pointer`}
                    style={{ height: '100%' }}
                  />
                  {/* Tooltip */}
                  <div className="absolute bottom-full mb-2 left-1/2 transform -translate-x-1/2 hidden group-hover:block z-10">
                    <div className="bg-gray-800 text-white text-xs rounded px-2 py-1 whitespace-nowrap">
                      {day.date}: {day.value} activities
                    </div>
                  </div>
                </motion.div>
              ))}
            </div>
            {/* Y-axis labels */}
            <div className="absolute left-0 top-0 h-full flex flex-col justify-between text-xs text-gray-500 -ml-8">
              <span>5</span>
              <span>0</span>
            </div>
          </div>

          <div className="mt-4 flex items-center justify-between text-xs text-gray-500">
            <span>{activityData[0]?.date}</span>
            <span>Today</span>
          </div>
        </motion.div>

        {/* Next Actions */}
        <motion.div
          className="bg-gray-900/50 backdrop-blur-sm rounded-xl p-6 border border-gray-800"
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          transition={{ delay: 0.2 }}
        >
          <h2 className="text-lg font-semibold text-white mb-4">Recommended Actions</h2>
          <div className="space-y-3">
            {nextActions.map((action, index) => (
              <motion.button
                key={action.id}
                onClick={() => onToolSelect(action.tool)}
                className="w-full text-left p-3 bg-gray-800/50 hover:bg-gray-800 rounded-lg transition-colors group"
                initial={{ opacity: 0, x: -20 }}
                animate={{ opacity: 1, x: 0 }}
                transition={{ delay: 0.3 + index * 0.1 }}
              >
                <div className="flex items-start gap-3">
                  <span className="text-2xl">{action.icon}</span>
                  <div className="flex-1">
                    <h3 className="text-sm font-medium text-white group-hover:text-blue-400 transition-colors">
                      {action.title}
                    </h3>
                    <p className="text-xs text-gray-500 mt-1">{action.description}</p>
                  </div>
                  <div className={`px-2 py-1 rounded text-xs ${
                    action.priority === 'high' ? 'bg-red-900/50 text-red-400' :
                    action.priority === 'medium' ? 'bg-yellow-900/50 text-yellow-400' :
                    'bg-gray-700 text-gray-400'
                  }`}>
                    {action.priority}
                  </div>
                </div>
              </motion.button>
            ))}
          </div>
        </motion.div>
      </div>

      {/* Tool Progress Grid */}
      <motion.div
        className="bg-gray-900/50 backdrop-blur-sm rounded-xl p-6 border border-gray-800"
        initial={{ opacity: 0 }}
        animate={{ opacity: 1 }}
        transition={{ delay: 0.3 }}
      >
        <h2 className="text-lg font-semibold text-white mb-4">Tool Completion Status</h2>
        <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
          {[
            { tool: 'canvas', name: 'Business Model Canvas', progress: (metrics.bmcProgress / 9) * 100, icon: '🎨' },
            { tool: 'lean-canvas', name: 'Lean Canvas', progress: (metrics.leanProgress / 9) * 100, icon: '🚀' },
            { tool: 'interview-guide', name: 'Customer Interviews', progress: Math.min(metrics.interviews * 20, 100), icon: '👥' },
            { tool: 'mvp-planner', name: 'MVP Planning', progress: Math.min(metrics.mvpFeatures * 10, 100), icon: '⚡' },
            { tool: 'documents', name: 'Documentation', progress: Math.min(metrics.totalDocs * 20, 100), icon: '📄' },
            { tool: 'journal', name: 'Project Journal', progress: Math.min(metrics.journalEntries * 5, 100), icon: '📝' },
          ].map((item) => (
            <button
              key={item.tool}
              onClick={() => onToolSelect(item.tool)}
              className="p-4 bg-gray-800/50 hover:bg-gray-800 rounded-lg transition-all hover:scale-105 group"
            >
              <div className="flex items-center justify-between mb-3">
                <span className="text-2xl">{item.icon}</span>
                <span className="text-sm font-medium text-gray-400">
                  {Math.round(item.progress)}%
                </span>
              </div>
              <h3 className="text-sm font-medium text-white group-hover:text-blue-400 transition-colors text-left">
                {item.name}
              </h3>
              <div className="mt-2 h-1 bg-gray-700 rounded-full overflow-hidden">
                <motion.div
                  className="h-full bg-gradient-to-r from-blue-500 to-purple-500"
                  initial={{ width: 0 }}
                  animate={{ width: `${item.progress}%` }}
                  transition={{ delay: 0.5, duration: 0.8 }}
                />
              </div>
            </button>
          ))}
        </div>
      </motion.div>

      {/* Recent Activity Feed */}
      <motion.div
        className="bg-gray-900/50 backdrop-blur-sm rounded-xl p-6 border border-gray-800"
        initial={{ opacity: 0 }}
        animate={{ opacity: 1 }}
        transition={{ delay: 0.4 }}
      >
        <div className="flex items-center justify-between mb-4">
          <h2 className="text-lg font-semibold text-white">Recent Activity</h2>
          <button
            onClick={() => onToolSelect('journal')}
            className="text-sm text-blue-400 hover:text-blue-300 transition-colors"
          >
            View all →
          </button>
        </div>

        <div className="space-y-3">
          {workspace.journal?.slice(-3).reverse().map((entry, index) => {
            const date = new Date(entry.timestamp);
            const isToday = date.toDateString() === new Date().toDateString();
            const timeStr = isToday ? 'Today' : date.toLocaleDateString();

            return (
              <motion.div
                key={entry.id}
                className="flex gap-3 p-3 bg-gray-800/30 rounded-lg"
                initial={{ opacity: 0, x: -20 }}
                animate={{ opacity: 1, x: 0 }}
                transition={{ delay: 0.5 + index * 0.1 }}
              >
                <div className="w-10 h-10 bg-purple-900/30 rounded-lg flex items-center justify-center flex-shrink-0">
                  <span className="text-lg">📝</span>
                </div>
                <div className="flex-1">
                  <div className="flex items-center gap-2 mb-1">
                    <span className="text-xs text-gray-500">{timeStr}</span>
                    {isToday && (
                      <span className="px-2 py-0.5 bg-green-900/30 text-green-400 text-xs rounded">
                        New
                      </span>
                    )}
                  </div>
                  <p className="text-sm text-gray-300 line-clamp-2">
                    {entry.content}
                  </p>
                </div>
              </motion.div>
            );
          })}

          {(!workspace.journal || workspace.journal.length === 0) && (
            <div className="text-center py-8 text-gray-600">
              <span className="text-3xl mb-2 block">📭</span>
              <p className="text-sm">No journal entries yet</p>
              <button
                onClick={() => onToolSelect('journal')}
                className="mt-2 text-sm text-blue-400 hover:text-blue-300"
              >
                Start documenting →
              </button>
            </div>
          )}
        </div>
      </motion.div>

      {/* Quick Links */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-3">
        <QuickLink
          icon="🌐"
          title="Public Profile"
          onClick={() => onToolSelect('profile')}
          color="purple"
        />
        <QuickLink
          icon="📊"
          title="Export Data"
          onClick={() => {
            const dataStr = JSON.stringify(workspace, null, 2);
            const dataUri = 'data:application/json;charset=utf-8,'+ encodeURIComponent(dataStr);
            const exportName = `${workspace.code}-export-${Date.now()}.json`;
            const linkElement = document.createElement('a');
            linkElement.setAttribute('href', dataUri);
            linkElement.setAttribute('download', exportName);
            linkElement.click();
          }}
          color="green"
        />
        <QuickLink
          icon="🔗"
          title="Share Project"
          onClick={() => {
            const url = `${window.location.origin}/workspace/${workspace.code}`;
            navigator.clipboard.writeText(url);
          }}
          color="blue"
        />
        <QuickLink
          icon="❓"
          title="Get Help"
          onClick={() => navigate('/about')}
          color="gray"
        />
      </div>
    </div>
  );
};

// Metric Card Component
const MetricCard: React.FC<{
  icon: string;
  title: string;
  value: string | number;
  subtitle: string;
  color: string;
  onClick: () => void;
}> = ({ icon, title, value, subtitle, color, onClick }) => {
  const colorClasses = {
    blue: 'border-blue-600/30 hover:border-blue-500/50 hover:bg-blue-900/10',
    green: 'border-green-600/30 hover:border-green-500/50 hover:bg-green-900/10',
    purple: 'border-purple-600/30 hover:border-purple-500/50 hover:bg-purple-900/10',
    yellow: 'border-yellow-600/30 hover:border-yellow-500/50 hover:bg-yellow-900/10',
    gray: 'border-gray-600/30 hover:border-gray-500/50 hover:bg-gray-900/10'
  };

  return (
    <motion.button
      onClick={onClick}
      whileHover={{ scale: 1.02 }}
      whileTap={{ scale: 0.98 }}
      className={`p-4 bg-gray-900/50 backdrop-blur-sm rounded-xl border transition-all ${
        colorClasses[color as keyof typeof colorClasses]
      }`}
    >
      <div className="text-left">
        <div className="flex items-center justify-between mb-2">
          <span className="text-2xl">{icon}</span>
          <svg className="w-4 h-4 text-gray-600" fill="none" stroke="currentColor" viewBox="0 0 24 24">
            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M9 5l7 7-7 7" />
          </svg>
        </div>
        <div className="text-2xl font-bold text-white mb-1">{value}</div>
        <div className="text-xs text-gray-500">{title}</div>
        <div className="text-xs text-gray-600">{subtitle}</div>
      </div>
    </motion.button>
  );
};

// Quick Link Component
const QuickLink: React.FC<{
  icon: string;
  title: string;
  onClick: () => void;
  color: string;
}> = ({ icon, title, onClick, color }) => {
  const colorClasses = {
    purple: 'hover:bg-purple-900/20 hover:border-purple-600/50',
    green: 'hover:bg-green-900/20 hover:border-green-600/50',
    blue: 'hover:bg-blue-900/20 hover:border-blue-600/50',
    gray: 'hover:bg-gray-800 hover:border-gray-600'
  };

  return (
    <motion.button
      onClick={onClick}
      whileHover={{ scale: 1.05 }}
      whileTap={{ scale: 0.95 }}
      className={`p-3 bg-gray-900/30 border border-gray-800 rounded-lg transition-all flex items-center gap-2 ${
        colorClasses[color as keyof typeof colorClasses]
      }`}
    >
      <span className="text-xl">{icon}</span>
      <span className="text-sm text-gray-300">{title}</span>
    </motion.button>
  );
};

export default SmartDashboard;