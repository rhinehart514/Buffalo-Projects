import { useState, useCallback } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import { useNavigate } from 'react-router-dom';
import EnhancedFileUpload from './EnhancedFileUpload';
import AdvancedImportService, {
  AdvancedImportSource,
  ImportProgress,
  EnhancedImportResult
} from '../../services/advancedImportService';
import { logger } from '../../utils/logger';

type ImportStep = 'source' | 'processing' | 'analysis' | 'preview' | 'complete';

interface ProcessingStage {
  name: string;
  description: string;
  icon: string;
  completed: boolean;
  current: boolean;
  details?: string;
  warnings?: string[];
  insights?: string[];
}

export default function AdvancedImportFlow() {
  const navigate = useNavigate();
  const [step, setStep] = useState<ImportStep>('source');
  const [selectedSource, setSelectedSource] = useState<AdvancedImportSource | null>(null);
  const [progress, setProgress] = useState<ImportProgress | null>(null);
  const [result, setResult] = useState<EnhancedImportResult | null>(null);
  const [error, setError] = useState<string | null>(null);

  const [processingStages, setProcessingStages] = useState<ProcessingStage[]>([
    {
      name: 'Validation',
      description: 'Verifying source and checking accessibility',
      icon: '🔍',
      completed: false,
      current: false
    },
    {
      name: 'Data Extraction',
      description: 'Fetching and parsing project information',
      icon: '📦',
      completed: false,
      current: false
    },
    {
      name: 'AI Analysis',
      description: 'Deep learning analysis with Gemini AI',
      icon: '🧠',
      completed: false,
      current: false
    },
    {
      name: 'Intelligence Synthesis',
      description: 'Generating insights and recommendations',
      icon: '⚡',
      completed: false,
      current: false
    },
    {
      name: 'Workspace Creation',
      description: 'Setting up your intelligent workspace',
      icon: '🏗️',
      completed: false,
      current: false
    }
  ]);

  const updateProcessingStages = useCallback((progress: ImportProgress) => {
    setProcessingStages(stages => stages.map((stage, _index) => {
      const stageMap: Record<ImportProgress['stage'], number> = {
        'validation': 0,
        'fetching': 1,
        'analyzing': 2,
        'transforming': 3,
        'creating': 4,
        'complete': 5
      };

      const currentStageIndex = stageMap[progress.stage];

      return {
        ...stage,
        completed: _index < currentStageIndex,
        current: _index === currentStageIndex,
        details: _index === currentStageIndex ? progress.details : stage.details,
        warnings: _index === currentStageIndex ? progress.warnings : stage.warnings
      };
    }));
  }, []);

  const handleFileSelect = useCallback((file: File) => {
    setSelectedSource({
      type: 'file',
      file
    });
  }, []);

  const handleUrlSubmit = useCallback((url: string) => {
    // Determine source type from URL
    let sourceType: AdvancedImportSource['type'] = 'website';

    if (url.includes('github.com')) { sourceType = 'github'; }
    else if (url.includes('gitlab.com')) { sourceType = 'gitlab'; }
    else if (url.includes('bitbucket.org')) { sourceType = 'bitbucket'; }
    else if (url.includes('youtube.com') || url.includes('youtu.be')) { sourceType = 'video'; }
    else if (url.includes('figma.com')) { sourceType = 'figma'; }
    else if (url.includes('notion.so')) { sourceType = 'notion'; }
    else if (url.includes('devpost.com')) { sourceType = 'devpost'; }
    else if (url.includes('linkedin.com')) { sourceType = 'linkedin'; }

    setSelectedSource({
      type: sourceType,
      url
    });
  }, []);

  const handleStartImport = useCallback(async () => {
    if (!selectedSource) { return; }

    setStep('processing');
    setError(null);

    try {
      const onProgress = (progress: ImportProgress) => {
        setProgress(progress);
        updateProcessingStages(progress);

        // Move to analysis step when we start analyzing
        if (progress.stage === 'analyzing' && step === 'processing') {
          setStep('analysis');
        }
      };

      const importResult = await AdvancedImportService.importWithProgress(
        selectedSource,
        onProgress
      );

      if (importResult) {
        setResult(importResult);
        setStep('preview');
      } else {
        setError('Import failed. Please check your source and try again.');
      }
    } catch (err) {
      logger.error('Import process failed:', err);
      setError(err instanceof Error ? err.message : 'Import process failed');
    }
  }, [selectedSource, step, updateProcessingStages]);

  const handleCreateWorkspace = useCallback(() => {
    if (!result) { return; }

    // Navigate to the appropriate workspace view based on project classification
    const workspace = result.workspace;
    const hasGithubStats = workspace.githubStats &&
      (workspace.githubStats.stars > 10 ||
       workspace.githubStats.forks > 5 ||
       workspace.githubStats.contributors > 3);

    if (hasGithubStats || result.confidence > 80) {
      navigate(`/showcase/${workspace.code}`);
    } else {
      navigate(`/workspace/${workspace.code}`);
    }
  }, [result, navigate]);

  return (
    <div className="min-h-screen bg-black text-white">
      <div className="max-w-6xl mx-auto px-6 py-8">
        {/* Header */}
        <div className="text-center mb-12">
          <h1 className="text-4xl font-bold mb-4">
            Advanced Project Import
          </h1>
          <p className="text-xl text-zinc-400">
            AI-powered analysis and intelligent workspace creation
          </p>
        </div>

        {/* Step Indicator */}
        <div className="flex items-center justify-center mb-12">
          <div className="flex items-center gap-4">
            {[
              { key: 'source', label: 'Source', icon: '📁' },
              { key: 'processing', label: 'Process', icon: '⚙️' },
              { key: 'analysis', label: 'Analyze', icon: '🧠' },
              { key: 'preview', label: 'Preview', icon: '👁️' }
            ].map((stepInfo, _index) => (
              <div key={stepInfo.key} className="flex items-center">
                <div className={`flex items-center gap-2 px-4 py-2 rounded-lg transition-all ${
                  step === stepInfo.key
                    ? 'bg-white text-black'
                    : ['processing', 'analysis', 'preview'].includes(step) && _index < ['source', 'processing', 'analysis', 'preview'].indexOf(step)
                    ? 'bg-zinc-800 text-zinc-300'
                    : 'bg-zinc-900 text-zinc-500'
                }`}>
                  <span className="text-lg">{stepInfo.icon}</span>
                  <span className="font-medium">{stepInfo.label}</span>
                </div>
                {_index < 3 && (
                  <div className={`w-8 h-0.5 mx-2 transition-colors ${
                    ['processing', 'analysis', 'preview'].includes(step) && _index < ['source', 'processing', 'analysis', 'preview'].indexOf(step)
                      ? 'bg-zinc-600'
                      : 'bg-zinc-800'
                  }`} />
                )}
              </div>
            ))}
          </div>
        </div>

        <AnimatePresence mode="wait">
          {/* Step 1: Source Selection */}
          {step === 'source' && (
            <motion.div
              key="source"
              initial={{ opacity: 0, y: 20 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: -20 }}
              className="max-w-4xl mx-auto"
            >
              <div className="bg-zinc-900 rounded-xl p-8 mb-8">
                <h2 className="text-2xl font-semibold mb-6">Import Your Project</h2>

                <EnhancedFileUpload
                  onFileSelect={handleFileSelect}
                  onUrlSubmit={handleUrlSubmit}
                  acceptedTypes={['.pdf', '.zip', '.json', '.md', '.txt', '.csv']}
                  maxSize={50}
                  loading={false}
                />

                {selectedSource && (
                  <motion.div
                    initial={{ opacity: 0, y: 10 }}
                    animate={{ opacity: 1, y: 0 }}
                    className="mt-8 p-6 bg-zinc-800 rounded-lg"
                  >
                    <h3 className="text-lg font-medium mb-4">Ready to Import</h3>
                    <div className="flex items-center gap-4 mb-6">
                      <div className="text-2xl">
                        {selectedSource.type === 'github' && '📦'}
                        {selectedSource.type === 'website' && '🌐'}
                        {selectedSource.type === 'file' && '📄'}
                        {selectedSource.type === 'video' && '🎥'}
                        {selectedSource.type === 'figma' && '🎨'}
                        {selectedSource.type === 'notion' && '📝'}
                      </div>
                      <div>
                        <div className="font-medium capitalize">{selectedSource.type} Import</div>
                        <div className="text-sm text-zinc-400">
                          {selectedSource.url || selectedSource.file?.name}
                        </div>
                      </div>
                    </div>

                    <div className="bg-zinc-900 rounded-lg p-4 mb-6">
                      <h4 className="font-medium mb-3">What happens next?</h4>
                      <div className="grid grid-cols-1 md:grid-cols-2 gap-4 text-sm">
                        <div className="flex items-start gap-3">
                          <div className="text-green-400">✓</div>
                          <div>
                            <div className="font-medium">AI-Powered Analysis</div>
                            <div className="text-zinc-400">Deep learning analysis using Gemini AI</div>
                          </div>
                        </div>
                        <div className="flex items-start gap-3">
                          <div className="text-green-400">✓</div>
                          <div>
                            <div className="font-medium">Intelligent Insights</div>
                            <div className="text-zinc-400">Market research and competitive analysis</div>
                          </div>
                        </div>
                        <div className="flex items-start gap-3">
                          <div className="text-green-400">✓</div>
                          <div>
                            <div className="font-medium">Strategic Recommendations</div>
                            <div className="text-zinc-400">Actionable next steps and frameworks</div>
                          </div>
                        </div>
                        <div className="flex items-start gap-3">
                          <div className="text-green-400">✓</div>
                          <div>
                            <div className="font-medium">Smart Workspace</div>
                            <div className="text-zinc-400">Pre-populated with your project context</div>
                          </div>
                        </div>
                      </div>
                    </div>

                    <button
                      onClick={handleStartImport}
                      className="w-full py-3 bg-white text-black rounded-lg font-medium hover:bg-zinc-200 transition-colors"
                    >
                      Start Advanced Import
                    </button>
                  </motion.div>
                )}
              </div>
            </motion.div>
          )}

          {/* Step 2: Processing */}
          {step === 'processing' && (
            <motion.div
              key="processing"
              initial={{ opacity: 0, y: 20 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: -20 }}
              className="max-w-4xl mx-auto"
            >
              <div className="bg-zinc-900 rounded-xl p-8">
                <h2 className="text-2xl font-semibold mb-8">Processing Your Project</h2>

                <div className="space-y-6">
                  {processingStages.map((stage, _index) => (
                    <div
                      key={stage.name}
                      className={`flex items-start gap-4 p-4 rounded-lg transition-all ${
                        stage.current
                          ? 'bg-zinc-800 border border-zinc-600'
                          : stage.completed
                          ? 'bg-zinc-800/50'
                          : 'bg-zinc-900/50'
                      }`}
                    >
                      <div className={`text-2xl transition-all ${
                        stage.completed
                          ? 'grayscale-0'
                          : stage.current
                          ? 'animate-pulse'
                          : 'grayscale opacity-50'
                      }`}>
                        {stage.completed ? '✅' : stage.icon}
                      </div>

                      <div className="flex-1">
                        <div className="flex items-center gap-3 mb-2">
                          <h3 className={`font-medium ${
                            stage.current ? 'text-white' : stage.completed ? 'text-zinc-300' : 'text-zinc-500'
                          }`}>
                            {stage.name}
                          </h3>
                          {stage.current && (
                            <div className="flex items-center gap-2">
                              <div className="w-2 h-2 bg-white rounded-full animate-pulse"></div>
                              <span className="text-xs text-zinc-400">Processing...</span>
                            </div>
                          )}
                        </div>

                        <p className={`text-sm ${
                          stage.current ? 'text-zinc-300' : 'text-zinc-500'
                        }`}>
                          {stage.details || stage.description}
                        </p>

                        {stage.warnings && stage.warnings.length > 0 && (
                          <div className="mt-2 space-y-1">
                            {stage.warnings.map((warning, idx) => (
                              <div key={idx} className="flex items-center gap-2 text-yellow-400 text-xs">
                                <span>⚠️</span>
                                <span>{warning}</span>
                              </div>
                            ))}
                          </div>
                        )}
                      </div>
                    </div>
                  ))}
                </div>

                {progress && (
                  <div className="mt-8">
                    <div className="flex items-center justify-between mb-2">
                      <span className="text-sm text-zinc-400">Overall Progress</span>
                      <span className="text-sm font-medium">{progress.progress}%</span>
                    </div>
                    <div className="w-full bg-zinc-800 rounded-full h-2">
                      <motion.div
                        className="bg-white h-2 rounded-full"
                        initial={{ width: 0 }}
                        animate={{ width: `${progress.progress}%` }}
                        transition={{ duration: 0.5 }}
                      />
                    </div>
                  </div>
                )}
              </div>
            </motion.div>
          )}

          {/* Step 3: AI Analysis Visualization */}
          {step === 'analysis' && (
            <motion.div
              key="analysis"
              initial={{ opacity: 0, y: 20 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: -20 }}
              className="max-w-4xl mx-auto"
            >
              <div className="bg-zinc-900 rounded-xl p-8">
                <h2 className="text-2xl font-semibold mb-8">AI Analysis in Progress</h2>

                <div className="grid grid-cols-1 md:grid-cols-2 gap-6 mb-8">
                  <div className="bg-zinc-800 rounded-lg p-6">
                    <div className="flex items-center gap-3 mb-4">
                      <div className="text-2xl">🧠</div>
                      <h3 className="font-medium">Gemini AI Analysis</h3>
                    </div>
                    <div className="space-y-3 text-sm text-zinc-300">
                      <div className="flex items-center gap-2">
                        <div className="w-2 h-2 bg-green-400 rounded-full animate-pulse"></div>
                        <span>Technical architecture assessment</span>
                      </div>
                      <div className="flex items-center gap-2">
                        <div className="w-2 h-2 bg-blue-400 rounded-full animate-pulse"></div>
                        <span>Business model evaluation</span>
                      </div>
                      <div className="flex items-center gap-2">
                        <div className="w-2 h-2 bg-purple-400 rounded-full animate-pulse"></div>
                        <span>Market opportunity analysis</span>
                      </div>
                    </div>
                  </div>

                  <div className="bg-zinc-800 rounded-lg p-6">
                    <div className="flex items-center gap-3 mb-4">
                      <div className="text-2xl">🔍</div>
                      <h3 className="font-medium">Competitive Intelligence</h3>
                    </div>
                    <div className="space-y-3 text-sm text-zinc-300">
                      <div className="flex items-center gap-2">
                        <div className="w-2 h-2 bg-yellow-400 rounded-full animate-pulse"></div>
                        <span>Competitor landscape mapping</span>
                      </div>
                      <div className="flex items-center gap-2">
                        <div className="w-2 h-2 bg-red-400 rounded-full animate-pulse"></div>
                        <span>Market positioning analysis</span>
                      </div>
                      <div className="flex items-center gap-2">
                        <div className="w-2 h-2 bg-cyan-400 rounded-full animate-pulse"></div>
                        <span>Strategic recommendations</span>
                      </div>
                    </div>
                  </div>
                </div>

                <div className="text-center">
                  <div className="inline-flex items-center gap-3 px-6 py-3 bg-zinc-800 rounded-lg">
                    <div className="w-6 h-6 border-2 border-white border-t-transparent rounded-full animate-spin"></div>
                    <span className="text-sm">
                      {progress?.message || 'Advanced AI analysis in progress...'}
                    </span>
                  </div>
                </div>
              </div>
            </motion.div>
          )}

          {/* Step 4: Results Preview */}
          {step === 'preview' && result && (
            <motion.div
              key="preview"
              initial={{ opacity: 0, y: 20 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: -20 }}
              className="max-w-6xl mx-auto"
            >
              <div className="bg-zinc-900 rounded-xl p-8 mb-8">
                <h2 className="text-2xl font-semibold mb-8">Analysis Complete</h2>

                {/* Executive Summary */}
                <div className="bg-zinc-800 rounded-lg p-6 mb-8">
                  <h3 className="text-lg font-medium mb-4">Executive Summary</h3>
                  <p className="text-zinc-300 leading-relaxed">
                    {result.analysis._businessModel.valueProposition}
                  </p>
                  <div className="flex items-center gap-4 mt-4">
                    <div className="flex items-center gap-2">
                      <span className="text-sm text-zinc-400">Confidence Score:</span>
                      <span className="font-medium">{result.confidence}%</span>
                    </div>
                    <div className="flex items-center gap-2">
                      <span className="text-sm text-zinc-400">Maturity Level:</span>
                      <span className="font-medium capitalize">{result.analysis.maturity.level}</span>
                    </div>
                  </div>
                </div>

                {/* Key Insights */}
                <div className="grid grid-cols-1 md:grid-cols-2 gap-6 mb-8">
                  <div className="bg-zinc-800 rounded-lg p-6">
                    <h3 className="text-lg font-medium mb-4">🎯 Key Insights</h3>
                    <ul className="space-y-2">
                      {result.insights.slice(0, 4).map((insight, idx) => (
                        <li key={idx} className="flex items-start gap-2 text-sm">
                          <span className="text-green-400 mt-1">•</span>
                          <span className="text-zinc-300">{insight}</span>
                        </li>
                      ))}
                    </ul>
                  </div>

                  <div className="bg-zinc-800 rounded-lg p-6">
                    <h3 className="text-lg font-medium mb-4">🚀 Action Items</h3>
                    <ul className="space-y-2">
                      {result.actionItems.slice(0, 4).map((action, idx) => (
                        <li key={idx} className="flex items-start gap-2 text-sm">
                          <span className="text-blue-400 mt-1">•</span>
                          <span className="text-zinc-300">{action}</span>
                        </li>
                      ))}
                    </ul>
                  </div>
                </div>

                {/* Technical Analysis */}
                <div className="bg-zinc-800 rounded-lg p-6 mb-8">
                  <h3 className="text-lg font-medium mb-4">🔧 Technical Analysis</h3>
                  <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
                    <div>
                      <h4 className="font-medium text-sm text-zinc-400 mb-2">Languages</h4>
                      <div className="flex flex-wrap gap-2">
                        {result.analysis.techStack.languages.slice(0, 5).map(lang => (
                          <span key={lang} className="px-2 py-1 bg-zinc-700 rounded text-xs">
                            {lang}
                          </span>
                        ))}
                      </div>
                    </div>
                    <div>
                      <h4 className="font-medium text-sm text-zinc-400 mb-2">Frameworks</h4>
                      <div className="flex flex-wrap gap-2">
                        {result.analysis.techStack.frameworks.slice(0, 5).map(fw => (
                          <span key={fw} className="px-2 py-1 bg-zinc-700 rounded text-xs">
                            {fw}
                          </span>
                        ))}
                      </div>
                    </div>
                    <div>
                      <h4 className="font-medium text-sm text-zinc-400 mb-2">Tools</h4>
                      <div className="flex flex-wrap gap-2">
                        {result.analysis.techStack.tools.slice(0, 5).map(tool => (
                          <span key={tool} className="px-2 py-1 bg-zinc-700 rounded text-xs">
                            {tool}
                          </span>
                        ))}
                      </div>
                    </div>
                  </div>
                </div>

                {/* Recommendations */}
                <div className="bg-zinc-800 rounded-lg p-6 mb-8">
                  <h3 className="text-lg font-medium mb-4">💡 Strategic Recommendations</h3>
                  <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
                    <div>
                      <h4 className="font-medium text-sm text-zinc-400 mb-2">Immediate (Next 30 days)</h4>
                      <ul className="space-y-1">
                        {result.analysis.recommendations.immediate.map((rec, idx) => (
                          <li key={idx} className="text-sm text-zinc-300">• {rec}</li>
                        ))}
                      </ul>
                    </div>
                    <div>
                      <h4 className="font-medium text-sm text-zinc-400 mb-2">Short-term (3-6 months)</h4>
                      <ul className="space-y-1">
                        {result.analysis.recommendations.shortTerm.map((rec, idx) => (
                          <li key={idx} className="text-sm text-zinc-300">• {rec}</li>
                        ))}
                      </ul>
                    </div>
                    <div>
                      <h4 className="font-medium text-sm text-zinc-400 mb-2">Frameworks</h4>
                      <ul className="space-y-1">
                        {result.analysis.recommendations.frameworks.map((fw, idx) => (
                          <li key={idx} className="text-sm text-zinc-300">• {fw}</li>
                        ))}
                      </ul>
                    </div>
                  </div>
                </div>

                <button
                  onClick={handleCreateWorkspace}
                  className="w-full py-4 bg-white text-black rounded-lg font-medium text-lg hover:bg-zinc-200 transition-colors"
                >
                  Create Intelligent Workspace
                </button>
              </div>
            </motion.div>
          )}
        </AnimatePresence>

        {/* Error Display */}
        {error && (
          <motion.div
            initial={{ opacity: 0, y: 10 }}
            animate={{ opacity: 1, y: 0 }}
            className="max-w-4xl mx-auto"
          >
            <div className="bg-red-950 border border-red-800 rounded-lg p-6">
              <div className="flex items-center gap-3">
                <span className="text-red-400 text-xl">❌</span>
                <div>
                  <h3 className="font-medium text-red-300">Import Failed</h3>
                  <p className="text-red-400 text-sm mt-1">{error}</p>
                </div>
              </div>
              <button
                onClick={() => {
                  setError(null);
                  setStep('source');
                  setSelectedSource(null);
                }}
                className="mt-4 px-4 py-2 bg-red-800 hover:bg-red-700 rounded-lg text-sm transition-colors"
              >
                Try Again
              </button>
            </div>
          </motion.div>
        )}
      </div>
    </div>
  );
}