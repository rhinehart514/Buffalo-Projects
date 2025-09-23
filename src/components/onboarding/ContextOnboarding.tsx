import React, { useState, useRef } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import { Workspace, ContextNote, ProjectDocument, ProjectContext } from '../../types';
import { Button } from '../ui/Button';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '../ui/Card';
import DocumentService from '../../services/documentService';
import { logger } from '../../utils/logger';

interface ContextOnboardingProps {
  workspace: Workspace;
  onComplete: (contextData: {
    documents: ProjectDocument[];
    contextNotes: ContextNote[];
    projectGoals: string;
    targetCustomer: string;
    keyAssumptions: string[];
    projectContext: ProjectContext;
  }) => void;
  onSkip: () => void;
}

interface OnboardingStep {
  id: string;
  title: string;
  description: string;
  icon: string;
  optional?: boolean;
}

const ONBOARDING_STEPS: OnboardingStep[] = [
  {
    id: 'welcome',
    title: 'Welcome to Buffalo Projects',
    description: 'Let\'s set up your project context for personalized guidance',
    icon: '🏙️'
  },
  {
    id: 'buffalo-connection',
    title: 'Buffalo Connection',
    description: 'Help us understand your connection to Buffalo',
    icon: '🏠'
  },
  {
    id: 'venture-stage',
    title: 'Project Stage & Industry',
    description: 'Where are you in your entrepreneurial journey?',
    icon: '🚀'
  },
  {
    id: 'resources',
    title: 'Resources & Timeline',
    description: 'What resources do you have available?',
    icon: '⏱️'
  },
  {
    id: 'goals',
    title: 'Project Goals',
    description: 'What are you trying to achieve with this project?',
    icon: '🎯'
  },
  {
    id: 'customer',
    title: 'Target Customer',
    description: 'Who is your ideal customer or user?',
    icon: '👥'
  },
  {
    id: 'assumptions',
    title: 'Key Assumptions',
    description: 'What assumptions are you making about your business?',
    icon: '💭'
  },
  {
    id: 'documents',
    title: 'Upload Documents',
    description: 'Share any existing research, business plans, or relevant files',
    icon: '📄',
    optional: true
  },
  {
    id: 'insights',
    title: 'Quick Insights',
    description: 'Add any key insights or notes you already have',
    icon: '💡',
    optional: true
  }
];

