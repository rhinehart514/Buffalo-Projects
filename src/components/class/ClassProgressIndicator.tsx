import { motion } from 'framer-motion';

interface ClassProgressIndicatorProps {
  studentCode: string;
  projectName: string;
  lastActive: string;
  completedSections: number;
  totalSections: number;
  stage?: 'ideation' | 'validation' | 'development' | 'launch';
  hasJournalEntries: boolean;
  pivotCount: number;
}

const ClassProgressIndicator = ({
  studentCode,
  projectName,
  lastActive,
  completedSections,
  totalSections,
  stage = 'ideation',
  hasJournalEntries,
  pivotCount
}: ClassProgressIndicatorProps) => {
  const completionPercentage = (completedSections / totalSections) * 100;
  const isRecent = new Date(lastActive) > new Date(Date.now() - 24 * 60 * 60 * 1000);

  const stageColors = {
    ideation: 'from-purple-500 to-indigo-500',
    validation: 'from-blue-500 to-cyan-500',
    development: 'from-green-500 to-emerald-500',
    launch: 'from-orange-500 to-red-500'
  };

  const stageIcons = {
    ideation: '💡',
    validation: '🔍',
    development: '🔨',
    launch: '🚀'
  };

  return (
    <motion.div
      initial={{ opacity: 0, y: 20 }}
      animate={{ opacity: 1, y: 0 }}
      className="bg-gradient-to-br from-indigo-950/30 to-purple-950/30 border border-indigo-500/20 rounded-xl p-4 hover:border-indigo-400/30 transition-all"
    >
      {/* Header */}
      <div className="flex items-start justify-between mb-3">
        <div>
          <h4 className="text-sm font-medium text-white">{projectName}</h4>
          <div className="flex items-center gap-2 mt-1">
            <span className="text-xs text-indigo-400 font-mono">{studentCode}</span>
            {isRecent && (
              <div className="flex items-center gap-1">
                <div className="w-1.5 h-1.5 bg-green-400 rounded-full animate-pulse"></div>
                <span className="text-xs text-green-400">Active</span>
              </div>
            )}
          </div>
        </div>
        <div className={`px-2 py-1 rounded-lg bg-gradient-to-r ${stageColors[stage]} bg-opacity-20`}>
          <span className="text-lg">{stageIcons[stage]}</span>
        </div>
      </div>

      {/* Progress Bar */}
      <div className="mb-3">
        <div className="flex items-center justify-between mb-1">
          <span className="text-xs text-gray-400">BMC Completion</span>
          <span className="text-xs text-indigo-300">{completedSections}/{totalSections}</span>
        </div>
        <div className="w-full bg-indigo-950/50 rounded-full h-2 overflow-hidden">
          <motion.div
            initial={{ width: 0 }}
            animate={{ width: `${completionPercentage}%` }}
            transition={{ duration: 0.5, ease: "easeOut" }}
            className={`h-full bg-gradient-to-r ${stageColors[stage]} rounded-full`}
          />
        </div>
      </div>

      {/* Activity Indicators */}
      <div className="grid grid-cols-3 gap-2 text-xs">
        <div className={`p-2 rounded-lg ${hasJournalEntries ? 'bg-green-500/10 border border-green-500/20' : 'bg-gray-800/50 border border-gray-700/30'}`}>
          <div className="flex items-center gap-1">
            <span>📝</span>
            <span className={hasJournalEntries ? 'text-green-400' : 'text-gray-500'}>
              Journal
            </span>
          </div>
        </div>

        <div className={`p-2 rounded-lg ${pivotCount > 0 ? 'bg-purple-500/10 border border-purple-500/20' : 'bg-gray-800/50 border border-gray-700/30'}`}>
          <div className="flex items-center gap-1">
            <span>🔄</span>
            <span className={pivotCount > 0 ? 'text-purple-400' : 'text-gray-500'}>
              {pivotCount} Pivots
            </span>
          </div>
        </div>

        <div className="p-2 rounded-lg bg-gray-800/50 border border-gray-700/30">
          <div className="flex items-center gap-1">
            <span>📅</span>
            <span className="text-gray-400">
              {new Date(lastActive).toLocaleDateString('en-US', { month: 'short', day: 'numeric' })}
            </span>
          </div>
        </div>
      </div>

      {/* Quick Actions for Teachers */}
      <div className="mt-3 pt-3 border-t border-indigo-800/30 flex gap-2">
        <button className="flex-1 px-2 py-1 text-xs text-indigo-300 hover:text-indigo-200 hover:bg-indigo-500/10 rounded transition-colors">
          View Details
        </button>
        <button className="flex-1 px-2 py-1 text-xs text-purple-300 hover:text-purple-200 hover:bg-purple-500/10 rounded transition-colors">
          Give Feedback
        </button>
      </div>
    </motion.div>
  );
};

export default ClassProgressIndicator;