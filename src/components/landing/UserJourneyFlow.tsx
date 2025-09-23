import { useState } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import {
  UserIcon,
  RocketIcon,
  TrophyIcon,
  StarIcon,
  CheckCircleIcon,
  LightningIcon
} from '../Icons';

interface JourneyStage {
  id: string;
  title: string;
  subtitle: string;
  icon: React.ReactNode;
  color: string;
  milestones: string[];
  tools: string[];
  outcome: string;
}

const journeyStages: JourneyStage[] = [
  {
    id: 'discover',
    title: 'Discover',
    subtitle: 'Start Your Journey',
    icon: <UserIcon className="w-6 h-6" />,
    color: 'from-blue-500 to-cyan-500',
    milestones: [
      'Create your first workspace',
      'Explore the Business Model Canvas',
      'Get AI-powered suggestions',
      'Join a university class (optional)'
    ],
    tools: ['Interactive Demo', 'Free Workspace', 'AI Assistant'],
    outcome: 'Clear business concept'
  },
  {
    id: 'build',
    title: 'Build',
    subtitle: 'Develop Your Model',
    icon: <RocketIcon className="w-6 h-6" />,
    color: 'from-purple-500 to-pink-500',
    milestones: [
      'Complete your Business Model Canvas',
      'Track pivots and iterations',
      'Use advanced planning tools',
      'Document your journey'
    ],
    tools: ['Business Model Canvas', 'Lean Canvas', 'MVP Planner', 'Project Journal'],
    outcome: 'Validated business model'
  },
  {
    id: 'connect',
    title: 'Connect',
    subtitle: 'Join the Ecosystem',
    icon: <StarIcon className="w-6 h-6" />,
    color: 'from-green-500 to-emerald-500',
    milestones: [
      'Make your project public',
      'Connect with Buffalo mentors',
      'Access local resources',
      'Get professor feedback'
    ],
    tools: ['Public Projects', 'Buffalo Network', '43North Access', 'StartUp Buffalo'],
    outcome: 'Local support network'
  },
  {
    id: 'launch',
    title: 'Launch',
    subtitle: 'Go to Market',
    icon: <TrophyIcon className="w-6 h-6" />,
    color: 'from-orange-500 to-red-500',
    milestones: [
      'Export your completed canvas',
      'Apply to accelerators',
      'Secure funding opportunities',
      'Become a success story'
    ],
    tools: ['Export Tools', 'Pitch Deck', 'Investor Ready', 'Alumni Network'],
    outcome: 'Launched business'
  }
];

