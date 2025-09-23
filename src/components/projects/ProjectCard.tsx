import { motion } from 'framer-motion';
import { useNavigate } from 'react-router-dom';
import { Workspace } from '../../types';

interface ProjectCardProps {
  workspace: Workspace;
  index: number;
}

const ProjectCard = ({ workspace, index }: ProjectCardProps) => {
  const navigate = useNavigate();

  const handleViewProject = () => {
    // Detect if this is an established project that should use showcase view
    const hasGithubStats = (workspace.githubStats?.stars || 0) > 0;
    const hasLiveUrl = !!workspace.publicLink;
    const isEstablished = hasGithubStats || hasLiveUrl;

    if (isEstablished) {
      navigate(`/showcase/${workspace.code}`);
    } else {
      navigate(`/workspace/${workspace.code}`);
    }
  };

  const handleViewWorkspace = () => {
    navigate(`/workspace/${workspace.code}`);
  };

  // Calculate completion percentage
  const bmcFields = Object.values(workspace.bmcData || {});
  const completedFields = bmcFields.filter(field => field && field.trim() !== '').length;
  const completionPercentage = Math.round((completedFields / bmcFields.length) * 100);

  // Format date
  const formatDate = (dateString: string) => {
    return new Date(dateString).toLocaleDateString('en-US', {
      month: 'short',
      day: 'numeric',
      year: 'numeric'
    });
  };

  return (
    <motion.div
      initial={{ opacity: 0, y: 30 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.6, delay: index * 0.1, ease: [0.21, 1.11, 0.81, 0.99] }}
      whileHover={{ y: -4, scale: 1.02 }}
      className="group bg-white/5 backdrop-blur-sm border border-white/10 rounded-2xl p-8 hover:bg-white/10 hover:border-white/20 transition-all duration-300 hover:shadow-2xl hover:shadow-white/10 relative overflow-hidden"
    >
      {/* Subtle gradient overlay */}
      <div className="absolute inset-0 bg-gradient-to-br from-white/5 via-transparent to-transparent opacity-0 group-hover:opacity-100 transition-opacity duration-500 pointer-events-none rounded-2xl" />

      {/* Header */}
      <div className="flex items-start justify-between mb-6">
        <div className="flex-1">
          <h3 className="text-xl font-bold text-white mb-2 group-hover:text-transparent group-hover:bg-clip-text group-hover:bg-gradient-to-r group-hover:from-blue-400 group-hover:to-cyan-400 transition-all duration-300">
            {workspace.projectName}
          </h3>
          <div className="flex items-center gap-3 text-xs text-zinc-400">
            <span className="font-mono bg-white/5 px-2 py-1 rounded-md">{workspace.code}</span>
            <span className="w-1 h-1 bg-zinc-400 rounded-full"></span>
            <span>Updated {formatDate(workspace.lastModified)}</span>
          </div>
        </div>
        <div className="flex items-center gap-2 px-3 py-1 bg-gradient-to-r from-green-500/10 to-emerald-500/10 border border-green-500/20 rounded-full">
          <div className="w-2 h-2 bg-gradient-to-r from-green-400 to-emerald-400 rounded-full animate-pulse"></div>
          <span className="text-xs text-green-300/90 font-medium">Public</span>
        </div>
      </div>

      {/* Description */}
      <p className="text-zinc-400 text-sm mb-6 line-clamp-2 leading-relaxed">
        {workspace.description || workspace.projectDescription || 'No description provided'}
      </p>

      {/* Progress and Stats with refined styling */}
      <div className="grid grid-cols-3 gap-4 mb-6 py-4 bg-white/5 rounded-xl backdrop-blur-sm">
        <div className="text-center">
          <motion.div
            className="text-2xl font-bold bg-gradient-to-b from-white to-zinc-400 bg-clip-text text-transparent"
            initial={{ scale: 1 }}
            whileHover={{ scale: 1.1 }}
            transition={{ type: "spring", stiffness: 300 }}
          >
            {completionPercentage}%
          </motion.div>
          <div className="text-xs text-zinc-400 mt-1">Canvas</div>
        </div>
        <div className="text-center">
          <motion.div
            className="text-2xl font-bold bg-gradient-to-b from-white to-zinc-400 bg-clip-text text-transparent"
            initial={{ scale: 1 }}
            whileHover={{ scale: 1.1 }}
            transition={{ type: "spring", stiffness: 300 }}
          >
            {workspace.journal?.length || 0}
          </motion.div>
          <div className="text-xs text-zinc-400 mt-1">Entries</div>
        </div>
        <div className="text-center">
          <motion.div
            className="text-2xl font-bold bg-gradient-to-b from-white to-zinc-400 bg-clip-text text-transparent"
            initial={{ scale: 1 }}
            whileHover={{ scale: 1.1 }}
            transition={{ type: "spring", stiffness: 300 }}
          >
            {workspace.pivots?.length || 0}
          </motion.div>
          <div className="text-xs text-zinc-400 mt-1">Pivots</div>
        </div>
      </div>

      {/* Action Buttons with Apple-style refinement */}
      <div className="flex gap-3">
        <motion.button
          onClick={handleViewProject}
          className="flex-1 px-4 py-2.5 text-sm bg-white text-black font-semibold rounded-xl hover:bg-white/90 transition-all duration-200 shadow-lg shadow-white/10"
          whileTap={{ scale: 0.98 }}
        >
          View Profile
        </motion.button>
        <motion.button
          onClick={handleViewWorkspace}
          className="flex-1 px-4 py-2.5 text-sm bg-white/10 backdrop-blur-sm border border-white/10 hover:bg-white/15 hover:border-white/20 rounded-xl transition-all duration-200 font-medium"
          whileTap={{ scale: 0.98 }}
        >
          View Canvas
        </motion.button>
      </div>
    </motion.div>
  );
};

export default ProjectCard;