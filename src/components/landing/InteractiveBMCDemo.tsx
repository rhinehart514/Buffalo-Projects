import { useState, useRef } from 'react';
import { motion, AnimatePresence } from 'framer-motion';

interface DemoCanvasState {
  keyPartners: string;
  keyActivities: string;
  keyResources: string;
  valuePropositions: string;
  customerRelationships: string;
  channels: string;
  customerSegments: string;
  costStructure: string;
  revenueStreams: string;
}

interface DemoSection {
  id: keyof DemoCanvasState;
  title: string;
  placeholder: string;
  gridArea: string;
  color: string;
}

const demoSections: DemoSection[] = [
  {
    id: 'keyPartners',
    title: 'Key Partners',
    placeholder: 'Who are your key partners?',
    color: 'border-zinc-700 bg-zinc-900/50 hover:border-zinc-600',
    gridArea: 'partners'
  },
  {
    id: 'keyActivities',
    title: 'Key Activities',
    placeholder: 'What key activities does your business require?',
    color: 'border-zinc-700 bg-zinc-900/50 hover:border-zinc-600',
    gridArea: 'activities'
  },
  {
    id: 'keyResources',
    title: 'Key Resources',
    placeholder: 'What key resources do you need?',
    color: 'border-zinc-700 bg-zinc-900/50 hover:border-zinc-600',
    gridArea: 'resources'
  },
  {
    id: 'valuePropositions',
    title: 'Value Propositions',
    placeholder: 'What value do you deliver?',
    color: 'border-blue-500/30 bg-blue-500/10 hover:border-blue-500/50',
    gridArea: 'value'
  },
  {
    id: 'customerRelationships',
    title: 'Customer Relationships',
    placeholder: 'How do you interact with customers?',
    color: 'border-zinc-700 bg-zinc-900/50 hover:border-zinc-600',
    gridArea: 'relationships'
  },
  {
    id: 'channels',
    title: 'Channels',
    placeholder: 'How do you reach customers?',
    color: 'border-zinc-700 bg-zinc-900/50 hover:border-zinc-600',
    gridArea: 'channels'
  },
  {
    id: 'customerSegments',
    title: 'Customer Segments',
    placeholder: 'Who are you creating value for?',
    color: 'border-blue-500/30 bg-blue-500/10 hover:border-blue-500/50',
    gridArea: 'segments'
  },
  {
    id: 'costStructure',
    title: 'Cost Structure',
    placeholder: 'What are your main costs?',
    color: 'border-zinc-700 bg-zinc-900/50 hover:border-zinc-600',
    gridArea: 'costs'
  },
  {
    id: 'revenueStreams',
    title: 'Revenue Streams',
    placeholder: 'How do you make money?',
    color: 'border-green-500/30 bg-green-500/10 hover:border-green-500/50',
    gridArea: 'revenue'
  }
];

const sampleIdeas = [
  {
    name: "Local Food Delivery",
    data: {
      valuePropositions: "Fast delivery of local restaurant food within 30 minutes",
      customerSegments: "Busy professionals and college students in Buffalo",
      channels: "Mobile app and website",
      customerRelationships: "Automated service with live chat support",
      revenueStreams: "Delivery fees and restaurant commissions",
      keyResources: "Delivery fleet, mobile app, restaurant partnerships",
      keyActivities: "Order processing, delivery logistics, customer support",
      keyPartners: "Local restaurants, delivery drivers, payment processors",
      costStructure: "Driver wages, fuel costs, app maintenance, marketing"
    }
  },
  {
    name: "Coworking Space",
    data: {
      valuePropositions: "Flexible workspace for remote workers and startups",
      customerSegments: "Freelancers, remote workers, small startups in Buffalo",
      channels: "Website, social media, word of mouth",
      customerRelationships: "Community building events and networking",
      revenueStreams: "Monthly memberships, day passes, event hosting",
      keyResources: "Physical space, WiFi infrastructure, meeting rooms",
      keyActivities: "Space management, community events, customer service",
      keyPartners: "Real estate owners, furniture suppliers, coffee vendors",
      costStructure: "Rent, utilities, furniture, staff salaries, marketing"
    }
  },
  {
    name: "Online Learning Platform",
    data: {
      valuePropositions: "Personalized skill development courses for professionals",
      customerSegments: "Working professionals seeking career advancement",
      channels: "Online advertising, LinkedIn, corporate partnerships",
      customerRelationships: "Progress tracking and mentor support",
      revenueStreams: "Course subscriptions and corporate training packages",
      keyResources: "Content creators, learning platform, certification system",
      keyActivities: "Content creation, platform development, customer support",
      keyPartners: "Subject matter experts, corporations, certification bodies",
      costStructure: "Content creation, platform hosting, instructor payments"
    }
  }
];

