import React, { useState, useEffect } from 'react';
import { useNavigate } from 'react-router-dom';
import { getPublicProjects } from '../services/workspaceService';
import type { PublicProject } from '../types/index';
import { format } from 'date-fns';

export const Projects: React.FC = () => {
  const navigate = useNavigate();
  const [projects, setProjects] = useState<PublicProject[]>([]);
  const [filteredProjects, setFilteredProjects] = useState<PublicProject[]>([]);
  const [selectedCategory, setSelectedCategory] = useState<string>('all');
  const [searchTerm, setSearchTerm] = useState('');

  useEffect(() => {
    const publicProjects = getPublicProjects();
    setProjects(publicProjects);
    setFilteredProjects(publicProjects);
  }, []);

  useEffect(() => {
    let filtered = projects;

    // Filter by category
    if (selectedCategory !== 'all') {
      filtered = filtered.filter(p => p.category === selectedCategory);
    }

    // Filter by search term
    if (searchTerm) {
      const term = searchTerm.toLowerCase();
      filtered = filtered.filter(p => 
        p.name.toLowerCase().includes(term) ||
        p.description.toLowerCase().includes(term)
      );
    }

    setFilteredProjects(filtered);
  }, [projects, selectedCategory, searchTerm]);

  const categories = [
    { value: 'all', label: 'All Projects' },
    { value: 'utility', label: 'Utilities' },
    { value: 'tool', label: 'Tools' },
    { value: 'app', label: 'Apps' },
    { value: 'website', label: 'Websites' },
    { value: 'service', label: 'Services' },
    { value: 'other', label: 'Other' },
  ];

  return (
    <div className="min-h-screen bg-gray-50">
      {/* Header */}
      <header className="bg-white shadow-sm border-b border-gray-200">
        <div className="max-w-screen-xl mx-auto px-4 py-6">
          <div className="flex items-center justify-between">
            <div>
              <h1 className="text-3xl font-bold text-gray-900">Buffalo Projects</h1>
              <p className="text-gray-600 mt-1">Discover what's being built in our community</p>
            </div>
            <button
              onClick={() => navigate('/')}
              className="px-4 py-2 bg-blue-600 text-white rounded hover:bg-blue-700"
            >
              Start Your Project
            </button>
          </div>
        </div>
      </header>

      <main className="max-w-screen-xl mx-auto px-4 py-8">
        {/* Filters */}
        <div className="mb-8 flex flex-col md:flex-row gap-4">
          <div className="flex-1">
            <input
              type="text"
              placeholder="Search projects..."
              value={searchTerm}
              onChange={(e) => setSearchTerm(e.target.value)}
              className="w-full px-4 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-blue-500 focus:border-transparent"
            />
          </div>
          <div className="flex gap-2 flex-wrap">
            {categories.map(cat => (
              <button
                key={cat.value}
                onClick={() => setSelectedCategory(cat.value)}
                className={`px-4 py-2 rounded-lg transition ${
                  selectedCategory === cat.value
                    ? 'bg-blue-600 text-white'
                    : 'bg-white text-gray-700 hover:bg-gray-100 border border-gray-300'
                }`}
              >
                {cat.label}
              </button>
            ))}
          </div>
        </div>

        {/* Projects Grid */}
        {filteredProjects.length === 0 ? (
          <div className="text-center py-16">
            <div className="text-4xl mb-4">🚀</div>
            <h2 className="text-xl font-semibold text-gray-800 mb-2">
              {searchTerm || selectedCategory !== 'all' 
                ? 'No projects found'
                : 'No public projects yet'}
            </h2>
            <p className="text-gray-600 mb-6">
              {searchTerm || selectedCategory !== 'all'
                ? 'Try adjusting your filters'
                : 'Be the first to share your project with the Buffalo community!'}
            </p>
            <button
              onClick={() => navigate('/')}
              className="px-6 py-3 bg-blue-600 text-white rounded-lg hover:bg-blue-700"
            >
              Start Building
            </button>
          </div>
        ) : (
          <div className="grid md:grid-cols-2 lg:grid-cols-3 gap-6">
            {filteredProjects.map(project => (
              <div
                key={project.code}
                className="bg-white rounded-lg shadow hover:shadow-lg transition-shadow p-6 border border-gray-200"
              >
                {/* Category Badge */}
                <div className="mb-3">
                  <span className="text-xs font-medium px-2 py-1 rounded-full bg-blue-100 text-blue-700">
                    {project.category}
                  </span>
                  {project.pivotCount > 0 && (
                    <span className="ml-2 text-xs font-medium px-2 py-1 rounded-full bg-orange-100 text-orange-700">
                      {project.pivotCount} pivot{project.pivotCount !== 1 ? 's' : ''}
                    </span>
                  )}
                </div>

                {/* Project Info */}
                <h3 className="text-lg font-semibold text-gray-900 mb-2">
                  {project.name}
                </h3>
                <p className="text-gray-600 text-sm mb-4 line-clamp-3">
                  {project.description || 'No description provided'}
                </p>

                {/* Meta Info */}
                <div className="text-xs text-gray-500 mb-4">
                  Updated {format(new Date(project.lastModified), 'MMM d, yyyy')}
                </div>

                {/* Actions */}
                <div className="flex justify-between items-center">
                  {project.link ? (
                    <a
                      href={project.link}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="text-blue-600 hover:text-blue-700 font-medium text-sm"
                    >
                      View Project →
                    </a>
                  ) : (
                    <span className="text-gray-400 text-sm">No link available</span>
                  )}
                  <button
                    onClick={() => navigate(`/workspace/${project.code}`)}
                    className="text-gray-600 hover:text-gray-800 text-sm"
                  >
                    View Canvas
                  </button>
                </div>
              </div>
            ))}
          </div>
        )}

        {/* Stats */}
        {projects.length > 0 && (
          <div className="mt-12 p-6 bg-white rounded-lg shadow border border-gray-200">
            <h2 className="text-lg font-semibold text-gray-800 mb-4">Buffalo Innovation Stats</h2>
            <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
              <div>
                <div className="text-2xl font-bold text-blue-600">{projects.length}</div>
                <div className="text-sm text-gray-600">Total Projects</div>
              </div>
              <div>
                <div className="text-2xl font-bold text-orange-600">
                  {projects.reduce((sum, p) => sum + p.pivotCount, 0)}
                </div>
                <div className="text-sm text-gray-600">Total Pivots</div>
              </div>
              <div>
                <div className="text-2xl font-bold text-green-600">
                  {projects.filter(p => p.link).length}
                </div>
                <div className="text-sm text-gray-600">Live Projects</div>
              </div>
              <div>
                <div className="text-2xl font-bold text-purple-600">
                  {new Set(projects.map(p => p.category)).size}
                </div>
                <div className="text-sm text-gray-600">Categories</div>
              </div>
            </div>
          </div>
        )}
      </main>
    </div>
  );
};