const ContextOnboarding = ({ workspace, onComplete, onSkip }: ContextOnboardingProps) => {
  const [currentStep, setCurrentStep] = useState(0);
  const [contextData, setContextData] = useState({
    projectGoals: '',
    targetCustomer: '',
    keyAssumptions: [] as string[],
    documents: [] as ProjectDocument[],
    contextNotes: [] as ContextNote[],
    projectContext: {
      buffaloConnection: 'resident' as const,
      buffaloDetails: '',
      industry: 'technology' as const,
      customIndustry: '',
      stage: 'idea' as const,
      timeCommitment: 'part-time' as const,
      timeline: '3-months' as const,
      teamSize: 'solo' as const,
      budget: 'bootstrap' as const,
      primaryGoal: 'learning' as const,
      successMetrics: ''
    } as ProjectContext
  });
  const [newAssumption, setNewAssumption] = useState('');
  const [newNote, setNewNote] = useState({ title: '', content: '', category: 'general' as const });
  const [uploading, setUploading] = useState(false);
  const fileInputRef = useRef<HTMLInputElement>(null);

  const currentStepData = ONBOARDING_STEPS[currentStep];
  const isLastStep = currentStep === ONBOARDING_STEPS.length - 1;
  const canProceed = () => {
    switch (currentStepData.id) {
      case 'welcome':
        return true;
      case 'buffalo-connection':
        return contextData.projectContext.buffaloConnection !== null;
      case 'venture-stage':
        return contextData.projectContext.industry !== null && contextData.projectContext.stage !== null;
      case 'resources':
        return true; // All have defaults
      case 'goals':
        return contextData.projectGoals.trim().length > 0;
      case 'customer':
        return contextData.targetCustomer.trim().length > 0;
      case 'assumptions':
        return contextData.keyAssumptions.length > 0;
      case 'documents':
        return true; // Optional step
      case 'insights':
        return true; // Optional step
      default:
        return true;
    }
  };

  const handleNext = () => {
    if (isLastStep) {
      handleComplete();
    } else {
      setCurrentStep(prev => prev + 1);
    }
  };

  const handleBack = () => {
    if (currentStep > 0) {
      setCurrentStep(prev => prev - 1);
    }
  };

  const handleComplete = () => {
    onComplete(contextData);
  };

  const addAssumption = () => {
    if (newAssumption.trim()) {
      setContextData(prev => ({
        ...prev,
        keyAssumptions: [...prev.keyAssumptions, newAssumption.trim()]
      }));
      setNewAssumption('');
    }
  };

  const removeAssumption = (index: number) => {
    setContextData(prev => ({
      ...prev,
      keyAssumptions: prev.keyAssumptions.filter((_, i) => i !== index)
    }));
  };

  const handleFileUpload = async (event: React.ChangeEvent<HTMLInputElement>) => {
    const files = event.target.files;
    if (!files || files.length === 0) {return;}

    const file = files[0];
    setUploading(true);

    try {
      const newDocument = await DocumentService.uploadDocument(file, workspace.code);
      setContextData(prev => ({
        ...prev,
        documents: [...prev.documents, newDocument]
      }));
      
      if (fileInputRef.current) {
        fileInputRef.current.value = '';
      }
    } catch (error) {
      logger.error('Upload failed:', error);
    } finally {
      setUploading(false);
    }
  };

  const addContextNote = () => {
    if (newNote.title.trim() && newNote.content.trim()) {
      const note: ContextNote = {
        id: 'note_' + Date.now().toString(36),
        title: newNote.title.trim(),
        content: newNote.content.trim(),
        category: newNote.category,
        createdAt: new Date().toISOString(),
        tags: extractTags(newNote.content)
      };

      setContextData(prev => ({
        ...prev,
        contextNotes: [...prev.contextNotes, note]
      }));

      setNewNote({ title: '', content: '', category: 'general' });
    }
  };

  const extractTags = (content: string): string[] => {
    const text = content.toLowerCase();
    const tags: string[] = [];

    if (/\b(market|size|growth|trend)\b/.test(text)) {tags.push('market-analysis');}
    if (/\b(competitor|competition|rival)\b/.test(text)) {tags.push('competitive');}
    if (/\b(customer|user|segment|persona)\b/.test(text)) {tags.push('customer-focused');}
    if (/\b(revenue|pricing|cost|financial)\b/.test(text)) {tags.push('financial');}

    return tags.length > 0 ? tags : ['general'];
  };

  const renderStepContent = () => {
    switch (currentStepData.id) {
      case 'welcome':
        return (
          <div className="text-center py-8">
            <div className="text-6xl mb-6">🏙️</div>
            <h2 className="text-2xl font-bold text-white mb-4">Welcome to Buffalo Projects</h2>
            <p className="text-[#a3a3a3] text-lg mb-6 max-w-2xl mx-auto">
              Buffalo's entrepreneurial resource hub with smart business tools. We'll collect context about your project
              to provide personalized guidance, MVP planning, and connections to Buffalo's startup ecosystem.
            </p>
            <div className="bg-[#0070f3]/5 border border-[#0070f3]/20 rounded-lg p-4 max-w-md mx-auto">
              <div className="flex items-center space-x-2 text-[#0070f3] text-sm">
                <span>⚡</span>
                <span>3-5 minutes • Unlocks personalized AI assistance</span>
              </div>
            </div>
          </div>
        );

      case 'buffalo-connection':
        return (
          <div className="space-y-6">
            <div>
              <label className="block text-lg font-medium text-white mb-4">
                What's your connection to Buffalo?
              </label>
              <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
                {[
                  { value: 'resident', icon: '🏠', label: 'Buffalo Resident', desc: 'Live in WNY area' },
                  { value: 'student', icon: '🎓', label: 'Student', desc: 'UB, Canisius, etc.' },
                  { value: 'alumni', icon: '🎓', label: 'Alumni', desc: 'Graduated from Buffalo school' },
                  { value: 'visitor', icon: '✈️', label: 'Visitor', desc: 'Exploring Buffalo opportunities' },
                  { value: 'remote', icon: '🌐', label: 'Remote', desc: 'Interested in Buffalo ecosystem' }
                ].map((option) => (
                  <button
                    key={option.value}
                    type="button"
                    onClick={() => setContextData(prev => ({
                      ...prev,
                      projectContext: { ...prev.projectContext, buffaloConnection: option.value as any }
                    }))}
                    className={`p-4 rounded-lg border-2 transition-all text-left ${
                      contextData.projectContext.buffaloConnection === option.value
                        ? 'border-blue-500 bg-blue-500/10 ring-2 ring-blue-500/20'
                        : 'border-zinc-700 hover:border-zinc-500 hover:bg-zinc-900/50'
                    }`}
                  >
                    <div className="flex items-center gap-3">
                      <span className="text-2xl">{option.icon}</span>
                      <div>
                        <div className="font-medium text-white">{option.label}</div>
                        <div className="text-xs text-gray-400">{option.desc}</div>
                      </div>
                    </div>
                  </button>
                ))}
              </div>

              {contextData.projectContext.buffaloConnection && (
                <div className="mt-4">
                  <input
                    type="text"
                    value={contextData.projectContext.buffaloDetails}
                    onChange={(e) => setContextData(prev => ({
                      ...prev,
                      projectContext: { ...prev.projectContext, buffaloDetails: e.target.value }
                    }))}
                    className="w-full px-4 py-3 bg-[#111111] border border-[#262626] text-white rounded-lg focus:border-[#0070f3] focus:outline-none transition-colors"
                    placeholder="Optional: Tell us more (e.g., UB Engineering, Local Business Owner, 43North Alumni...)"
                  />
                </div>
              )}
            </div>
            <div className="text-sm text-[#737373]">
              🏠 This helps us connect you with relevant Buffalo resources and opportunities
            </div>
          </div>
        );

      case 'venture-stage':
        return (
          <div className="space-y-6">
            <div className="space-y-4">
              <div>
                <label className="block text-lg font-medium text-white mb-3">
                  What industry are you working in?
                </label>
                <div className="grid grid-cols-2 md:grid-cols-4 gap-2">
                  {[
                    { value: 'technology', icon: '💻', label: 'Technology' },
                    { value: 'retail', icon: '🛍️', label: 'Retail' },
                    { value: 'food-service', icon: '🍽️', label: 'Food Service' },
                    { value: 'healthcare', icon: '🏥', label: 'Healthcare' },
                    { value: 'education', icon: '📚', label: 'Education' },
                    { value: 'consulting', icon: '💼', label: 'Consulting' },
                    { value: 'manufacturing', icon: '🏭', label: 'Manufacturing' },
                    { value: 'other', icon: '📋', label: 'Other' }
                  ].map((option) => (
                    <button
                      key={option.value}
                      type="button"
                      onClick={() => setContextData(prev => ({
                        ...prev,
                        projectContext: { ...prev.projectContext, industry: option.value as any }
                      }))}
                      className={`p-3 rounded-lg border transition-all text-center ${
                        contextData.projectContext.industry === option.value
                          ? 'border-blue-500 bg-blue-500/10 text-blue-400'
                          : 'border-zinc-700 hover:border-zinc-500 text-gray-300'
                      }`}
                    >
                      <div className="text-lg mb-1">{option.icon}</div>
                      <div className="text-xs">{option.label}</div>
                    </button>
                  ))}
                </div>
                {contextData.projectContext.industry === 'other' && (
                  <input
                    type="text"
                    value={contextData.projectContext.customIndustry}
                    onChange={(e) => setContextData(prev => ({
                      ...prev,
                      projectContext: { ...prev.projectContext, customIndustry: e.target.value }
                    }))}
                    className="w-full px-4 py-3 bg-[#111111] border border-[#262626] text-white rounded-lg focus:border-[#0070f3] focus:outline-none transition-colors mt-3"
                    placeholder="Specify your industry..."
                  />
                )}
              </div>

              <div>
                <label className="block text-lg font-medium text-white mb-3">
                  What stage is your project at?
                </label>
                <div className="space-y-2">
                  {[
                    { value: 'idea', label: 'Just an Idea', desc: 'Have a concept, need to flesh it out' },
                    { value: 'research', label: 'Research Phase', desc: 'Validating market and customer needs' },
                    { value: 'prototype', label: 'Building Prototype', desc: 'Creating first version or mockups' },
                    { value: 'testing', label: 'Testing with Users', desc: 'Getting feedback and iterating' },
                    { value: 'launch-ready', label: 'Ready to Launch', desc: 'Final preparations for market entry' },
                    { value: 'launched', label: 'Already Launched', desc: 'Live product, focusing on growth' }
                  ].map((option) => (
                    <button
                      key={option.value}
                      type="button"
                      onClick={() => setContextData(prev => ({
                        ...prev,
                        projectContext: { ...prev.projectContext, stage: option.value as any }
                      }))}
                      className={`w-full p-4 rounded-lg border-2 transition-all text-left ${
                        contextData.projectContext.stage === option.value
                          ? 'border-blue-500 bg-blue-500/10'
                          : 'border-zinc-700 hover:border-zinc-500'
                      }`}
                    >
                      <div className="font-medium text-white">{option.label}</div>
                      <div className="text-sm text-gray-400">{option.desc}</div>
                    </button>
                  ))}
                </div>
              </div>
            </div>
            <div className="text-sm text-[#737373]">
              🚀 This helps us customize tools and suggestions for your current needs
            </div>
          </div>
        );

      case 'resources':
        return (
          <div className="space-y-6">
            <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
              <div>
                <label className="block text-lg font-medium text-white mb-3">
                  Time Commitment
                </label>
                <div className="space-y-2">
                  {[
                    { value: 'part-time', label: 'Part-time', desc: 'Evenings & weekends' },
                    { value: 'full-time', label: 'Full-time', desc: 'This is my main focus' },
                    { value: 'evenings', label: 'Evenings only', desc: 'After work/school' },
                    { value: 'weekends', label: 'Weekends only', desc: 'Saturday & Sunday' }
                  ].map((option) => (
                    <button
                      key={option.value}
                      type="button"
                      onClick={() => setContextData(prev => ({
                        ...prev,
                        projectContext: { ...prev.projectContext, timeCommitment: option.value as any }
                      }))}
                      className={`w-full p-3 rounded-lg border transition-all text-left ${
                        contextData.projectContext.timeCommitment === option.value
                          ? 'border-blue-500 bg-blue-500/10'
                          : 'border-zinc-700 hover:border-zinc-500'
                      }`}
                    >
                      <div className="font-medium text-white text-sm">{option.label}</div>
                      <div className="text-xs text-gray-400">{option.desc}</div>
                    </button>
                  ))}
                </div>
              </div>

              <div>
                <label className="block text-lg font-medium text-white mb-3">
                  Timeline Goal
                </label>
                <div className="space-y-2">
                  {[
                    { value: '1-month', label: '1 Month', desc: 'Quick validation' },
                    { value: '3-months', label: '3 Months', desc: 'Solid MVP launch' },
                    { value: '6-months', label: '6 Months', desc: 'Full product build' },
                    { value: '1-year', label: '1 Year+', desc: 'Long-term project' }
                  ].map((option) => (
                    <button
                      key={option.value}
                      type="button"
                      onClick={() => setContextData(prev => ({
                        ...prev,
                        projectContext: { ...prev.projectContext, timeline: option.value as any }
                      }))}
                      className={`w-full p-3 rounded-lg border transition-all text-left ${
                        contextData.projectContext.timeline === option.value
                          ? 'border-blue-500 bg-blue-500/10'
                          : 'border-zinc-700 hover:border-zinc-500'
                      }`}
                    >
                      <div className="font-medium text-white text-sm">{option.label}</div>
                      <div className="text-xs text-gray-400">{option.desc}</div>
                    </button>
                  ))}
                </div>
              </div>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
              <div>
                <label className="block text-lg font-medium text-white mb-3">
                  Team Size
                </label>
                <div className="grid grid-cols-2 gap-2">
                  {[
                    { value: 'solo', label: 'Solo', icon: '👤' },
                    { value: 'duo', label: 'Duo', icon: '👥' },
                    { value: 'small-team', label: 'Small Team', icon: '👪' },
                    { value: 'large-team', label: 'Large Team', icon: '👫' }
                  ].map((option) => (
                    <button
                      key={option.value}
                      type="button"
                      onClick={() => setContextData(prev => ({
                        ...prev,
                        projectContext: { ...prev.projectContext, teamSize: option.value as any }
                      }))}
                      className={`p-3 rounded-lg border transition-all text-center ${
                        contextData.projectContext.teamSize === option.value
                          ? 'border-blue-500 bg-blue-500/10'
                          : 'border-zinc-700 hover:border-zinc-500'
                      }`}
                    >
                      <div className="text-lg mb-1">{option.icon}</div>
                      <div className="text-xs text-white">{option.label}</div>
                    </button>
                  ))}
                </div>
              </div>

              <div>
                <label className="block text-lg font-medium text-white mb-3">
                  Budget Level
                </label>
                <div className="grid grid-cols-2 gap-2">
                  {[
                    { value: 'bootstrap', label: 'Bootstrap', icon: '💪' },
                    { value: 'small-budget', label: 'Small Budget', icon: '💰' },
                    { value: 'funded', label: 'Funded', icon: '💸' },
                    { value: 'well-funded', label: 'Well Funded', icon: '🏦' }
                  ].map((option) => (
                    <button
                      key={option.value}
                      type="button"
                      onClick={() => setContextData(prev => ({
                        ...prev,
                        projectContext: { ...prev.projectContext, budget: option.value as any }
                      }))}
                      className={`p-3 rounded-lg border transition-all text-center ${
                        contextData.projectContext.budget === option.value
                          ? 'border-blue-500 bg-blue-500/10'
                          : 'border-zinc-700 hover:border-zinc-500'
                      }`}
                    >
                      <div className="text-lg mb-1">{option.icon}</div>
                      <div className="text-xs text-white">{option.label}</div>
                    </button>
                  ))}
                </div>
              </div>
            </div>

            <div className="text-sm text-[#737373]">
              ⏱️ This helps us create realistic MVP timelines and resource recommendations
            </div>
          </div>
        );

      case 'goals':
        return (
          <div className="space-y-6">
            <div>
              <label className="block text-lg font-medium text-white mb-3">
                What are you trying to achieve with this project?
              </label>
              <textarea
                value={contextData.projectGoals}
                onChange={(e) => setContextData(prev => ({ ...prev, projectGoals: e.target.value }))}
                className="w-full px-4 py-3 bg-[#111111] border border-[#262626] text-white rounded-lg focus:border-[#0070f3] focus:outline-none transition-colors resize-none"
                rows={4}
                placeholder="e.g., Build a SaaS platform to help small businesses manage inventory, validate a new fitness app concept, create a sustainable fashion brand..."
              />
            </div>
            <div className="text-sm text-[#737373]">
              💡 Be specific about the problem you&apos;re solving and the impact you want to make
            </div>
          </div>
        );

      case 'customer':
        return (
          <div className="space-y-6">
            <div>
              <label className="block text-lg font-medium text-white mb-3">
                Who is your ideal customer or user?
              </label>
              <textarea
                value={contextData.targetCustomer}
                onChange={(e) => setContextData(prev => ({ ...prev, targetCustomer: e.target.value }))}
                className="w-full px-4 py-3 bg-[#111111] border border-[#262626] text-white rounded-lg focus:border-[#0070f3] focus:outline-none transition-colors resize-none"
                rows={3}
                placeholder="e.g., Small business owners with 5-50 employees who struggle with inventory tracking, busy professionals aged 25-40 who want to work out at home..."
              />
            </div>
            <div className="text-sm text-[#737373]">
              👥 Think about demographics, behaviors, pain points, and current solutions they use
            </div>
          </div>
        );

      case 'assumptions':
        return (
          <div className="space-y-6">
            <div>
              <label className="block text-lg font-medium text-white mb-3">
                What key assumptions are you making?
              </label>
              <div className="flex space-x-2 mb-4">
                <input
                  type="text"
                  value={newAssumption}
                  onChange={(e) => setNewAssumption(e.target.value)}
                  onKeyPress={(e) => e.key === 'Enter' && addAssumption()}
                  className="flex-1 px-3 py-2 bg-[#111111] border border-[#262626] text-white rounded-lg focus:border-[#0070f3] focus:outline-none transition-colors"
                  placeholder="e.g., Customers will pay $50/month for this solution"
                />
                <Button onClick={addAssumption} variant="primary">Add</Button>
              </div>
              
              <div className="space-y-2">
                {contextData.keyAssumptions.map((assumption, index) => (
                  <div key={index} className="flex items-center justify-between bg-[#262626] rounded-lg p-3">
                    <span className="text-white">{assumption}</span>
                    <button
                      onClick={() => removeAssumption(index)}
                      className="text-[#737373] hover:text-[#ee0a24] transition-colors"
                    >
                      <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                        <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M6 18L18 6M6 6l12 12" />
                      </svg>
                    </button>
                  </div>
                ))}
              </div>
            </div>
            <div className="text-sm text-[#737373]">
              💭 These help AI understand your starting hypotheses (you'll validate these later!)
            </div>
          </div>
        );

      case 'documents':
        return (
          <div className="space-y-6">
            <div>
              <input
                ref={fileInputRef}
                type="file"
                accept=".pdf,.txt,.md,.markdown"
                onChange={handleFileUpload}
                className="hidden"
                disabled={uploading}
              />
              
              <motion.button
                onClick={() => fileInputRef.current?.click()}
                disabled={uploading}
                className="w-full p-6 border-2 border-dashed border-[#404040] rounded-lg text-center transition-colors hover:border-[#0070f3] hover:bg-[#0070f3]/5 disabled:opacity-50"
                whileHover={{ scale: uploading ? 1 : 1.02 }}
              >
                {uploading ? (
                  <div className="flex items-center justify-center space-x-2">
                    <div className="w-4 h-4 border-2 border-[#0070f3] border-t-transparent rounded-full animate-spin"></div>
                    <span className="text-[#0070f3]">Uploading...</span>
                  </div>
                ) : (
                  <div>
                    <div className="text-3xl mb-2">📄</div>
                    <div className="text-white font-medium mb-1">Drop files here or click to upload</div>
                    <div className="text-sm text-[#737373]">Business plans, research papers, competitor analysis, etc.</div>
                  </div>
                )}
              </motion.button>

              {contextData.documents.length > 0 && (
                <div className="mt-4 space-y-2">
                  {contextData.documents.map((doc) => (
                    <div key={doc.id} className="flex items-center space-x-3 bg-[#262626] rounded-lg p-3">
                      <span className="text-lg">{DocumentService.getDocumentIcon(doc.type)}</span>
                      <span className="text-white flex-1">{doc.name}</span>
                      <span className="text-xs text-[#737373]">{DocumentService.formatFileSize(doc.size)}</span>
                    </div>
                  ))}
                </div>
              )}
            </div>
            <div className="text-sm text-[#737373]">
              📄 Optional: Upload any existing research or business documents to enhance AI context
            </div>
          </div>
        );

      case 'insights':
        return (
          <div className="space-y-6">
            <div className="space-y-4">
              <div>
                <input
                  type="text"
                  value={newNote.title}
                  onChange={(e) => setNewNote(prev => ({ ...prev, title: e.target.value }))}
                  className="w-full px-3 py-2 bg-[#111111] border border-[#262626] text-white rounded-lg focus:border-[#0070f3] focus:outline-none transition-colors"
                  placeholder="Quick insight title..."
                />
              </div>
              <div>
                <textarea
                  value={newNote.content}
                  onChange={(e) => setNewNote(prev => ({ ...prev, content: e.target.value }))}
                  className="w-full px-3 py-2 bg-[#111111] border border-[#262626] text-white rounded-lg focus:border-[#0070f3] focus:outline-none transition-colors resize-none"
                  rows={3}
                  placeholder="Any key insights, market research, or important notes..."
                />
              </div>
              <Button
                onClick={addContextNote}
                disabled={!newNote.title.trim() || !newNote.content.trim()}
                variant="primary"
                className="w-full"
              >
                Add Insight
              </Button>

              {contextData.contextNotes.length > 0 && (
                <div className="mt-4 space-y-2">
                  {contextData.contextNotes.map((note) => (
                    <div key={note.id} className="bg-[#262626] rounded-lg p-3">
                      <div className="font-medium text-white">{note.title}</div>
                      <div className="text-sm text-[#a3a3a3] mt-1">{note.content.slice(0, 100)}...</div>
                    </div>
                  ))}
                </div>
              )}
            </div>
            <div className="text-sm text-[#737373]">
              💡 Optional: Add any insights, competitive research, or important notes you already have
            </div>
          </div>
        );

      default:
        return null;
    }
  };

  return (
    <div className="min-h-screen bg-[#000000] flex items-center justify-center p-4">
      <Card variant="default" className="max-w-2xl w-full">
        <CardHeader>
          <div className="flex items-center justify-between mb-4">
            <div className="flex items-center space-x-3">
              <div className="text-2xl">{currentStepData.icon}</div>
              <div>
                <CardTitle>{currentStepData.title}</CardTitle>
                <CardDescription>{currentStepData.description}</CardDescription>
              </div>
            </div>
            {currentStepData.optional && (
              <span className="text-xs text-[#737373] bg-[#262626] px-2 py-1 rounded">Optional</span>
            )}
          </div>
          
          {/* Progress Bar */}
          <div className="w-full bg-[#262626] rounded-full h-2">
            <div 
              className="bg-[#0070f3] h-2 rounded-full transition-all duration-300"
              style={{ width: `${((currentStep + 1) / ONBOARDING_STEPS.length) * 100}%` }}
            />
          </div>
          <div className="text-xs text-[#737373] mt-2">
            Step {currentStep + 1} of {ONBOARDING_STEPS.length}
          </div>
        </CardHeader>

        <CardContent>
          <AnimatePresence mode="wait">
            <motion.div
              key={currentStep}
              initial={{ opacity: 0, x: 20 }}
              animate={{ opacity: 1, x: 0 }}
              exit={{ opacity: 0, x: -20 }}
              transition={{ duration: 0.3 }}
            >
              {renderStepContent()}
            </motion.div>
          </AnimatePresence>

          <div className="flex justify-between mt-8">
            <div className="flex space-x-3">
              {currentStep > 0 && (
                <Button variant="outline" onClick={handleBack}>
                  Back
                </Button>
              )}
              <Button variant="ghost" onClick={onSkip} className="text-[#737373]">
                Skip Setup
              </Button>
            </div>
            
            <Button
              variant="primary"
              onClick={handleNext}
              disabled={!canProceed()}
            >
              {isLastStep ? 'Complete Setup' : 'Next'}
            </Button>
          </div>
        </CardContent>
      </Card>
    </div>
  );
};

export default ContextOnboarding;