import { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { motion } from 'framer-motion';
import { ProjectService } from '../services/projectService';

const Landing = () => {
  const navigate = useNavigate();
  const [projectCode, setProjectCode] = useState('');
  const [showCodeInput, setShowCodeInput] = useState(false);
  const [error, setError] = useState('');

  const handleCodeSubmit = () => {
    if (!projectCode.trim()) {
      setError('Enter a project code');
      return;
    }
    if (!ProjectService.validateProjectCode(projectCode)) {
      setError('Invalid format (BUF-XXXX)');
      return;
    }
    navigate(`/workspace/${projectCode}`);
  };

  const recentProjects = ProjectService.getRecentProjects();

  return (
    <div className="min-h-screen bg-black text-white">
      {/* Clean header */}
      <header className="fixed top-0 w-full z-50 bg-black/50 backdrop-blur-md border-b border-zinc-800">
        <div className="max-w-6xl mx-auto px-6 h-16 flex items-center justify-between">
          <div className="text-sm font-medium">Buffalo Projects</div>
          <nav className="flex items-center gap-8">
            <a href="/about" className="text-zinc-400 hover:text-white text-sm transition-colors">
              About
            </a>
            {recentProjects.length > 0 && (
              <a href="/dashboard/basic" className="text-zinc-400 hover:text-white text-sm transition-colors">
                My Projects
              </a>
            )}
            <button
              onClick={() => navigate('/signin')}
              className="px-4 py-1.5 text-sm bg-zinc-800 hover:bg-zinc-700 rounded-lg transition-colors"
            >
              Sign In
            </button>
          </nav>
        </div>
      </header>

      {/* Main content */}
      <main className="pt-16">
        {/* Hero - simple and clean */}
        <section className="min-h-[calc(100vh-4rem)] flex items-center justify-center px-6">
          <div className="max-w-4xl mx-auto text-center">
            <motion.div
              initial={{ opacity: 0, y: 20 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ duration: 0.6 }}
            >
              {/* Revolutionary value prop */}
              <h1 className="text-4xl md:text-5xl font-semibold mb-4 tracking-tight">
                Never lose your startup context again
              </h1>

              {/* Clear unique value */}
              <p className="text-xl md:text-2xl text-zinc-400 mb-6 font-light">
                The only platform that remembers your{' '}
                <span className="text-transparent bg-clip-text bg-gradient-to-r from-blue-400 to-cyan-400">
                  complete entrepreneurial journey
                </span>
              </p>

              {/* Proof of unique capability */}
              <p className="text-sm text-zinc-500 mb-8">
                Access your exact thinking 6 months later • No login required • Buffalo, NY
              </p>

              {/* Clean action buttons */}
              <div className="flex flex-col sm:flex-row gap-4 justify-center items-center mb-8">
                <button
                  onClick={() => navigate('/workspace/new')}
                  className="px-8 py-3 bg-white text-black font-medium rounded-lg hover:bg-zinc-200 transition-colors min-w-[200px]"
                >
                  Start Project
                </button>
                
                <button
                  onClick={() => navigate('/import')}
                  className="px-8 py-3 border border-zinc-700 hover:border-zinc-500 rounded-lg transition-colors min-w-[200px]"
                >
                  Import & Publish
                </button>
              </div>

              {/* Code entry - subtle */}
              <div className="mt-12">
                {!showCodeInput ? (
                  <button
                    onClick={() => setShowCodeInput(true)}
                    className="text-sm text-zinc-500 hover:text-white transition-colors"
                  >
                    Have a project code? →
                  </button>
                ) : (
                  <motion.div
                    initial={{ opacity: 0, y: 10 }}
                    animate={{ opacity: 1, y: 0 }}
                    className="inline-flex items-center gap-2"
                  >
                    <input
                      type="text"
                      value={projectCode}
                      onChange={(e) => {
                        setProjectCode(e.target.value.toUpperCase());
                        setError('');
                      }}
                      onKeyPress={(e) => e.key === 'Enter' && handleCodeSubmit()}
                      placeholder="BUF-XXXX"
                      className="px-4 py-2 bg-zinc-900 border border-zinc-800 rounded-lg font-mono text-sm focus:outline-none focus:border-zinc-600 transition-colors w-32"
                      maxLength={8}
                    />
                    <button
                      onClick={handleCodeSubmit}
                      className="px-4 py-2 text-sm bg-zinc-900 hover:bg-zinc-800 border border-zinc-800 rounded-lg transition-colors"
                    >
                      Go
                    </button>
                    <button
                      onClick={() => {
                        setShowCodeInput(false);
                        setProjectCode('');
                        setError('');
                      }}
                      className="px-4 py-2 text-sm text-zinc-500 hover:text-white transition-colors"
                    >
                      Cancel
                    </button>
                  </motion.div>
                )}
                {error && (
                  <p className="text-red-500 text-xs mt-2">{error}</p>
                )}
              </div>

              {/* Recent projects - very subtle */}
              {recentProjects.length > 0 && !showCodeInput && (
                <motion.div
                  initial={{ opacity: 0 }}
                  animate={{ opacity: 1 }}
                  transition={{ delay: 0.3 }}
                  className="mt-8 pt-8 border-t border-zinc-900"
                >
                  <p className="text-xs text-zinc-600 mb-3">Recent</p>
                  <div className="flex gap-2 justify-center">
                    {recentProjects.slice(0, 3).map(code => (
                      <button
                        key={code}
                        onClick={() => navigate(`/workspace/${code}`)}
                        className="px-3 py-1 text-xs font-mono text-zinc-500 hover:text-white bg-zinc-900/50 hover:bg-zinc-900 rounded transition-all"
                      >
                        {code}
                      </button>
                    ))}
                  </div>
                </motion.div>
              )}
            </motion.div>
          </div>
        </section>

        {/* Public Projects - Coming Soon */}
        <section className="py-24 px-6 border-t border-zinc-900">
          <div className="max-w-6xl mx-auto">
            <div className="text-center">
              <h2 className="text-2xl font-semibold mb-3">Public Projects</h2>
              <p className="text-zinc-400 mb-12">Discover what Buffalo entrepreneurs are building</p>
              
              <div className="inline-block p-12 rounded-lg border border-zinc-900">
                <div className="text-zinc-500 text-sm mb-2">Coming Soon</div>
                <p className="text-zinc-400 text-sm max-w-md">
                  A showcase of public projects from the Buffalo entrepreneurial community. 
                  Share your work, get feedback, and connect with other builders.
                </p>
              </div>
            </div>
          </div>
        </section>

        {/* Featured - very minimal */}
        <section className="py-24 px-6 border-t border-zinc-900">
          <div className="max-w-6xl mx-auto">
            <div className="text-center mb-16">
              <h2 className="text-2xl font-semibold mb-3">Featured Buffalo Resources</h2>
            </div>
            
            <div className="grid md:grid-cols-3 gap-8">
              {[
                { name: '43North', desc: '$5M startup competition', url: 'https://43north.org' },
                { name: 'StartUp Buffalo', desc: 'Ecosystem connector', url: 'https://startupbuffalo.org' },
                { name: 'Buffalo Partnership', desc: 'Chamber of commerce', url: 'https://thepartnership.org' }
              ].map((item) => (
                <a
                  key={item.name}
                  href={item.url}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="group"
                >
                  <div className="p-6 rounded-lg border border-zinc-900 hover:border-zinc-700 transition-all">
                    <h3 className="font-medium mb-1 group-hover:text-blue-400 transition-colors">
                      {item.name}
                    </h3>
                    <p className="text-sm text-zinc-400">{item.desc}</p>
                    <span className="inline-block mt-3 text-xs text-zinc-500 group-hover:text-zinc-300 transition-colors">
                      Visit →
                    </span>
                  </div>
                </a>
              ))}
            </div>
          </div>
        </section>
      </main>

      {/* Simple footer */}
      <footer className="py-12 px-6 border-t border-zinc-900">
        <div className="max-w-6xl mx-auto text-center">
          <p className="text-sm text-zinc-500">
            Buffalo Projects · Entrepreneurial Resource Hub
          </p>
        </div>
      </footer>
    </div>
  );
};

export default Landing;