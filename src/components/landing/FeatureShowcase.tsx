import { useState } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import {
  RocketIcon,
  SparklesIcon,
  LightningIcon,
  TrophyIcon,
  BarChart3Icon,
  CheckCircleIcon,
  ClockIcon,
  StarIcon
} from '../Icons';

interface Feature {
  id: string;
  title: string;
  subtitle: string;
  icon: React.ReactNode;
  color: string;
  features: string[];
  preview?: React.ReactNode;
  stats?: string;
}

const features: Feature[] = [
  {
    id: 'ai-powered',
    title: 'AI-Powered Intelligence',
    subtitle: 'Your 24/7 business advisor',
    icon: <SparklesIcon className="w-6 h-6" />,
    color: 'from-purple-500 to-pink-500',
    features: [
      'Personalized suggestions for every canvas section',
      'Industry-specific insights and examples',
      'Automatic research recommendations',
      'Smart pivot detection and analysis',
      'Context-aware guidance based on your progress'
    ],
    stats: '10,000+ AI suggestions generated'
  },
  {
    id: 'education',
    title: 'Academic Integration',
    subtitle: 'Built for universities',
    icon: <TrophyIcon className="w-6 h-6" />,
    color: 'from-blue-500 to-cyan-500',
    features: [
      'Professor dashboard for class management',
      'Student progress tracking and analytics',
      'Assignment workflows and grading',
      'Class code system for easy onboarding',
      'University-specific resources and mentors'
    ],
    stats: 'Used by UB, Canisius, Buffalo State'
  },
  {
    id: 'ecosystem',
    title: 'Buffalo Ecosystem',
    subtitle: 'Connected to your local network',
    icon: <StarIcon className="w-6 h-6" />,
    color: 'from-green-500 to-emerald-500',
    features: [
      'Direct links to 43North and StartUp Buffalo',
      'Local mentor network access',
      'Buffalo-specific resources and funding',
      'University partnership benefits',
      'Local success story showcases'
    ],
    stats: '150+ Buffalo projects launched'
  },
  {
    id: 'tools',
    title: 'Complete Tool Suite',
    subtitle: 'Everything you need to succeed',
    icon: <RocketIcon className="w-6 h-6" />,
    color: 'from-orange-500 to-red-500',
    features: [
      'Business Model Canvas with 9 sections',
      'Lean Canvas for rapid iteration',
      'MVP Planner for product development',
      'Customer Interview Guide',
      'Project Journal for documentation'
    ],
    stats: '5 integrated planning tools'
  },
  {
    id: 'analytics',
    title: 'Advanced Analytics',
    subtitle: 'Track every pivot and decision',
    icon: <BarChart3Icon className="w-6 h-6" />,
    color: 'from-indigo-500 to-purple-500',
    features: [
      'Real-time progress tracking',
      'Pivot history and version control',
      'Cross-tool insights and connections',
      'Export capabilities for presentations',
      'Completion metrics and milestones'
    ],
    stats: 'Average 67% completion rate'
  },
  {
    id: 'sharing',
    title: 'Share & Collaborate',
    subtitle: 'Work with others on your project',
    icon: <LightningIcon className="w-6 h-6" />,
    color: 'from-yellow-500 to-orange-500',
    features: [
      'Share projects with unique codes',
      'Public showcase for completed projects',
      'Get feedback from mentors',
      'Connect with Buffalo community',
      'Export to presentations'
    ],
    stats: '1000+ active projects'
  }
];

