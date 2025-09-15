import React from 'react';
import type { SavedVersion } from '../types';
import { AnalyzeIcon, SaveIcon, SubmitIcon, LoadingSpinner } from './Icons';

interface HeaderProps {
  onSave: () => void;
  onLoad: () => void;
  onDelete: () => void;
  onAnalyze: () => void;
  onSubmit: () => void;
  savedVersions: SavedVersion[];
  isAnalyzing: boolean;
  selectedVersionId: string;
  onVersionSelect: (id: string) => void;
}

export const Header: React.FC<HeaderProps> = ({
  onSave,
  onLoad,
  onDelete,
  onAnalyze,
  onSubmit,
  savedVersions,
  isAnalyzing,
  selectedVersionId,
  onVersionSelect
}) => {
  return (
    <header className="bg-white shadow-md p-4 flex justify-between items-center sticky top-0 z-20">
      <h1 className="text-2xl font-bold text-gray-800">
        Interactive Business Model Canvas <span className="text-indigo-600">AI</span>
      </h1>
      <div className="flex items-center space-x-2">
        <div className="flex items-center space-x-2 border-r pr-2 mr-2">
            <select
              value={selectedVersionId}
              onChange={(e) => onVersionSelect(e.target.value)}
              className="bg-white border border-gray-300 rounded-md py-2 px-4 text-sm font-medium text-gray-700 hover:bg-gray-50 focus:outline-none focus:ring-2 focus:ring-offset-2 focus:ring-indigo-500 disabled:opacity-50"
              aria-label="Select a saved version"
            >
              <option value="">{savedVersions.length > 0 ? 'Select Version' : 'No Saved Versions'}</option>
              {savedVersions.map((v) => (
                <option key={v.id} value={v.id}>
                  {v.timestamp}
                </option>
              ))}
            </select>
            <button onClick={onLoad} disabled={!selectedVersionId} className="bg-gray-200 text-gray-800 px-3 py-2 rounded-md hover:bg-gray-300 text-sm font-medium disabled:opacity-50 disabled:cursor-not-allowed">Load</button>
            <button onClick={onDelete} disabled={!selectedVersionId} className="bg-red-100 text-red-700 px-3 py-2 rounded-md hover:bg-red-200 text-sm font-medium disabled:opacity-50 disabled:cursor-not-allowed">Delete</button>
        </div>
        
        <button onClick={onSave} className="flex items-center bg-indigo-600 text-white px-4 py-2 rounded-md hover:bg-indigo-700 transition duration-150 ease-in-out text-sm font-medium">
          <SaveIcon className="h-5 w-5 mr-2" />
          Save Version
        </button>

        <button onClick={onAnalyze} disabled={isAnalyzing} className="flex items-center bg-green-600 text-white px-4 py-2 rounded-md hover:bg-green-700 transition duration-150 ease-in-out text-sm font-medium disabled:bg-green-400">
          {isAnalyzing ? <LoadingSpinner className="h-5 w-5 mr-2" /> : <AnalyzeIcon className="h-5 w-5 mr-2" />}
          {isAnalyzing ? 'Analyzing...' : 'Analyze Canvas'}
        </button>

        <button onClick={onSubmit} className="flex items-center bg-gray-700 text-white px-4 py-2 rounded-md hover:bg-gray-800 transition duration-150 ease-in-out text-sm font-medium">
          <SubmitIcon className="h-5 w-5 mr-2" />
          Submit to Professor
        </button>
      </div>
    </header>
  );
};
