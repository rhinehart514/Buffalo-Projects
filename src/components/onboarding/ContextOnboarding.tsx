import React, { useState, useRef } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import { Workspace, ContextNote, ProjectDocument } from '../../types';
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
    title: 'Welcome to Your Workspace',
    description: 'Let\'s set up your project context for better AI assistance',
    icon: '🚀'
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
    contextNotes: [] as ContextNote[]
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
            <div className="text-6xl mb-6">🚀</div>
            <h2 className="text-2xl font-bold text-white mb-4">Welcome to Your Project Workspace</h2>
            <p className="text-[#a3a3a3] text-lg mb-6 max-w-2xl mx-auto">
              We'll help you set up your project context so our AI can provide more relevant 
              suggestions and guidance throughout your entrepreneurial journey.
            </p>
            <div className="bg-[#0070f3]/5 border border-[#0070f3]/20 rounded-lg p-4 max-w-md mx-auto">
              <div className="flex items-center space-x-2 text-[#0070f3] text-sm">
                <span>⚡</span>
                <span>This takes about 3-5 minutes and makes a huge difference</span>
              </div>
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
              💡 Be specific about the problem you're solving and the impact you want to make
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