interface InteractiveBMCDemoProps {
  onUpgrade: () => void;
}

const InteractiveBMCDemo = ({ onUpgrade }: InteractiveBMCDemoProps) => {
  const [demoData, setDemoData] = useState<DemoCanvasState>({
    keyPartners: '',
    keyActivities: '',
    keyResources: '',
    valuePropositions: '',
    customerRelationships: '',
    channels: '',
    customerSegments: '',
    costStructure: '',
    revenueStreams: ''
  });

  const [activeSection, setActiveSection] = useState<keyof DemoCanvasState | null>(null);
  const [showSampleLoader, setShowSampleLoader] = useState(false);
  const [typingEffect, setTypingEffect] = useState<{ sectionId: keyof DemoCanvasState; text: string } | null>(null);
  const [showGuidedHint, setShowGuidedHint] = useState(true);
  const [activeAnimations, setActiveAnimations] = useState<Set<string>>(new Set());
  const [showCelebration, setShowCelebration] = useState(false);
  const [currentLoadingIdea, setCurrentLoadingIdea] = useState<string>('');
  const textareaRefs = useRef<{ [key: string]: HTMLTextAreaElement | null }>({});

  const autoResize = (textarea: HTMLTextAreaElement) => {
    textarea.style.height = 'auto';
    textarea.style.height = Math.min(textarea.scrollHeight, 100) + 'px';
  };

  const getCompletionPercentage = () => {
    const completed = Object.values(demoData).filter((value: string) => value.trim().length > 0).length;
    return Math.round((completed / 9) * 100);
  };

  const updateSection = (sectionId: keyof DemoCanvasState, value: string) => {
    setDemoData(prev => ({
      ...prev,
      [sectionId]: value
    }));

    // Hide guided hint after first interaction
    if (showGuidedHint && value.trim().length > 0) {
      setShowGuidedHint(false);
    }
  };

  const typeText = async (sectionId: keyof DemoCanvasState, text: string) => {
    setTypingEffect({ sectionId, text: '' });

    // Add glow animation to active section
    setActiveAnimations(prev => new Set([...prev, sectionId]));

    for (let i = 0; i <= text.length; i++) {
      await new Promise(resolve => setTimeout(resolve, 30));
      const currentText = text.slice(0, i);
      setTypingEffect({ sectionId, text: currentText });
      updateSection(sectionId, currentText);

      // Auto-resize textarea as we type
      const textarea = textareaRefs.current[sectionId];
      if (textarea) {
        autoResize(textarea);
      }
    }

    setTypingEffect(null);

    // Remove glow animation after typing completes
    setTimeout(() => {
      setActiveAnimations(prev => {
        const newSet = new Set(prev);
        newSet.delete(sectionId);
        return newSet;
      });
    }, 500);
  };

  const loadSampleIdea = async (idea: typeof sampleIdeas[0]) => {
    setShowSampleLoader(true);
    setCurrentLoadingIdea(idea.name);
    setShowGuidedHint(false); // Hide hint when sample is loaded

    // Clear existing data first
    setDemoData({
      keyPartners: '',
      keyActivities: '',
      keyResources: '',
      valuePropositions: '',
      customerRelationships: '',
      channels: '',
      customerSegments: '',
      costStructure: '',
      revenueStreams: ''
    });

    await new Promise(resolve => setTimeout(resolve, 800));

    // Type each section in sequence for dramatic effect
    const sectionOrder: (keyof DemoCanvasState)[] = [
      'valuePropositions',
      'customerSegments',
      'channels',
      'revenueStreams',
      'keyResources',
      'keyActivities',
      'keyPartners',
      'customerRelationships',
      'costStructure'
    ];

    for (const sectionId of sectionOrder) {
      await typeText(sectionId, idea.data[sectionId]);
      await new Promise(resolve => setTimeout(resolve, 200));
    }

    setShowSampleLoader(false);

    // Trigger completion celebration if 100%
    if (getCompletionPercentage() === 100) {
      setShowCelebration(true);
      setTimeout(() => setShowCelebration(false), 3000);
    }
  };

  const handleUpgrade = () => {
    // Save demo data to localStorage so user doesn't lose their work
    if (getCompletionPercentage() > 0) {
      localStorage.setItem('buffalo-demo-data', JSON.stringify(demoData));
    }
    onUpgrade();
  };

  return (
    <div className="max-w-6xl mx-auto">
      {/* Demo Header */}
      <motion.div
        className="text-center mb-8"
        initial={{ opacity: 0, y: 20 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ duration: 0.6 }}
      >
        <h2 className="text-3xl font-bold mb-4 bg-gradient-to-b from-white to-zinc-400 bg-clip-text text-transparent">
          Experience the Magic
        </h2>
        <p className="text-zinc-400 text-lg mb-2">
          Watch your business idea come to life in real-time
        </p>
        <p className="text-sm text-blue-400 mb-6">
          ✨ No signup required • Try it right now • See why founders love it
        </p>

        {/* Sample Ideas with enhanced styling */}
        <div className="flex flex-wrap gap-3 justify-center mb-6">
          <span className="text-sm text-zinc-500 self-center">🚀 Watch a sample come alive:</span>
          {sampleIdeas.map((idea, index) => (
            <motion.button
              key={idea.name}
              onClick={() => loadSampleIdea(idea)}
              disabled={showSampleLoader}
              className="group px-6 py-3 bg-gradient-to-r from-blue-500/10 to-purple-500/10 hover:from-blue-500/20 hover:to-purple-500/20 border border-blue-500/20 hover:border-blue-500/40 rounded-xl text-sm transition-all duration-300 disabled:opacity-50 min-w-[44px] min-h-[44px] flex items-center justify-center relative overflow-hidden"
              whileHover={{ scale: 1.05, y: -2 }}
              whileTap={{ scale: 0.98 }}
              initial={{ opacity: 0, y: 10 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ delay: index * 0.1 }}
            >
              <div className="absolute inset-0 bg-gradient-to-r from-blue-400/0 via-blue-400/10 to-blue-400/0 group-hover:animate-pulse"></div>
              <span className="relative z-10 font-medium">{idea.name}</span>
            </motion.button>
          ))}
        </div>

        {/* Progress */}
        {getCompletionPercentage() > 0 && (
          <motion.div
            initial={{ opacity: 0, height: 0 }}
            animate={{ opacity: 1, height: 'auto' }}
            className="flex items-center justify-center gap-4 text-sm text-zinc-400 mb-4"
          >
            <div className="flex items-center gap-2">
              <div className="w-3 h-3 bg-blue-500 rounded-full"></div>
              <span>Progress: {getCompletionPercentage()}%</span>
            </div>
            <div className="w-1 h-4 bg-zinc-700 rounded-full"></div>
            <div>{Object.values(demoData).filter((v: string) => v.trim().length > 0).length} of 9 sections</div>
          </motion.div>
        )}

        {/* Smart Progress Hints */}
        <AnimatePresence>
          {getCompletionPercentage() >= 30 && getCompletionPercentage() < 70 && !typingEffect && (
            <motion.div
              initial={{ opacity: 0, y: 10 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: -10 }}
              className="text-center text-sm text-blue-400 mb-4 px-4 py-2 bg-blue-500/10 border border-blue-500/20 rounded-lg inline-block"
            >
              💡 Great start! Notice how your business idea is taking shape...
            </motion.div>
          )}
          {getCompletionPercentage() >= 70 && getCompletionPercentage() < 100 && !typingEffect && (
            <motion.div
              initial={{ opacity: 0, y: 10 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: -10 }}
              className="text-center text-sm text-green-400 mb-4 px-4 py-2 bg-green-500/10 border border-green-500/20 rounded-lg inline-block"
            >
              ⚡ Almost there! Your business model is nearly complete!
            </motion.div>
          )}
        </AnimatePresence>

        {/* Guided Hint */}
        <AnimatePresence>
          {showGuidedHint && getCompletionPercentage() === 0 && (
            <motion.div
              initial={{ opacity: 0, y: 10 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: -10 }}
              className="inline-flex items-center gap-2 px-4 py-2 bg-blue-500/10 border border-blue-500/20 rounded-lg text-sm text-blue-300 mb-4"
            >
              <span className="animate-pulse">👆</span>
              <span>Try a sample above, or click any section below to start building</span>
            </motion.div>
          )}
        </AnimatePresence>
      </motion.div>

      {/* Demo Canvas Grid */}
      <motion.div
        className="canvas-grid grid gap-3 mb-8 min-h-[500px]"
        style={{
          gridTemplateAreas: `
            "partners activities value relationships segments"
            "partners resources value channels segments"
            "costs costs revenue revenue revenue"
          `,
          gridTemplateColumns: '1fr 1fr 1fr 1fr 1fr',
          gridTemplateRows: '1fr 1fr 0.6fr'
        }}
        initial={{ opacity: 0, scale: 0.95 }}
        animate={{ opacity: 1, scale: 1 }}
        transition={{ duration: 0.5, delay: 0.2 }}
      >
        {demoSections.map((section, index) => (
          <motion.div
            key={section.id}
            className={`demo-section border rounded-lg p-3 transition-all duration-200 ${section.color} ${
              activeAnimations.has(section.id)
                ? 'ring-2 ring-blue-500 shadow-lg shadow-blue-500/25 scale-[1.02]'
                : activeSection === section.id
                ? 'ring-1 ring-blue-500 border-blue-500/50'
                : ''
            }`}
            style={{ gridArea: section.gridArea }}
            initial={{ opacity: 0, y: 10 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.3, delay: index * 0.03 }}
            whileHover={{ scale: 1.01 }}
          >
            <div className="h-full flex flex-col">
              <div className="flex items-center justify-between mb-2">
                <h3 className="font-semibold text-white text-xs">{section.title}</h3>
                {demoData[section.id].trim().length > 0 && (
                  <div className="w-2 h-2 bg-blue-500 rounded-full"></div>
                )}
              </div>

              <textarea
                ref={(el) => { if (el) {textareaRefs.current[section.id] = el;} }}
                value={typingEffect?.sectionId === section.id ? typingEffect.text : demoData[section.id]}
                onChange={(e) => {
                  updateSection(section.id, e.target.value);
                  autoResize(e.target);
                }}
                onFocus={() => setActiveSection(section.id)}
                onBlur={() => setActiveSection(null)}
                placeholder={section.placeholder}
                className="flex-1 bg-transparent text-white placeholder-zinc-500 text-xs resize-none outline-none min-h-[60px] max-h-[100px]"
                style={{ minHeight: '60px' }}
                disabled={typingEffect?.sectionId === section.id}
              />
            </div>
          </motion.div>
        ))}
      </motion.div>

      {/* Enhanced Loading Overlay */}
      <AnimatePresence>
        {showSampleLoader && (
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            className="fixed inset-0 bg-black/90 z-50 flex items-center justify-center"
          >
            <motion.div
              initial={{ scale: 0.9, opacity: 0 }}
              animate={{ scale: 1, opacity: 1 }}
              exit={{ scale: 0.9, opacity: 0 }}
              className="bg-zinc-900/95 backdrop-blur-sm border border-zinc-700 rounded-xl p-8 text-center max-w-md mx-4"
            >
              <motion.div
                animate={{ rotate: 360 }}
                transition={{ duration: 2, repeat: Infinity, ease: "linear" }}
                className="w-12 h-12 mx-auto mb-6 border-4 border-blue-500 border-t-transparent rounded-full"
              />
              <h3 className="text-xl font-bold text-white mb-3">
                Analyzing {currentLoadingIdea}...
              </h3>
              <div className="space-y-2 text-sm text-zinc-400">
                <motion.div
                  initial={{ opacity: 0 }}
                  animate={{ opacity: 1 }}
                  transition={{ delay: 0.5 }}
                  className="flex items-center justify-center gap-2"
                >
                  <svg className="w-4 h-4 text-green-400" fill="currentColor" viewBox="0 0 20 20">
                    <path fillRule="evenodd" d="M16.707 5.293a1 1 0 010 1.414l-8 8a1 1 0 01-1.414 0l-4-4a1 1 0 011.414-1.414L8 12.586l7.293-7.293a1 1 0 011.414 0z" clipRule="evenodd" />
                  </svg>
                  <span>Identifying market opportunities</span>
                </motion.div>
                <motion.div
                  initial={{ opacity: 0 }}
                  animate={{ opacity: 1 }}
                  transition={{ delay: 1.0 }}
                  className="flex items-center justify-center gap-2"
                >
                  <svg className="w-4 h-4 text-green-400" fill="currentColor" viewBox="0 0 20 20">
                    <path fillRule="evenodd" d="M16.707 5.293a1 1 0 010 1.414l-8 8a1 1 0 01-1.414 0l-4-4a1 1 0 011.414-1.414L8 12.586l7.293-7.293a1 1 0 011.414 0z" clipRule="evenodd" />
                  </svg>
                  <span>Mapping revenue streams</span>
                </motion.div>
                <motion.div
                  initial={{ opacity: 0 }}
                  animate={{ opacity: 1 }}
                  transition={{ delay: 1.5 }}
                  className="flex items-center justify-center gap-2"
                >
                  <div className="w-4 h-4 animate-spin border-2 border-blue-400 border-t-transparent rounded-full"></div>
                  <span>Building your canvas...</span>
                </motion.div>
              </div>
            </motion.div>
          </motion.div>
        )}
      </AnimatePresence>

      {/* Completion Celebration */}
      <AnimatePresence>
        {showCelebration && (
          <motion.div
            initial={{ scale: 0, opacity: 0 }}
            animate={{ scale: 1, opacity: 1 }}
            exit={{ scale: 0, opacity: 0 }}
            className="fixed inset-0 pointer-events-none z-50 flex items-center justify-center"
          >
            <motion.div
              animate={{
                scale: [1, 1.2, 1],
                rotate: [0, 5, -5, 0]
              }}
              transition={{
                duration: 2,
                repeat: 1,
                ease: "easeInOut"
              }}
              className="text-8xl"
            >
              🎉
            </motion.div>
            <motion.div
              initial={{ y: 50, opacity: 0 }}
              animate={{ y: 0, opacity: 1 }}
              className="absolute bottom-1/3 bg-zinc-900/95 backdrop-blur-sm border border-zinc-700 rounded-xl px-8 py-4 text-center"
            >
              <h3 className="text-2xl font-bold text-white mb-1">Amazing!</h3>
              <p className="text-blue-400 text-lg">Your business model is complete! 🚀</p>
            </motion.div>
          </motion.div>
        )}
      </AnimatePresence>

      {/* Progress Bar */}
      <motion.div
        className="mb-8 bg-zinc-800 rounded-full h-2 overflow-hidden"
        initial={{ opacity: 0 }}
        animate={{ opacity: 1 }}
        transition={{ delay: 0.5 }}
      >
        <motion.div
          className="h-full bg-gradient-to-r from-blue-500 to-blue-600 rounded-full"
          initial={{ width: 0 }}
          animate={{ width: `${getCompletionPercentage()}%` }}
          transition={{ duration: 0.8, ease: "easeOut" }}
        />
      </motion.div>

      {/* Upgrade CTA - Enhanced */}
      <motion.div
        className="text-center"
        initial={{ opacity: 0, y: 20 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ duration: 0.6, delay: 0.8 }}
      >
        <div className="relative bg-gradient-to-r from-blue-500/10 via-purple-500/10 to-blue-500/10 border border-blue-500/30 rounded-2xl p-8 mb-6 overflow-hidden">
          {/* Animated background effect */}
          <div className="absolute inset-0 bg-gradient-to-r from-blue-400/5 via-purple-400/5 to-blue-400/5 animate-pulse"></div>

          <div className="relative z-10">
            {getCompletionPercentage() > 0 ? (
              <>
                <h3 className="text-2xl font-bold text-white mb-2">
                  🎉 Amazing! You're {getCompletionPercentage()}% complete
                </h3>
                <p className="text-zinc-300 mb-4 text-lg">
                  Don't lose this progress! Create your permanent workspace in 30 seconds
                </p>
              </>
            ) : (
              <>
                <h3 className="text-2xl font-bold text-white mb-2">Ready to build something amazing?</h3>
                <p className="text-zinc-300 mb-4 text-lg">
                  Join 1000+ Buffalo entrepreneurs using our smart workspace
                </p>
              </>
            )}

            <div className="flex flex-col sm:flex-row gap-4 justify-center items-center">
              <motion.button
                onClick={handleUpgrade}
                className="group relative px-10 py-4 bg-gradient-to-r from-blue-500 to-blue-600 hover:from-blue-600 hover:to-blue-700 text-white font-bold rounded-xl transition-all duration-300 min-w-[250px] shadow-2xl shadow-blue-500/25 overflow-hidden"
                whileHover={{ y: -3, scale: 1.02 }}
                whileTap={{ scale: 0.98 }}
              >
                <div className="absolute inset-0 bg-white/20 translate-x-[-100%] group-hover:translate-x-[100%] transition-transform duration-700"></div>
                <span className="relative z-10 flex items-center justify-center gap-2">
                  {getCompletionPercentage() > 0 ? "🚀 Save My Progress" : "🎯 Start My Workspace"}
                </span>
              </motion.button>

              <div className="text-center">
                <div className="text-zinc-400 text-sm">
                  {getCompletionPercentage() > 0 ? "✅ Your work will transfer instantly" : "⚡ Free forever • No credit card"}
                </div>
                <div className="text-zinc-500 text-xs mt-1">
                  ⏱️ 30-second setup • 🔒 Buffalo-local data
                </div>
              </div>
            </div>
          </div>
        </div>

        <div className="flex items-center justify-center gap-6 text-xs text-zinc-500">
          <div className="flex items-center gap-2">
            <svg className="w-4 h-4 text-green-400" fill="currentColor" viewBox="0 0 20 20">
              <path fillRule="evenodd" d="M16.707 5.293a1 1 0 010 1.414l-8 8a1 1 0 01-1.414 0l-4-4a1 1 0 011.414-1.414L8 12.586l7.293-7.293a1 1 0 011.414 0z" clipRule="evenodd" />
            </svg>
            <span>Auto-save enabled</span>
          </div>
          <div className="flex items-center gap-2">
            <svg className="w-4 h-4 text-blue-400" fill="currentColor" viewBox="0 0 20 20">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M13 10V3L4 14h7v7l9-11h-7z" />
            </svg>
            <span>AI suggestions included</span>
          </div>
        </div>
      </motion.div>

      {/* Mobile Responsive CSS */}
      <style>{`
        @media (max-width: 1024px) {
          .canvas-grid {
            grid-template-areas:
              "value value"
              "segments relationships"
              "channels activities"
              "partners resources"
              "costs revenue" !important;
            grid-template-columns: 1fr 1fr !important;
            grid-template-rows: auto auto auto auto auto !important;
            gap: 0.75rem !important;
          }
        }

        @media (max-width: 640px) {
          .canvas-grid {
            grid-template-areas:
              "value"
              "segments"
              "relationships"
              "channels"
              "activities"
              "partners"
              "resources"
              "costs"
              "revenue" !important;
            grid-template-columns: 1fr !important;
            grid-template-rows: repeat(9, auto) !important;
            gap: 0.75rem !important;
          }

          .demo-section {
            padding: 1rem !important;
            min-height: 80px !important;
          }

          .demo-section textarea {
            font-size: 16px !important; /* Prevents zoom on iOS */
            min-height: 40px !important;
          }

          .demo-section h3 {
            font-size: 0.875rem !important;
            margin-bottom: 0.5rem !important;
          }

          /* Enhanced touch targets for mobile */
          .demo-section:focus-within {
            transform: scale(1.02) !important;
            z-index: 10 !important;
          }
        }

        /* Add smooth scrolling for mobile demo */
        @media (max-width: 640px) {
          .canvas-grid {
            scroll-behavior: smooth;
          }
        }
      `}</style>
    </div>
  );
};

export default InteractiveBMCDemo;