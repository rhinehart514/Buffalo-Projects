import React, { useState } from 'react';
import { format } from 'date-fns';
import type { Workspace } from '../../types/index';
import { useWorkspaceStore } from '../../stores/workspaceStore';

interface ProjectJournalProps {
  workspace: Workspace;
}

export const ProjectJournal: React.FC<ProjectJournalProps> = ({ workspace }) => {
  const { addJournalEntry } = useWorkspaceStore();
  const [newEntry, setNewEntry] = useState('');
  const [isAdding, setIsAdding] = useState(false);

  const handleAddEntry = () => {
    if (newEntry.trim()) {
      addJournalEntry(newEntry.trim());
      setNewEntry('');
      setIsAdding(false);
    }
  };

  return (
    <div className="bg-white rounded-lg shadow-sm border border-gray-200 p-6">
      <div className="flex justify-between items-center mb-6">
        <h2 className="text-2xl font-bold text-gray-800">Project Journal</h2>
        {!isAdding && (
          <button
            onClick={() => setIsAdding(true)}
            className="px-4 py-2 bg-blue-600 text-white rounded hover:bg-blue-700 text-sm"
          >
            + Add Entry
          </button>
        )}
      </div>

      {/* Add new entry form */}
      {isAdding && (
        <div className="mb-6 p-4 bg-blue-50 rounded-lg">
          <textarea
            value={newEntry}
            onChange={(e) => setNewEntry(e.target.value)}
            placeholder="What did you learn today? What changes are you considering? Document your journey..."
            className="w-full px-3 py-2 border border-gray-300 rounded-md focus:ring-2 focus:ring-blue-500 focus:border-blue-500 mb-3"
            rows={4}
            autoFocus
          />
          <div className="flex justify-end space-x-2">
            <button
              onClick={() => {
                setIsAdding(false);
                setNewEntry('');
              }}
              className="px-3 py-1.5 text-sm text-gray-600 hover:text-gray-800"
            >
              Cancel
            </button>
            <button
              onClick={handleAddEntry}
              disabled={!newEntry.trim()}
              className="px-3 py-1.5 text-sm bg-blue-600 text-white rounded hover:bg-blue-700 disabled:opacity-50"
            >
              Save Entry
            </button>
          </div>
        </div>
      )}

      {/* Journal entries */}
      <div className="space-y-4">
        {workspace.journal.length === 0 ? (
          <div className="text-center py-12 text-gray-500">
            <p className="mb-2">No journal entries yet</p>
            <p className="text-sm">Document your journey, insights, and pivots as you build</p>
          </div>
        ) : (
          workspace.journal
            .slice()
            .reverse()
            .map((entry) => (
              <div
                key={entry.id}
                className="border-l-4 border-blue-200 pl-4 py-3 hover:bg-gray-50 transition-colors"
              >
                <div className="flex justify-between items-start mb-2">
                  <span className="text-sm text-gray-500">
                    {format(new Date(entry.timestamp), 'MMM d, yyyy • h:mm a')}
                  </span>
                  {entry.linkedVersion && (
                    <span className="text-xs bg-gray-100 text-gray-600 px-2 py-1 rounded">
                      Version linked
                    </span>
                  )}
                </div>
                <p className="text-gray-800 whitespace-pre-wrap">{entry.content}</p>
              </div>
            ))
        )}
      </div>

      {/* Tips */}
      {workspace.journal.length === 0 && !isAdding && (
        <div className="mt-8 p-4 bg-yellow-50 rounded-lg border border-yellow-200">
          <h3 className="font-semibold text-yellow-800 mb-2">💡 Journal Tips</h3>
          <ul className="text-sm text-yellow-700 space-y-1">
            <li>• Document customer feedback and insights</li>
            <li>• Track why you're considering pivots</li>
            <li>• Note assumptions you're testing</li>
            <li>• Celebrate small wins and milestones</li>
          </ul>
        </div>
      )}
    </div>
  );
};