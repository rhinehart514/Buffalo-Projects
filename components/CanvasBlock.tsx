
import React from 'react';

interface CanvasBlockProps {
  title: string;
  description: string;
  content: string;
  onClick: () => void;
}

export const CanvasBlock: React.FC<CanvasBlockProps> = ({ title, description, content, onClick }) => {
  return (
    <div
      onClick={onClick}
      className="bg-white rounded-lg shadow-sm hover:shadow-lg transition-shadow duration-200 cursor-pointer p-4 flex flex-col h-full border border-gray-200"
    >
      <h3 className="font-bold text-indigo-700 text-lg mb-1">{title}</h3>
      <p className="text-xs text-gray-500 mb-3 italic">{description}</p>
      <div className="text-sm text-gray-700 whitespace-pre-wrap overflow-y-auto flex-grow prose prose-sm max-w-none">
        {content || <span className="text-gray-400">Click to add content...</span>}
      </div>
    </div>
  );
};
