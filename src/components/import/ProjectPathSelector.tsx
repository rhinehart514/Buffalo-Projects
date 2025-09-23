import { useNavigate } from 'react-router-dom';

interface ProjectPathSelectorProps {
  projectCode: string;
  projectData: {
    name: string;
    description: string;
    githubStats?: {
      stars: number;
      forks: number;
      contributors: number;
    };
    hasLiveUrl: boolean;
    classification: {
      maturity: 'student' | 'startup' | 'opensource' | 'enterprise';
      confidence: number;
      signals: string[];
      recommendedView: 'canvas' | 'showcase';
    };
  };
}

export default function ProjectPathSelector({ projectCode, projectData }: ProjectPathSelectorProps) {
  const navigate = useNavigate();
  const isEstablished = projectData.classification.maturity !== 'student';
  const recommendation = projectData.classification.recommendedView;

  return (
    <div className="min-h-screen bg-gradient-to-b from-gray-50 to-white py-12">
      <div className="max-w-4xl mx-auto px-4">
        {/* Header */}
        <div className="text-center mb-12">
          <div className="inline-flex items-center gap-2 px-4 py-2 bg-green-100 text-green-800 rounded-full mb-4">
            <svg className="h-4 w-4" fill="none" viewBox="0 0 24 24" stroke="currentColor">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M5 13l4 4L19 7" />
            </svg>
            <span className="font-medium">Project Imported Successfully!</span>
          </div>
          <h1 className="text-4xl font-bold mb-4">{projectData.name}</h1>
          <p className="text-lg text-gray-600 max-w-2xl mx-auto">
            {projectData.description}
          </p>
        </div>

        {/* Detection Results */}
        <div className="bg-white rounded-lg border p-6 mb-8">
          <h3 className="font-semibold mb-3">What we detected:</h3>
          <div className="flex flex-wrap gap-2 mb-4">
            {projectData.classification.signals.map((signal, idx) => (
              <span key={idx} className="px-3 py-1 bg-blue-50 text-blue-700 rounded-full text-sm">
                {signal}
              </span>
            ))}
          </div>
          <div className="flex items-center gap-4 text-sm">
            <span className="text-gray-500">Project maturity:</span>
            <span className="font-semibold capitalize">{projectData.classification.maturity}</span>
            <span className="text-gray-400">•</span>
            <span className="text-gray-500">Confidence:</span>
            <div className="flex items-center gap-2">
              <div className="w-24 bg-gray-200 rounded-full h-2">
                <div
                  className="bg-blue-600 h-2 rounded-full"
                  style={{ width: `${projectData.classification.confidence}%` }}
                />
              </div>
              <span className="font-semibold">{projectData.classification.confidence}%</span>
            </div>
          </div>
        </div>

        {/* Path Selection */}
        <div className="mb-8">
          <h2 className="text-2xl font-bold mb-6 text-center">Choose Your Path</h2>
          <div className="grid md:grid-cols-2 gap-6">
            {/* Showcase Path */}
            <div
              className={`relative bg-white rounded-xl border-2 p-6 cursor-pointer transition-all ${
                recommendation === 'showcase'
                  ? 'border-blue-500 shadow-lg transform -translate-y-1'
                  : 'border-gray-200 hover:border-gray-300'
              }`}
              onClick={() => navigate(`/showcase/${projectCode}`)}
            >
              {recommendation === 'showcase' && (
                <div className="absolute -top-3 left-4 px-3 py-1 bg-blue-600 text-white text-xs font-semibold rounded-full">
                  RECOMMENDED
                </div>
              )}

              <div className="flex items-center gap-3 mb-4">
                <div className="p-3 bg-gradient-to-br from-blue-500 to-purple-600 rounded-lg">
                  <svg className="h-6 w-6 text-white" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M13 7h8m0 0v8m0-8l-8 8-4-4-6 6" />
                  </svg>
                </div>
                <div>
                  <h3 className="text-xl font-semibold">Project Showcase</h3>
                  <p className="text-sm text-gray-500">For established projects</p>
                </div>
              </div>

              <p className="text-gray-600 mb-4">
                Perfect for live products, open source projects, and startups with traction
              </p>

              <div className="space-y-2 mb-4">
                <div className="flex items-center gap-2 text-sm">
                  <svg className="h-4 w-4 text-gray-400" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M9 19v-6a2 2 0 00-2-2H5a2 2 0 00-2 2v6a2 2 0 002 2h2a2 2 0 002-2zm0 0V9a2 2 0 012-2h2a2 2 0 012 2v10m-6 0a2 2 0 002 2h2a2 2 0 002-2m0 0V5a2 2 0 012-2h2a2 2 0 012 2v14a2 2 0 01-2 2h-2a2 2 0 01-2-2z" />
                  </svg>
                  <span>Display GitHub stats & metrics</span>
                </div>
                <div className="flex items-center gap-2 text-sm">
                  <svg className="h-4 w-4 text-gray-400" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 4.354a4 4 0 110 5.292M15 21H3v-1a6 6 0 0112 0v1zm0 0h6v-1a6 6 0 00-9-5.197M13 7a4 4 0 11-8 0 4 4 0 018 0z" />
                  </svg>
                  <span>Showcase contributors & community</span>
                </div>
                <div className="flex items-center gap-2 text-sm">
                  <svg className="h-4 w-4 text-gray-400" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M13 10V3L4 14h7v7l9-11h-7z" />
                  </svg>
                  <span>Highlight features & achievements</span>
                </div>
              </div>

              <button className="w-full py-3 bg-gradient-to-r from-blue-600 to-purple-600 text-white rounded-lg font-medium hover:from-blue-700 hover:to-purple-700 transition-colors">
                Create Showcase →
              </button>
            </div>

            {/* Canvas Path */}
            <div
              className={`relative bg-white rounded-xl border-2 p-6 cursor-pointer transition-all ${
                recommendation === 'canvas'
                  ? 'border-green-500 shadow-lg transform -translate-y-1'
                  : 'border-gray-200 hover:border-gray-300'
              }`}
              onClick={() => navigate(`/workspace/${projectCode}?mode=canvas`)}
            >
              {recommendation === 'canvas' && (
                <div className="absolute -top-3 left-4 px-3 py-1 bg-green-600 text-white text-xs font-semibold rounded-full">
                  RECOMMENDED
                </div>
              )}

              <div className="flex items-center gap-3 mb-4">
                <div className="p-3 bg-gradient-to-br from-green-500 to-teal-600 rounded-lg">
                  <svg className="h-6 w-6 text-white" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M4 6a2 2 0 012-2h2a2 2 0 012 2v2a2 2 0 01-2 2H6a2 2 0 01-2-2V6zM14 6a2 2 0 012-2h2a2 2 0 012 2v2a2 2 0 01-2 2h-2a2 2 0 01-2-2V6zM4 16a2 2 0 012-2h2a2 2 0 012 2v2a2 2 0 01-2 2H6a2 2 0 01-2-2v-2zM14 16a2 2 0 012-2h2a2 2 0 012 2v2a2 2 0 01-2 2h-2a2 2 0 01-2-2v-2z" />
                  </svg>
                </div>
                <div>
                  <h3 className="text-xl font-semibold">Business Canvas</h3>
                  <p className="text-sm text-gray-500">For idea development</p>
                </div>
              </div>

              <p className="text-gray-600 mb-4">
                Ideal for student projects, early-stage ideas, and business model exploration
              </p>

              <div className="space-y-2 mb-4">
                <div className="flex items-center gap-2 text-sm">
                  <svg className="h-4 w-4 text-gray-400" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M9 12h6m-6 4h6m2 5H7a2 2 0 01-2-2V5a2 2 0 012-2h5.586a1 1 0 01.707.293l5.414 5.414a1 1 0 01.293.707V19a2 2 0 01-2 2z" />
                  </svg>
                  <span>Business Model Canvas tools</span>
                </div>
                <div className="flex items-center gap-2 text-sm">
                  <svg className="h-4 w-4 text-gray-400" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 6.253v13m0-13C10.832 5.477 9.246 5 7.5 5S4.168 5.477 3 6.253v13C4.168 18.477 5.754 18 7.5 18s3.332.477 4.5 1.253m0-13C13.168 5.477 14.754 5 16.5 5c1.747 0 3.332.477 4.5 1.253v13C19.832 18.477 18.247 18 16.5 18c-1.746 0-3.332.477-4.5 1.253" />
                  </svg>
                  <span>Journaling & pivot tracking</span>
                </div>
                <div className="flex items-center gap-2 text-sm">
                  <svg className="h-4 w-4 text-gray-400" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M9.663 17h4.673M12 3v1m6.364 1.636l-.707.707M21 12h-1M4 12H3m3.343-5.657l-.707-.707m2.828 9.9a5 5 0 117.072 0l-.548.547A3.374 3.374 0 0014 18.469V19a2 2 0 11-4 0v-.531c0-.895-.356-1.754-.988-2.386l-.548-.547z" />
                  </svg>
                  <span>AI-powered suggestions</span>
                </div>
              </div>

              <button className="w-full py-3 bg-gradient-to-r from-green-600 to-teal-600 text-white rounded-lg font-medium hover:from-green-700 hover:to-teal-700 transition-colors">
                Open Canvas →
              </button>
            </div>
          </div>
        </div>

        {/* Info Box */}
        <div className="bg-blue-50 rounded-lg p-6 text-center">
          <p className="text-gray-700">
            <strong>Not sure?</strong> You can switch between views anytime from your dashboard.
            {isEstablished && (
              <span className="block mt-2 text-sm">
                Based on your project's maturity, we recommend the <strong className="text-blue-600">
                  {recommendation === 'showcase' ? 'Showcase' : 'Canvas'}
                </strong> view.
              </span>
            )}
          </p>
        </div>
      </div>
    </div>
  );
}