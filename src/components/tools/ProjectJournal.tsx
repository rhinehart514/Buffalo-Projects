import { useState, useRef, useEffect } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import { JournalEntry } from '../../types';
import { Button } from '../ui/Button';

interface ProjectJournalProps {
  projectCode: string;
  entries: JournalEntry[];
  onAddEntry: (content: string) => void;
  onUpdateEntry?: (id: string, content: string) => void;
  onDeleteEntry?: (id: string) => void;
  className?: string;
}

const ProjectJournal = ({
  projectCode,
  entries,
  onAddEntry,
  onUpdateEntry,
  onDeleteEntry,
  className = ''
}: ProjectJournalProps) => {
  const [isWriting, setIsWriting] = useState(false);
  const [newEntryContent, setNewEntryContent] = useState('');
  const [editingEntry, setEditingEntry] = useState<string | null>(null);
  const [editContent, setEditContent] = useState('');
  const textareaRef = useRef<HTMLTextAreaElement>(null);

  // Auto-focus when starting to write
  useEffect(() => {
    if (isWriting && textareaRef.current) {
      textareaRef.current.focus();
    }
  }, [isWriting]);

  const handleStartWriting = () => {
    setIsWriting(true);
    setNewEntryContent('');
  };

  const handleSaveEntry = () => {
    if (newEntryContent.trim()) {
      onAddEntry(newEntryContent.trim());
      setNewEntryContent('');
      setIsWriting(false);
    }
  };

  const handleCancelEntry = () => {
    setNewEntryContent('');
    setIsWriting(false);
  };

  const handleEditEntry = (entry: JournalEntry) => {
    setEditingEntry(entry.id);
    setEditContent(entry.content);
  };

  const handleSaveEdit = () => {
    if (editingEntry && onUpdateEntry && editContent.trim()) {
      onUpdateEntry(editingEntry, editContent.trim());
      setEditingEntry(null);
      setEditContent('');
    }
  };

  const handleCancelEdit = () => {
    setEditingEntry(null);
    setEditContent('');
  };

  const autoResize = (textarea: HTMLTextAreaElement) => {
    textarea.style.height = 'auto';
    textarea.style.height = Math.max(textarea.scrollHeight, 120) + 'px';
  };

  const formatDate = (timestamp: string | undefined) => {
    if (!timestamp) {return 'Unknown';}
    const date = new Date(timestamp);
    const now = new Date();
    const diffInHours = Math.floor((now.getTime() - date.getTime()) / (1000 * 60 * 60));
    
    if (diffInHours < 1) {
      return 'Just now';
    } else if (diffInHours < 24) {
      return `${diffInHours} hours ago`;
    } else if (diffInHours < 48) {
      return 'Yesterday';
    } else {
      return date.toLocaleDateString('en-US', { 
        month: 'short', 
        day: 'numeric',
        year: date.getFullYear() !== now.getFullYear() ? 'numeric' : undefined
      });
    }
  };

  const exportJournal = () => {
    const exportData = {
      projectCode,
      entries: entries.map(entry => ({
        ...entry,
        formattedDate: new Date(entry.timestamp).toLocaleDateString()
      })),
      exportedAt: new Date().toISOString(),
      totalEntries: entries.length
    };
    
    const blob = new Blob([JSON.stringify(exportData, null, 2)], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `${projectCode}-journal.json`;
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
    URL.revokeObjectURL(url);
  };

  return (
    <div className={`relative ${className}`}>
      {/* Journal Header */}
      <motion.div 
        className="flex items-center justify-between mb-6"
        initial={{ opacity: 0, y: -10 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ duration: 0.3 }}
      >
        <div>
          <h1 className="text-2xl font-bold text-white mb-1">Project Journal</h1>
          <div className="flex items-center space-x-4 text-sm text-[#a3a3a3]">
            <div className="flex items-center space-x-2">
              <div className="w-3 h-3 bg-[#10b981] rounded-full"></div>
              <span>{entries.length} entries</span>
            </div>
            {entries.length > 0 && entries[entries.length - 1] && (
              <>
                <div className="w-1 h-4 bg-[#262626] rounded-full"></div>
                <div>Last entry: {formatDate(entries[entries.length - 1].timestamp)}</div>
              </>
            )}
          </div>
        </div>

        <div className="flex items-center space-x-3">
          {entries.length > 0 && (
            <motion.button
              onClick={exportJournal}
              className="px-4 py-2 bg-[#262626] text-[#a3a3a3] rounded-lg hover:bg-[#404040] hover:text-white transition-colors text-sm font-medium"
              whileHover={{ scale: 1.02 }}
              whileTap={{ scale: 0.98 }}
            >
              <svg className="w-4 h-4 mr-2 inline" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 10v6m0 0l-3-3m3 3l3-3m2 8H7a2 2 0 01-2-2V5a2 2 0 012-2h5.586a1 1 0 01.707.293l5.414 5.414a1 1 0 01.293.707V19a2 2 0 01-2 2z" />
              </svg>
              Export
            </motion.button>
          )}

          {!isWriting && (
            <motion.button
              onClick={handleStartWriting}
              className="px-4 py-2 bg-[#0070f3] text-white rounded-lg hover:bg-[#0051a5] transition-colors text-sm font-medium"
              whileHover={{ scale: 1.02 }}
              whileTap={{ scale: 0.98 }}
            >
              <svg className="w-4 h-4 mr-2 inline" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 4v16m8-8H4" />
              </svg>
              New Entry
            </motion.button>
          )}
        </div>
      </motion.div>

      {/* New Entry Form */}
      <AnimatePresence>
        {isWriting && (
          <motion.div
            initial={{ opacity: 0, height: 0 }}
            animate={{ opacity: 1, height: 'auto' }}
            exit={{ opacity: 0, height: 0 }}
            className="mb-6 overflow-hidden"
          >
            <div className="bg-[#111111] border-2 border-[#0070f3]/30 rounded-lg p-6">
              <div className="mb-4">
                <div className="flex items-center space-x-2 mb-3">
                  <div className="w-8 h-8 bg-[#0070f3] rounded-lg flex items-center justify-center">
                    <svg className="w-4 h-4 text-white" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                      <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M15.232 5.232l3.536 3.536m-2.036-5.036a2.5 2.5 0 113.536 3.536L6.5 21.036H3v-3.572L16.732 3.732z" />
                    </svg>
                  </div>
                  <div>
                    <h3 className="text-sm font-medium text-white">New Journal Entry</h3>
                    <p className="text-xs text-[#737373]">
                      {new Date().toLocaleDateString('en-US', { 
                        weekday: 'long', 
                        year: 'numeric', 
                        month: 'long', 
                        day: 'numeric' 
                      })}
                    </p>
                  </div>
                </div>
                
                <textarea
                  ref={textareaRef}
                  value={newEntryContent}
                  onChange={(e) => {
                    setNewEntryContent(e.target.value);
                    autoResize(e.target);
                  }}
                  onKeyDown={(e) => {
                    if (e.key === 'Enter' && (e.metaKey || e.ctrlKey)) {
                      handleSaveEntry();
                    }
                    if (e.key === 'Escape') {
                      handleCancelEntry();
                    }
                  }}
                  placeholder="What&apos;s on your mind about this project? Document your thoughts, decisions, challenges, or breakthroughs..."
                  className="w-full bg-transparent text-white placeholder-[#737373] resize-none outline-none min-h-[120px] text-sm leading-relaxed"
                />
              </div>
              
              <div className="flex items-center justify-between">
                <div className="text-xs text-[#737373]">
                  Press ⌘+Enter to save, Esc to cancel
                </div>
                <div className="flex space-x-3">
                  <Button
                    variant="ghost"
                    size="sm"
                    onClick={handleCancelEntry}
                  >
                    Cancel
                  </Button>
                  <Button
                    variant="primary"
                    size="sm"
                    onClick={handleSaveEntry}
                    disabled={!newEntryContent.trim()}
                  >
                    Save Entry
                  </Button>
                </div>
              </div>
            </div>
          </motion.div>
        )}
      </AnimatePresence>

      {/* Journal Entries */}
      <div className="space-y-4">
        {entries.length === 0 && !isWriting ? (
          <motion.div
            initial={{ opacity: 0, y: 20 }}
            animate={{ opacity: 1, y: 0 }}
            className="text-center py-12"
          >
            <div className="w-16 h-16 bg-[#10b981]/10 rounded-lg flex items-center justify-center mx-auto mb-4">
              <svg className="w-8 h-8 text-[#10b981]" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 6.253v13m0-13C10.832 5.477 9.246 5 7.5 5S4.168 5.477 3 6.253v13C4.168 18.477 5.754 18 7.5 18s3.332.477 4.5 1.253m0-13C13.168 5.477 14.754 5 16.5 5c1.746 0 3.332.477 4.5 1.253v13C19.832 18.477 18.246 18 16.5 18c-1.746 0-3.332.477-4.5 1.253" />
              </svg>
            </div>
            <h3 className="text-lg font-medium text-white mb-2">Start Your Journey</h3>
            <p className="text-[#a3a3a3] mb-6 max-w-md mx-auto">
              Document your thoughts, decisions, and progress as you build. Your journal will become a valuable record of your entrepreneurial journey.
            </p>
            <Button variant="primary" onClick={handleStartWriting}>
              Write Your First Entry
            </Button>
          </motion.div>
        ) : (
          <div className="space-y-4">
            {entries.slice().reverse().map((entry, index) => (
              <motion.div
                key={entry.id}
                initial={{ opacity: 0, y: 10 }}
                animate={{ opacity: 1, y: 0 }}
                transition={{ delay: index * 0.05 }}
                className="bg-[#111111] border border-[#262626] rounded-lg p-6 hover:border-[#404040] transition-colors group"
              >
                <div className="flex items-start justify-between mb-3">
                  <div className="flex items-center space-x-3">
                    <div className="w-2 h-2 bg-[#10b981] rounded-full"></div>
                    <div className="text-xs text-[#737373]">
                      {formatDate(entry.timestamp)}
                    </div>
                    <div className="text-xs text-[#565656]">
                      {new Date(entry.timestamp).toLocaleTimeString('en-US', {
                        hour: 'numeric',
                        minute: '2-digit'
                      })}
                    </div>
                  </div>
                  
                  <div className="flex items-center space-x-2 opacity-0 group-hover:opacity-100 transition-opacity">
                    {onUpdateEntry && (
                      <button
                        onClick={() => handleEditEntry(entry)}
                        className="p-1 text-[#737373] hover:text-white rounded"
                      >
                        <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                          <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M15.232 5.232l3.536 3.536m-2.036-5.036a2.5 2.5 0 113.536 3.536L6.5 21.036H3v-3.572L16.732 3.732z" />
                        </svg>
                      </button>
                    )}
                    {onDeleteEntry && (
                      <button
                        onClick={() => onDeleteEntry(entry.id)}
                        className="p-1 text-[#737373] hover:text-[#ef4444] rounded"
                      >
                        <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                          <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M19 7l-.867 12.142A2 2 0 0116.138 21H7.862a2 2 0 01-1.995-1.858L5 7m5 4v6m4-6v6m1-10V4a1 1 0 00-1-1h-4a1 1 0 00-1 1v3M4 7h16" />
                        </svg>
                      </button>
                    )}
                  </div>
                </div>
                
                {editingEntry === entry.id ? (
                  <div className="space-y-3">
                    <textarea
                      value={editContent}
                      onChange={(e) => setEditContent(e.target.value)}
                      className="w-full bg-[#262626] text-white border border-[#404040] rounded-lg p-3 resize-none outline-none min-h-[100px] text-sm"
                      autoFocus
                    />
                    <div className="flex space-x-2">
                      <Button variant="primary" size="sm" onClick={handleSaveEdit}>
                        Save
                      </Button>
                      <Button variant="ghost" size="sm" onClick={handleCancelEdit}>
                        Cancel
                      </Button>
                    </div>
                  </div>
                ) : (
                  <div className="text-white text-sm leading-relaxed whitespace-pre-wrap">
                    {entry.content}
                  </div>
                )}
                
                {entry.linkedVersion && (
                  <div className="mt-4 pt-3 border-t border-[#262626]">
                    <div className="text-xs text-[#737373]">
                      📎 Linked to version: {entry.linkedVersion}
                    </div>
                  </div>
                )}
              </motion.div>
            ))}
          </div>
        )}
      </div>
    </div>
  );
};

export default ProjectJournal;