
import React from 'react';
import type { SavedVersion } from '../types';
import { AnalyzeIcon, SaveIcon, SubmitIcon, LoadingSpinner } from './Icons';

interface HeaderProps {
  onSave: () => void;
  onLoad: (versionId: string) => void;
  onAnalyze: () => void;
  onSubmit: () => void;
  savedVersions: SavedVersion[];
  isAnalyzing: boolean;
}

export const Header: React.FC<HeaderProps> = ({ onSave, onLoad, onAnalyze, onSubmit, savedVersions, isAnalyzing }) => {
  return (
    <header className="bg-white shadow-md p-4 flex justify-between items-center sticky top-0 z-20">
      <h1 className="text-2xl font-bold text-gray-800">
        Interactive Business Model Canvas <span className="text-indigo-600">AI</span>
      </h1>
      <div className="flex items-center space-x-2">
        <select
          onChange={(e) => onLoad(e.target.value)}
          disabled={savedVersions.length === 0}
          className="bg-white border border-gray-300 rounded-md py-2 px-4 text-sm font-medium text-gray-700 hover:bg-gray-50 focus:outline-none focus:ring-2 focus:ring-offset-2 focus:ring-indigo-500 disabled:opacity-50"
          defaultValue=""
        >
          <option value="" disabled>Load Version</option>
          {savedVersions.map((v) => (
            <option key={v.id} value={v.id}>
              {v.timestamp}
            </option>
          ))}
        </select>
        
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
