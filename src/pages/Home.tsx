import React, { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { generateWorkspaceCode, isValidWorkspaceCode } from '../utils/codeGenerator';
import { workspaceExists } from '../services/workspaceService';
import { useWorkspaceStore } from '../stores/workspaceStore';

export const Home: React.FC = () => {
  const [code, setCode] = useState('');
  const [error, setError] = useState('');
  const navigate = useNavigate();
  const { createNewWorkspace } = useWorkspaceStore();

  const handleCodeSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    setError('');
    
    const upperCode = code.toUpperCase();
    
    if (!isValidWorkspaceCode(upperCode)) {
      setError('Invalid code format. Please enter a valid workspace code.');
      return;
    }
    
    if (!workspaceExists(upperCode)) {
      setError('Workspace not found. Please check your code or create a new project.');
      return;
    }
    
    navigate(`/workspace/${upperCode}`);
  };

  const handleCreateNew = () => {
    const newCode = generateWorkspaceCode();
    createNewWorkspace(newCode);
    navigate(`/workspace/${newCode}`);
  };

  return (
    <div className="min-h-screen bg-gradient-to-br from-blue-50 to-indigo-100">
      <div className="container mx-auto px-4 py-12">
        {/* Hero Section */}
        <div className="text-center mb-12">
          <h1 className="text-5xl font-bold text-gray-900 mb-4">
            Buffalo Projects
          </h1>
          <p className="text-xl text-gray-600 max-w-2xl mx-auto">
            Your persistent startup workspace. Build your idea, track your pivots, and launch with confidence.
          </p>
        </div>

        {/* Access Section */}
        <div className="max-w-4xl mx-auto grid md:grid-cols-2 gap-8 mb-12">
          {/* Existing Workspace */}
          <div className="bg-white rounded-lg shadow-lg p-8">
            <h2 className="text-2xl font-semibold mb-4 text-gray-800">
              Continue Your Project
            </h2>
            <p className="text-gray-600 mb-6">
              Enter your workspace code to pick up where you left off
            </p>
            <form onSubmit={handleCodeSubmit}>
              <input
                type="text"
                value={code}
                onChange={(e) => setCode(e.target.value)}
                placeholder="BUF-XXXX"
                className="w-full px-4 py-3 border border-gray-300 rounded-lg focus:ring-2 focus:ring-blue-500 focus:border-transparent mb-4 text-center text-lg font-mono uppercase"
                maxLength={8}
              />
              {error && (
                <p className="text-red-500 text-sm mb-4">{error}</p>
              )}
              <button
                type="submit"
                className="w-full bg-blue-600 text-white py-3 rounded-lg hover:bg-blue-700 transition duration-200 font-semibold"
              >
                Enter Workspace
              </button>
            </form>
          </div>

          {/* New Workspace */}
          <div className="bg-white rounded-lg shadow-lg p-8">
            <h2 className="text-2xl font-semibold mb-4 text-gray-800">
              Start Something New
            </h2>
            <p className="text-gray-600 mb-6">
              Create a new workspace for your startup idea
            </p>
            <div className="space-y-4">
              <div className="p-4 bg-blue-50 rounded-lg">
                <h3 className="font-semibold text-blue-900 mb-2">What you'll get:</h3>
                <ul className="text-sm text-blue-800 space-y-1">
                  <li>✓ Interactive Business Model Canvas</li>
                  <li>✓ AI-powered guidance</li>
                  <li>✓ Automatic pivot tracking</li>
                  <li>✓ Project journal</li>
                  <li>✓ No account required</li>
                </ul>
              </div>
              <button
                onClick={handleCreateNew}
                className="w-full bg-green-600 text-white py-3 rounded-lg hover:bg-green-700 transition duration-200 font-semibold"
              >
                Create New Workspace
              </button>
            </div>
          </div>
        </div>

        {/* Features Section */}
        <div className="max-w-6xl mx-auto mb-12">
          <h2 className="text-3xl font-bold text-center mb-8 text-gray-800">
            Why Buffalo Projects?
          </h2>
          <div className="grid md:grid-cols-3 gap-6">
            <div className="bg-white p-6 rounded-lg shadow">
              <div className="text-3xl mb-3">🎯</div>
              <h3 className="font-semibold text-lg mb-2">Persistent Context</h3>
              <p className="text-gray-600">
                Your project lives here. Come back weeks later and pick up exactly where you left off.
              </p>
            </div>
            <div className="bg-white p-6 rounded-lg shadow">
              <div className="text-3xl mb-3">📈</div>
              <h3 className="font-semibold text-lg mb-2">Track Your Pivots</h3>
              <p className="text-gray-600">
                See how your idea evolves. Learn from each iteration and understand your journey.
              </p>
            </div>
            <div className="bg-white p-6 rounded-lg shadow">
              <div className="text-3xl mb-3">🤖</div>
              <h3 className="font-semibold text-lg mb-2">AI Guidance</h3>
              <p className="text-gray-600">
                Get intelligent feedback on your business model and strategic advice when you need it.
              </p>
            </div>
          </div>
        </div>

        {/* Public Projects Preview */}
        <div className="max-w-6xl mx-auto">
          <div className="text-center mb-8">
            <h2 className="text-3xl font-bold text-gray-800 mb-2">
              Built in Buffalo
            </h2>
            <p className="text-gray-600">
              Discover what others are building in our community
            </p>
          </div>
          <div className="grid md:grid-cols-3 gap-6">
            {/* Placeholder for public projects */}
            <div className="bg-white p-6 rounded-lg shadow border-2 border-dashed border-gray-300">
              <div className="text-center text-gray-400">
                <div className="text-2xl mb-2">🚀</div>
                <p>More projects coming soon!</p>
              </div>
            </div>
          </div>
          <div className="text-center mt-8">
            <button
              onClick={() => navigate('/projects')}
              className="text-blue-600 hover:text-blue-700 font-semibold"
            >
              View All Projects →
            </button>
          </div>
        </div>

        {/* Footer */}
        <div className="text-center mt-16 text-gray-600">
          <p>Built for Buffalo entrepreneurs, by Buffalo entrepreneurs</p>
        </div>
      </div>
    </div>
  );
};