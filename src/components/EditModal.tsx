
import React, { useState, useEffect } from 'react';
import type { CanvasBlockData } from '../types/index';

interface EditModalProps {
  block: CanvasBlockData;
  initialContent: string;
  onSave: (content: string) => void;
  onClose: () => void;
}

export const EditModal: React.FC<EditModalProps> = ({ block, initialContent, onSave, onClose }) => {
  const [content, setContent] = useState(initialContent);

  useEffect(() => {
    const handleEsc = (event: KeyboardEvent) => {
      if (event.key === 'Escape') {
        onClose();
      }
    };
    window.addEventListener('keydown', handleEsc);
    return () => {
      window.removeEventListener('keydown', handleEsc);
    };
  }, [onClose]);

  const handleSave = () => {
    onSave(content);
    onClose();
  };

  return (
    <div className="fixed inset-0 bg-black bg-opacity-50 flex justify-center items-center z-50 p-4">
      <div className="bg-white rounded-lg shadow-xl w-full max-w-2xl transform transition-all">
        <div className="p-6">
          <h2 className="text-2xl font-bold text-gray-800 mb-2">{block.title}</h2>
          <p className="text-sm text-gray-500 mb-4">{block.description}</p>
          <textarea
            value={content}
            onChange={(e) => setContent(e.target.value)}
            className="w-full h-64 p-3 border border-gray-300 rounded-md focus:ring-2 focus:ring-indigo-500 focus:border-indigo-500 transition duration-150 ease-in-out"
            placeholder={`Enter details for ${block.title}...`}
          />
        </div>
        <div className="bg-gray-50 px-6 py-4 flex justify-end space-x-3 rounded-b-lg">
          <button
            onClick={onClose}
            className="bg-white border border-gray-300 rounded-md py-2 px-4 text-sm font-medium text-gray-700 hover:bg-gray-50 focus:outline-none focus:ring-2 focus:ring-offset-2 focus:ring-indigo-500"
          >
            Cancel
          </button>
          <button
            onClick={handleSave}
            className="bg-indigo-600 text-white px-4 py-2 rounded-md hover:bg-indigo-700 transition duration-150 ease-in-out text-sm font-medium"
          >
            Save Changes
          </button>
        </div>
      </div>
    </div>
  );
};