const UserJourneyFlow = () => {
  const [activeStage, setActiveStage] = useState<string>('discover');
  const active = journeyStages.find(s => s.id === activeStage)!;

  return (
    <section className="py-24 px-6 border-t border-white/5">
      <div className="max-w-7xl mx-auto">
        {/* Header */}
        <motion.div
          initial={{ opacity: 0, y: 20 }}
          animate={{ opacity: 1, y: 0 }}
          className="text-center mb-16"
        >
          <h2 className="text-4xl md:text-5xl font-bold mb-4 bg-gradient-to-b from-white to-zinc-400 bg-clip-text text-transparent">
            Your Entrepreneurial Journey
          </h2>
          <p className="text-lg text-zinc-400 max-w-2xl mx-auto">
            From first idea to funded startup - we're with you every step
          </p>
        </motion.div>

        {/* Journey Path Visual */}
        <div className="mb-12">
          <div className="flex items-center justify-between max-w-4xl mx-auto relative">
            {/* Connection Line */}
            <div className="absolute left-0 right-0 top-1/2 h-1 bg-gradient-to-r from-blue-500 via-purple-500 to-orange-500 -translate-y-1/2 rounded-full" />

            {/* Stage Nodes */}
            {journeyStages.map((stage, index) => (
              <motion.button
                key={stage.id}
                onClick={() => setActiveStage(stage.id)}
                initial={{ opacity: 0, scale: 0 }}
                animate={{ opacity: 1, scale: 1 }}
                transition={{ delay: index * 0.1 }}
                className="relative z-10"
              >
                <div className={`
                  w-16 h-16 md:w-20 md:h-20 rounded-full
                  bg-gradient-to-r ${stage.color}
                  flex items-center justify-center
                  transition-all duration-300 cursor-pointer
                  ${activeStage === stage.id ? 'scale-110 shadow-2xl' : 'scale-100'}
                `}>
                  {stage.icon}
                </div>
                <div className="mt-3 text-center">
                  <div className={`text-sm font-semibold transition-colors duration-300 ${
                    activeStage === stage.id ? 'text-white' : 'text-zinc-400'
                  }`}>
                    {stage.title}
                  </div>
                  <div className="text-xs text-zinc-500 mt-1 hidden md:block">
                    {stage.subtitle}
                  </div>
                </div>
              </motion.button>
            ))}
          </div>

          {/* Progress Indicator */}
          <div className="flex justify-center mt-8 gap-2">
            {journeyStages.map(stage => (
              <div
                key={stage.id}
                className={`h-1 w-12 rounded-full transition-all duration-300 ${
                  stage.id === activeStage
                    ? 'bg-white'
                    : 'bg-white/20'
                }`}
              />
            ))}
          </div>
        </div>

        {/* Active Stage Details */}
        <AnimatePresence mode="wait">
          <motion.div
            key={active.id}
            initial={{ opacity: 0, y: 20 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: -20 }}
            className="bg-gradient-to-br from-zinc-900 to-black border border-white/10 rounded-2xl p-8 md:p-12 max-w-4xl mx-auto"
          >
            <div className="grid md:grid-cols-2 gap-8">
              {/* Left: Stage Info */}
              <div>
                <div className="flex items-center gap-4 mb-6">
                  <div className={`w-14 h-14 rounded-xl bg-gradient-to-r ${active.color} flex items-center justify-center`}>
                    {active.icon}
                  </div>
                  <div>
                    <h3 className="text-2xl font-bold text-white">{active.title}</h3>
                    <p className="text-zinc-400">{active.subtitle}</p>
                  </div>
                </div>

                <div className="mb-6">
                  <h4 className="text-sm font-semibold text-zinc-400 mb-3">Key Milestones</h4>
                  <ul className="space-y-2">
                    {active.milestones.map((milestone, index) => (
                      <motion.li
                        key={index}
                        initial={{ opacity: 0, x: -10 }}
                        animate={{ opacity: 1, x: 0 }}
                        transition={{ delay: index * 0.1 }}
                        className="flex items-start gap-2"
                      >
                        <CheckCircleIcon className="w-5 h-5 text-green-400 mt-0.5 flex-shrink-0" />
                        <span className="text-sm text-zinc-300">{milestone}</span>
                      </motion.li>
                    ))}
                  </ul>
                </div>
              </div>

              {/* Right: Tools & Outcome */}
              <div>
                <div className="mb-6">
                  <h4 className="text-sm font-semibold text-zinc-400 mb-3">Available Tools</h4>
                  <div className="flex flex-wrap gap-2">
                    {active.tools.map((tool, index) => (
                      <motion.div
                        key={index}
                        initial={{ opacity: 0, scale: 0.9 }}
                        animate={{ opacity: 1, scale: 1 }}
                        transition={{ delay: index * 0.05 }}
                        className="px-3 py-1.5 bg-white/5 border border-white/10 rounded-lg text-sm text-zinc-300"
                      >
                        {tool}
                      </motion.div>
                    ))}
                  </div>
                </div>

                <div className="p-4 bg-gradient-to-r from-white/5 to-white/10 rounded-xl border border-white/20">
                  <div className="flex items-center gap-2 mb-2">
                    <LightningIcon className="w-5 h-5 text-yellow-400" />
                    <h4 className="text-sm font-semibold text-white">Expected Outcome</h4>
                  </div>
                  <p className="text-lg font-medium text-white">{active.outcome}</p>
                </div>

                {/* Stage-specific CTA */}
                <div className="mt-6">
                  {active.id === 'discover' && (
                    <button className="w-full px-6 py-3 bg-gradient-to-r from-blue-500 to-blue-600 hover:from-blue-600 hover:to-blue-700 text-white font-medium rounded-xl transition-all duration-300 shadow-xl shadow-blue-500/25">
                      Start Your Journey →
                    </button>
                  )}
                  {active.id === 'build' && (
                    <button className="w-full px-6 py-3 bg-white/10 hover:bg-white/20 border border-white/20 text-white font-medium rounded-xl transition-all duration-300">
                      Access Building Tools →
                    </button>
                  )}
                  {active.id === 'connect' && (
                    <button className="w-full px-6 py-3 bg-white/10 hover:bg-white/20 border border-white/20 text-white font-medium rounded-xl transition-all duration-300">
                      Join Buffalo Network →
                    </button>
                  )}
                  {active.id === 'launch' && (
                    <button className="w-full px-6 py-3 bg-gradient-to-r from-orange-500 to-red-500 hover:from-orange-600 hover:to-red-600 text-white font-medium rounded-xl transition-all duration-300 shadow-xl shadow-orange-500/25">
                      View Success Stories →
                    </button>
                  )}
                </div>
              </div>
            </div>
          </motion.div>
        </AnimatePresence>

        {/* Success Stats */}
        <motion.div
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          transition={{ delay: 0.6 }}
          className="mt-12 text-center"
        >
          <div className="inline-flex items-center gap-8 px-6 py-3 bg-white/5 rounded-full border border-white/10">
            <div className="flex items-center gap-2">
              <CheckCircleIcon className="w-5 h-5 text-green-400" />
              <span className="text-sm text-zinc-300">
                <span className="font-semibold text-white">67%</span> Complete Their Journey
              </span>
            </div>
            <div className="w-px h-5 bg-white/20" />
            <div className="flex items-center gap-2">
              <StarIcon className="w-5 h-5 text-yellow-400" />
              <span className="text-sm text-zinc-300">
                <span className="font-semibold text-white">$2M+</span> Funding Raised
              </span>
            </div>
          </div>
        </motion.div>
      </div>
    </section>
  );
};

export default UserJourneyFlow;