const FeatureShowcase = () => {
  const [activeFeature, setActiveFeature] = useState<string>('ai-powered');
  const active = features.find(f => f.id === activeFeature)!;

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
            The Complete Entrepreneurial Platform
          </h2>
          <p className="text-lg text-zinc-400 max-w-2xl mx-auto">
            More than a canvas tool - a comprehensive ecosystem for building successful ventures
          </p>

          {/* Success Metrics Bar */}
          <div className="mt-8 flex flex-wrap justify-center gap-8 text-sm">
            <div className="flex items-center gap-2">
              <CheckCircleIcon className="w-5 h-5 text-green-400" />
              <span className="text-zinc-300">150+ Active Projects</span>
            </div>
            <div className="flex items-center gap-2">
              <StarIcon className="w-5 h-5 text-yellow-400" />
              <span className="text-zinc-300">1000+ Entrepreneurs</span>
            </div>
            <div className="flex items-center gap-2">
              <TrophyIcon className="w-5 h-5 text-blue-400" />
              <span className="text-zinc-300">3 Universities</span>
            </div>
            <div className="flex items-center gap-2">
              <ClockIcon className="w-5 h-5 text-purple-400" />
              <span className="text-zinc-300">30 Second Setup</span>
            </div>
          </div>
        </motion.div>

        {/* Feature Navigation */}
        <div className="grid grid-cols-2 md:grid-cols-3 lg:grid-cols-6 gap-4 mb-12">
          {features.map((feature, index) => (
            <motion.button
              key={feature.id}
              onClick={() => setActiveFeature(feature.id)}
              initial={{ opacity: 0, y: 20 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ delay: index * 0.1 }}
              className={`p-4 rounded-xl border transition-all duration-300 ${
                activeFeature === feature.id
                  ? 'bg-white/10 border-white/30 shadow-xl'
                  : 'bg-white/5 border-white/10 hover:bg-white/10 hover:border-white/20'
              }`}
            >
              <div className={`w-12 h-12 rounded-lg bg-gradient-to-r ${feature.color} flex items-center justify-center mx-auto mb-3`}>
                {feature.icon}
              </div>
              <h3 className="text-sm font-semibold text-white">{feature.title}</h3>
            </motion.button>
          ))}
        </div>

        {/* Active Feature Display */}
        <AnimatePresence mode="wait">
          <motion.div
            key={active.id}
            initial={{ opacity: 0, x: 20 }}
            animate={{ opacity: 1, x: 0 }}
            exit={{ opacity: 0, x: -20 }}
            className="bg-gradient-to-br from-zinc-900 to-black border border-white/10 rounded-2xl p-8 md:p-12"
          >
            <div className="grid md:grid-cols-2 gap-8">
              {/* Left: Feature Details */}
              <div>
                <div className="flex items-center gap-4 mb-6">
                  <div className={`w-16 h-16 rounded-xl bg-gradient-to-r ${active.color} flex items-center justify-center`}>
                    {active.icon}
                  </div>
                  <div>
                    <h3 className="text-2xl font-bold text-white">{active.title}</h3>
                    <p className="text-zinc-400">{active.subtitle}</p>
                  </div>
                </div>

                <ul className="space-y-3 mb-6">
                  {active.features.map((feature, index) => (
                    <motion.li
                      key={index}
                      initial={{ opacity: 0, x: -10 }}
                      animate={{ opacity: 1, x: 0 }}
                      transition={{ delay: index * 0.1 }}
                      className="flex items-start gap-3"
                    >
                      <CheckCircleIcon className="w-5 h-5 text-green-400 mt-0.5 flex-shrink-0" />
                      <span className="text-zinc-300">{feature}</span>
                    </motion.li>
                  ))}
                </ul>

                {active.stats && (
                  <div className="inline-flex items-center gap-2 px-4 py-2 bg-white/5 rounded-lg border border-white/10">
                    <LightningIcon className="w-4 h-4 text-yellow-400" />
                    <span className="text-sm text-zinc-300 font-medium">{active.stats}</span>
                  </div>
                )}
              </div>

              {/* Right: Visual Preview */}
              <div className="relative">
                <div className={`absolute inset-0 bg-gradient-to-r ${active.color} opacity-10 blur-3xl`}></div>
                <div className="relative bg-zinc-900 border border-white/10 rounded-xl p-6">
                  {/* Feature-specific preview content */}
                  {active.id === 'ai-powered' && (
                    <div className="space-y-4">
                      <div className="p-4 bg-blue-500/10 border border-blue-500/30 rounded-lg">
                        <div className="flex items-start gap-3">
                          <SparklesIcon className="w-5 h-5 text-blue-400 mt-0.5" />
                          <div>
                            <p className="text-sm font-medium text-blue-300 mb-1">AI Suggestion</p>
                            <p className="text-sm text-zinc-300">
                              "Consider targeting busy professionals who value time-saving solutions.
                              Your 30-minute delivery promise could be your key differentiator."
                            </p>
                          </div>
                        </div>
                      </div>
                      <div className="text-xs text-zinc-500">Personalized for your business model</div>
                    </div>
                  )}

                  {active.id === 'education' && (
                    <div className="space-y-4">
                      <div className="flex items-center justify-between p-3 bg-white/5 rounded-lg">
                        <span className="text-sm text-zinc-300">CS 101 - Entrepreneurship</span>
                        <span className="text-xs px-2 py-1 bg-green-500/20 text-green-400 rounded">24 Students</span>
                      </div>
                      <div className="grid grid-cols-3 gap-2">
                        <div className="text-center p-3 bg-white/5 rounded-lg">
                          <div className="text-xl font-bold text-white">67%</div>
                          <div className="text-xs text-zinc-500">Avg Progress</div>
                        </div>
                        <div className="text-center p-3 bg-white/5 rounded-lg">
                          <div className="text-xl font-bold text-white">18</div>
                          <div className="text-xs text-zinc-500">Completed</div>
                        </div>
                        <div className="text-center p-3 bg-white/5 rounded-lg">
                          <div className="text-xl font-bold text-white">3</div>
                          <div className="text-xs text-zinc-500">Need Help</div>
                        </div>
                      </div>
                    </div>
                  )}

                  {active.id === 'ecosystem' && (
                    <div className="space-y-3">
                      <div className="p-3 bg-white/5 rounded-lg flex items-center justify-between">
                        <span className="text-sm text-zinc-300">43North</span>
                        <span className="text-xs text-blue-400">$5M Competition →</span>
                      </div>
                      <div className="p-3 bg-white/5 rounded-lg flex items-center justify-between">
                        <span className="text-sm text-zinc-300">StartUp Buffalo</span>
                        <span className="text-xs text-green-400">Mentorship →</span>
                      </div>
                      <div className="p-3 bg-white/5 rounded-lg flex items-center justify-between">
                        <span className="text-sm text-zinc-300">UB Blackstone</span>
                        <span className="text-xs text-purple-400">LaunchPad →</span>
                      </div>
                    </div>
                  )}

                  {active.id === 'tools' && (
                    <div className="grid grid-cols-2 gap-3">
                      {['Business Model Canvas', 'Lean Canvas', 'MVP Planner', 'Interview Guide', 'Project Journal'].map((tool, i) => (
                        <div key={i} className="p-3 bg-white/5 rounded-lg border border-white/10 text-center">
                          <div className="text-sm text-zinc-300">{tool}</div>
                        </div>
                      ))}
                    </div>
                  )}

                  {active.id === 'analytics' && (
                    <div className="space-y-3">
                      <div className="flex items-center justify-between">
                        <span className="text-sm text-zinc-400">Overall Progress</span>
                        <span className="text-sm font-medium text-white">67%</span>
                      </div>
                      <div className="w-full bg-zinc-800 rounded-full h-2">
                        <div className="bg-gradient-to-r from-blue-500 to-green-500 h-2 rounded-full" style={{width: '67%'}}></div>
                      </div>
                      <div className="grid grid-cols-2 gap-2 mt-4">
                        <div className="text-center p-2 bg-white/5 rounded">
                          <div className="text-lg font-bold text-white">3</div>
                          <div className="text-xs text-zinc-500">Pivots</div>
                        </div>
                        <div className="text-center p-2 bg-white/5 rounded">
                          <div className="text-lg font-bold text-white">12</div>
                          <div className="text-xs text-zinc-500">Versions</div>
                        </div>
                      </div>
                    </div>
                  )}

                  {active.id === 'sharing' && (
                    <div className="space-y-3">
                      <div className="p-3 bg-white/5 rounded-lg">
                        <div className="flex items-center justify-between mb-2">
                          <span className="text-sm font-medium text-white">Project Code</span>
                          <span className="font-mono text-sm text-blue-400">BUF-X7K9</span>
                        </div>
                        <div className="text-xs text-zinc-500">Share with team members</div>
                      </div>
                      <div className="flex gap-2">
                        <button className="flex-1 px-3 py-2 bg-white/5 rounded-lg text-xs text-zinc-300 hover:bg-white/10">
                          Export PDF
                        </button>
                        <button className="flex-1 px-3 py-2 bg-white/5 rounded-lg text-xs text-zinc-300 hover:bg-white/10">
                          Make Public
                        </button>
                      </div>
                      <div className="text-xs text-zinc-500 text-center">Real-time collaboration</div>
                    </div>
                  )}
                </div>
              </div>
            </div>
          </motion.div>
        </AnimatePresence>

        {/* CTA */}
        <motion.div
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          transition={{ delay: 0.8 }}
          className="text-center mt-12"
        >
          <p className="text-zinc-400 mb-4">Ready to experience the full platform?</p>
          <button className="px-8 py-3 bg-gradient-to-r from-blue-500 to-blue-600 hover:from-blue-600 hover:to-blue-700 text-white font-medium rounded-xl transition-all duration-300 shadow-xl shadow-blue-500/25">
            Start Your Free Workspace →
          </button>
        </motion.div>
      </div>
    </section>
  );
};

export default FeatureShowcase;