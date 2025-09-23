import { useState } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import { useNavigate } from 'react-router-dom';
import EnhancedImportService, { ImportSource, RichContext } from '../../services/enhancedImportService';
import { Button } from '../ui/Button';
import { logger } from '../../utils/logger';

type ImportStep = 'source' | 'context' | 'preview';

const QuickPublishFlow = () => {
  const navigate = useNavigate();
  const [step, setStep] = useState<ImportStep>('source');
  const [selectedSource, setSelectedSource] = useState<ImportSource['type'] | null>(null);
  const [importUrl, setImportUrl] = useState('');
  const [richContext, setRichContext] = useState<RichContext>({
    name: '',
    description: '',
  });
  const [loading, setLoading] = useState(false);

  const importSources = [
    { id: 'github', name: 'GitHub', icon: '📦', description: 'Import repository' },
    { id: 'website', name: 'Website', icon: '🌐', description: 'Live project URL' },
    { id: 'video', name: 'Video Demo', icon: '🎥', description: 'YouTube, Loom, etc.' },
    { id: 'figma', name: 'Figma', icon: '🎨', description: 'Design files' },
    { id: 'notion', name: 'Notion', icon: '📝', description: 'Documentation' },
    { id: 'devpost', name: 'Devpost', icon: '🏆', description: 'Hackathon project' },
    { id: 'pitch', name: 'Pitch Deck', icon: '📊', description: 'PDF or slides' },
    { id: 'linkedin', name: 'LinkedIn', icon: '💼', description: 'Professional profile' },
  ];

  const handleImport = async () => {
    if (!selectedSource || !importUrl) {return;}
    
    setLoading(true);
    try {
      const source: ImportSource = {
        type: selectedSource as ImportSource['type'],
        url: importUrl
      };
      
      const context = await EnhancedImportService.importFromSource(source);
      if (context) {
        setRichContext({ ...richContext, ...context });
        setStep('context');
      }
    } catch (error) {
      logger.error('Import failed:', error);
    } finally {
      setLoading(false);
    }
  };

  const handleQuickPublish = async () => {
    const workspace = await EnhancedImportService.quickPublish({
      name: richContext.name,
      description: richContext.description,
      url: richContext.website || importUrl,
      screenshots: richContext.screenshots,
      tags: richContext.techStack
    });

    // Check if this is an established project that should use showcase view
    const hasGithubStats = workspace.githubStats &&
      (workspace.githubStats.stars > 10 ||
       workspace.githubStats.forks > 5 ||
       workspace.githubStats.contributors > 3);

    // Look for classification in context notes
    const classificationNote = workspace.contextNotes?.find(note =>
      note.tags?.includes('classification')
    );

    let shouldUseShowcase = hasGithubStats;

    if (classificationNote) {
      try {
        const classification = JSON.parse(classificationNote.content);
        shouldUseShowcase = classification.recommendedView === 'showcase';
      } catch {
        // If parsing fails, fall back to GitHub stats check
      }
    }

    // Route to appropriate view based on project maturity
    if (shouldUseShowcase) {
      navigate(`/showcase/${workspace.code}`);
    } else {
      navigate(`/workspace/${workspace.code}`);
    }
  };

  return (
    <div className="min-h-screen bg-black text-white p-6">
      <div className="max-w-4xl mx-auto">
        {/* Progress indicator */}
        <div className="flex items-center justify-center mb-12">
          <div className="flex items-center gap-8">
            {['source', 'context', 'preview'].map((s, i) => (
              <div key={s} className="flex items-center">
                <div className={`w-10 h-10 rounded-full flex items-center justify-center border-2 transition-colors ${
                  step === s ? 'bg-white text-black border-white' : 
                  i < ['source', 'context', 'preview'].indexOf(step) ? 'bg-zinc-800 border-zinc-600 text-white' : 
                  'border-zinc-700 text-zinc-500'
                }`}>
                  {i + 1}
                </div>
                {i < 2 && (
                  <div className={`w-16 h-0.5 ml-2 transition-colors ${
                    i < ['source', 'context', 'preview'].indexOf(step) ? 'bg-zinc-600' : 'bg-zinc-800'
                  }`} />
                )}
              </div>
            ))}
          </div>
        </div>

        <AnimatePresence mode="wait">
          {/* Step 1: Choose Source */}
          {step === 'source' && (
            <motion.div
              key="source"
              initial={{ opacity: 0, x: 20 }}
              animate={{ opacity: 1, x: 0 }}
              exit={{ opacity: 0, x: -20 }}
            >
              <h2 className="text-2xl font-semibold mb-2">Import Your Project</h2>
              <p className="text-zinc-400 mb-8">Choose where to import from</p>

              <div className="grid md:grid-cols-2 gap-4 mb-8">
                {importSources.map((source) => (
                  <button
                    key={source.id}
                    onClick={() => setSelectedSource(source.id as ImportSource['type'])}
                    className={`p-6 rounded-lg border transition-all text-left ${
                      selectedSource === source.id 
                        ? 'border-white bg-zinc-900' 
                        : 'border-zinc-800 hover:border-zinc-600'
                    }`}
                  >
                    <div className="text-2xl mb-2">{source.icon}</div>
                    <div className="font-medium">{source.name}</div>
                    <div className="text-sm text-zinc-400">{source.description}</div>
                  </button>
                ))}
              </div>

              {selectedSource && (
                <motion.div
                  initial={{ opacity: 0, y: 10 }}
                  animate={{ opacity: 1, y: 0 }}
                  className="space-y-4"
                >
                  <input
                    type="url"
                    value={importUrl}
                    onChange={(e) => setImportUrl(e.target.value)}
                    placeholder={`Enter ${selectedSource} URL...`}
                    className="w-full px-4 py-3 bg-zinc-900 border border-zinc-800 rounded-lg focus:border-zinc-600 focus:outline-none transition-colors"
                  />
                  
                  <div className="flex gap-3">
                    <Button
                      variant="primary"
                      onClick={handleImport}
                      disabled={!importUrl || loading}
                      className="flex-1"
                    >
                      {loading ? 'Importing...' : 'Import & Continue'}
                    </Button>
                    <Button
                      variant="outline"
                      onClick={() => setStep('context')}
                      className="flex-1"
                    >
                      Skip Import
                    </Button>
                  </div>
                </motion.div>
              )}
            </motion.div>
          )}

          {/* Step 2: Add Context */}
          {step === 'context' && (
            <motion.div
              key="context"
              initial={{ opacity: 0, x: 20 }}
              animate={{ opacity: 1, x: 0 }}
              exit={{ opacity: 0, x: -20 }}
            >
              <h2 className="text-2xl font-semibold mb-2">Add Context</h2>
              <p className="text-zinc-400 mb-8">Tell us more about your project</p>

              <div className="space-y-6">
                <div>
                  <label className="block text-sm font-medium mb-2">Project Name</label>
                  <input
                    type="text"
                    value={richContext.name}
                    onChange={(e) => setRichContext({ ...richContext, name: e.target.value })}
                    className="w-full px-4 py-2 bg-zinc-900 border border-zinc-800 rounded-lg focus:border-zinc-600 focus:outline-none transition-colors"
                    placeholder="My Awesome Project"
                  />
                </div>

                <div>
                  <label className="block text-sm font-medium mb-2">Tagline</label>
                  <input
                    type="text"
                    value={richContext.tagline || ''}
                    onChange={(e) => setRichContext({ ...richContext, tagline: e.target.value })}
                    className="w-full px-4 py-2 bg-zinc-900 border border-zinc-800 rounded-lg focus:border-zinc-600 focus:outline-none transition-colors"
                    placeholder="One-liner that explains your project"
                  />
                </div>

                <div>
                  <label className="block text-sm font-medium mb-2">Description</label>
                  <textarea
                    value={richContext.description}
                    onChange={(e) => setRichContext({ ...richContext, description: e.target.value })}
                    className="w-full px-4 py-2 bg-zinc-900 border border-zinc-800 rounded-lg focus:border-zinc-600 focus:outline-none transition-colors resize-none"
                    rows={4}
                    placeholder="What does your project do? What problem does it solve?"
                  />
                </div>

                <div className="grid md:grid-cols-2 gap-6">
                  <div>
                    <label className="block text-sm font-medium mb-2">Problem Statement</label>
                    <textarea
                      value={richContext.problemStatement || ''}
                      onChange={(e) => setRichContext({ ...richContext, problemStatement: e.target.value })}
                      className="w-full px-4 py-2 bg-zinc-900 border border-zinc-800 rounded-lg focus:border-zinc-600 focus:outline-none transition-colors resize-none"
                      rows={3}
                      placeholder="What problem are you solving?"
                    />
                  </div>

                  <div>
                    <label className="block text-sm font-medium mb-2">Target Market</label>
                    <textarea
                      value={richContext.targetMarket || ''}
                      onChange={(e) => setRichContext({ ...richContext, targetMarket: e.target.value })}
                      className="w-full px-4 py-2 bg-zinc-900 border border-zinc-800 rounded-lg focus:border-zinc-600 focus:outline-none transition-colors resize-none"
                      rows={3}
                      placeholder="Who is your target customer?"
                    />
                  </div>
                </div>

                <div>
                  <label className="block text-sm font-medium mb-2">Tech Stack (comma-separated)</label>
                  <input
                    type="text"
                    value={richContext.techStack?.join(', ') || ''}
                    onChange={(e) => setRichContext({ 
                      ...richContext, 
                      techStack: e.target.value.split(',').map(s => s.trim()).filter(s => s)
                    })}
                    className="w-full px-4 py-2 bg-zinc-900 border border-zinc-800 rounded-lg focus:border-zinc-600 focus:outline-none transition-colors"
                    placeholder="React, Node.js, PostgreSQL..."
                  />
                </div>

                <div>
                  <label className="block text-sm font-medium mb-2">Demo URL (optional)</label>
                  <input
                    type="url"
                    value={richContext.website || ''}
                    onChange={(e) => setRichContext({ ...richContext, website: e.target.value })}
                    className="w-full px-4 py-2 bg-zinc-900 border border-zinc-800 rounded-lg focus:border-zinc-600 focus:outline-none transition-colors"
                    placeholder="https://myproject.com"
                  />
                </div>

                <div className="flex gap-3">
                  <Button
                    variant="outline"
                    onClick={() => setStep('source')}
                  >
                    Back
                  </Button>
                  <Button
                    variant="primary"
                    onClick={() => setStep('preview')}
                    disabled={!richContext.name || !richContext.description}
                    className="flex-1"
                  >
                    Preview Project
                  </Button>
                </div>
              </div>
            </motion.div>
          )}

          {/* Step 3: Preview & Publish */}
          {step === 'preview' && (
            <motion.div
              key="preview"
              initial={{ opacity: 0, x: 20 }}
              animate={{ opacity: 1, x: 0 }}
              exit={{ opacity: 0, x: -20 }}
            >
              <h2 className="text-2xl font-semibold mb-2">Preview & Publish</h2>
              <p className="text-zinc-400 mb-8">Review your project before publishing</p>

              <div className="bg-zinc-900 border border-zinc-800 rounded-lg p-8 mb-8">
                <h3 className="text-xl font-semibold mb-2">{richContext.name}</h3>
                {richContext.tagline && (
                  <p className="text-zinc-400 mb-4">{richContext.tagline}</p>
                )}
                <p className="mb-6">{richContext.description}</p>

                {richContext.problemStatement && (
                  <div className="mb-4">
                    <h4 className="text-sm font-medium text-zinc-400 mb-1">Problem</h4>
                    <p className="text-sm">{richContext.problemStatement}</p>
                  </div>
                )}

                {richContext.targetMarket && (
                  <div className="mb-4">
                    <h4 className="text-sm font-medium text-zinc-400 mb-1">Target Market</h4>
                    <p className="text-sm">{richContext.targetMarket}</p>
                  </div>
                )}

                {richContext.techStack && richContext.techStack.length > 0 && (
                  <div className="mb-4">
                    <h4 className="text-sm font-medium text-zinc-400 mb-2">Tech Stack</h4>
                    <div className="flex flex-wrap gap-2">
                      {richContext.techStack.map(tech => (
                        <span key={tech} className="px-2 py-1 bg-zinc-800 rounded text-xs">
                          {tech}
                        </span>
                      ))}
                    </div>
                  </div>
                )}

                {richContext.website && (
                  <a 
                    href={richContext.website}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="inline-flex items-center gap-2 text-blue-400 hover:text-blue-300 text-sm"
                  >
                    View Live Project →
                  </a>
                )}
              </div>

              <div className="bg-zinc-900/50 border border-zinc-800 rounded-lg p-6 mb-8">
                <h4 className="font-medium mb-3">What happens next?</h4>
                <ul className="space-y-2 text-sm text-zinc-400">
                  <li>✓ Your project will be published publicly</li>
                  <li>✓ You&apos;ll get a unique project code (BUF-XXXX)</li>
                  <li>✓ Access to all business development tools</li>
                  <li>✓ AI-powered suggestions based on your context</li>
                  <li>✓ Ability to apply business frameworks retroactively</li>
                </ul>
              </div>

              <div className="flex gap-3">
                <Button
                  variant="outline"
                  onClick={() => setStep('context')}
                >
                  Back
                </Button>
                <Button
                  variant="primary"
                  onClick={handleQuickPublish}
                  className="flex-1"
                >
                  Publish Project
                </Button>
              </div>
            </motion.div>
          )}
        </AnimatePresence>
      </div>
    </div>
  );
};

export default QuickPublishFlow;