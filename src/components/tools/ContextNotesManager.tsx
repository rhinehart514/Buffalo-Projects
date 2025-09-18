import { useState } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import { ContextNote } from '../../types';
import { Button } from '../ui/Button';

interface ContextNotesManagerProps {
  projectCode: string;
  notes: ContextNote[];
  onNotesChange: (notes: ContextNote[]) => void;
  className?: string;
}

const ContextNotesManager = ({ projectCode: _projectCode, notes, onNotesChange, className = '' }: ContextNotesManagerProps) => {
  const [showAddForm, setShowAddForm] = useState(false);
  const [newNote, setNewNote] = useState({
    title: '',
    content: '',
    category: 'general' as ContextNote['category']
  });
  const [expandedNote, setExpandedNote] = useState<string | null>(null);

  const categoryOptions: { value: ContextNote['category']; label: string; emoji: string }[] = [
    { value: 'research', label: 'Research', emoji: '📊' },
    { value: 'insight', label: 'Insight', emoji: '💡' },
    { value: 'competitor', label: 'Competitor', emoji: '🏢' },
    { value: 'customer', label: 'Customer', emoji: '👥' },
    { value: 'strategy', label: 'Strategy', emoji: '🎯' },
    { value: 'general', label: 'General', emoji: '📝' }
  ];

  const generateId = () => {
    return 'note_' + Date.now().toString(36) + Math.random().toString(36).substr(2, 5);
  };

  const handleAddNote = () => {
    if (!newNote.title.trim() || !newNote.content.trim()) {return;}

    const note: ContextNote = {
      id: generateId(),
      title: newNote.title.trim(),
      content: newNote.content.trim(),
      category: newNote.category,
      createdAt: new Date().toISOString(),
      tags: extractTags(newNote.content)
    };

    const updatedNotes = [...notes, note];
    onNotesChange(updatedNotes);

    // Reset form
    setNewNote({ title: '', content: '', category: 'general' });
    setShowAddForm(false);
  };

  const handleDeleteNote = (noteId: string) => {
    const updatedNotes = notes.filter(note => note.id !== noteId);
    onNotesChange(updatedNotes);
  };

  const extractTags = (content: string): string[] => {
    const text = content.toLowerCase();
    const tags: string[] = [];

    // Auto-extract relevant tags
    if (/\b(market|size|growth|trend)\b/.test(text)) {tags.push('market-analysis');}
    if (/\b(competitor|competition|rival)\b/.test(text)) {tags.push('competitive');}
    if (/\b(customer|user|segment|persona)\b/.test(text)) {tags.push('customer-focused');}
    if (/\b(revenue|pricing|cost|financial)\b/.test(text)) {tags.push('financial');}
    if (/\b(product|feature|technology)\b/.test(text)) {tags.push('product');}
    if (/\b(marketing|channel|promotion)\b/.test(text)) {tags.push('marketing');}
    if (/\b(risk|challenge|opportunity)\b/.test(text)) {tags.push('strategic');}

    return tags.length > 0 ? tags : ['general'];
  };

  const getCategoryIcon = (category: ContextNote['category']) => {
    return categoryOptions.find(opt => opt.value === category)?.emoji || '📝';
  };

  return (
    <div className={`bg-[#111111] border border-[#262626] rounded-lg p-6 ${className}`}>
      <div className="flex items-center justify-between mb-6">
        <div>
          <h3 className="text-lg font-semibold text-white mb-1">Context Notes</h3>
          <p className="text-sm text-[#737373]">
            Quick notes and insights to enhance AI context
          </p>
        </div>
        <Button
          variant="primary"
          onClick={() => setShowAddForm(true)}
          className="text-sm"
        >
          + Add Note
        </Button>
      </div>

      {/* Add Note Form */}
      <AnimatePresence>
        {showAddForm && (
          <motion.div
            initial={{ opacity: 0, height: 0 }}
            animate={{ opacity: 1, height: 'auto' }}
            exit={{ opacity: 0, height: 0 }}
            className="mb-6 p-4 bg-[#262626] rounded-lg"
          >
            <div className="space-y-4">
              <div>
                <label className="block text-sm font-medium text-white mb-2">
                  Title
                </label>
                <input
                  type="text"
                  value={newNote.title}
                  onChange={(e) => setNewNote(prev => ({ ...prev, title: e.target.value }))}
                  className="w-full px-3 py-2 bg-[#111111] border border-[#404040] text-white rounded-lg focus:border-[#0070f3] focus:outline-none transition-colors"
                  placeholder="Key insight or research finding..."
                />
              </div>

              <div>
                <label className="block text-sm font-medium text-white mb-2">
                  Category
                </label>
                <select
                  value={newNote.category}
                  onChange={(e) => setNewNote(prev => ({ ...prev, category: e.target.value as ContextNote['category'] }))}
                  className="w-full px-3 py-2 bg-[#111111] border border-[#404040] text-white rounded-lg focus:border-[#0070f3] focus:outline-none transition-colors"
                >
                  {categoryOptions.map(option => (
                    <option key={option.value} value={option.value}>
                      {option.emoji} {option.label}
                    </option>
                  ))}
                </select>
              </div>

              <div>
                <label className="block text-sm font-medium text-white mb-2">
                  Content
                </label>
                <textarea
                  value={newNote.content}
                  onChange={(e) => setNewNote(prev => ({ ...prev, content: e.target.value }))}
                  className="w-full px-3 py-2 bg-[#111111] border border-[#404040] text-white rounded-lg focus:border-[#0070f3] focus:outline-none transition-colors resize-none"
                  rows={4}
                  placeholder="Detailed information, insights, or research findings that will help AI provide better suggestions..."
                />
              </div>

              <div className="flex space-x-3">
                <Button
                  variant="outline"
                  onClick={() => setShowAddForm(false)}
                  className="flex-1"
                >
                  Cancel
                </Button>
                <Button
                  variant="primary"
                  onClick={handleAddNote}
                  disabled={!newNote.title.trim() || !newNote.content.trim()}
                  className="flex-1"
                >
                  Add Note
                </Button>
              </div>
            </div>
          </motion.div>
        )}
      </AnimatePresence>

      {/* Notes List */}
      <div className="space-y-3">
        <AnimatePresence>
          {notes.map((note) => (
            <motion.div
              key={note.id}
              initial={{ opacity: 0, y: 10 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: -10 }}
              className="bg-[#262626] rounded-lg p-4"
            >
              <div className="flex items-center justify-between">
                <div className="flex items-center space-x-3 flex-1 min-w-0">
                  <div className="text-lg flex-shrink-0">
                    {getCategoryIcon(note.category)}
                  </div>
                  <div className="flex-1 min-w-0">
                    <div className="font-medium text-white truncate">{note.title}</div>
                    <div className="flex items-center space-x-3 text-xs text-[#737373]">
                      <span>{new Date(note.createdAt).toLocaleDateString()}</span>
                      <span>•</span>
                      <span className="capitalize">{note.category}</span>
                      {note.tags && note.tags.length > 0 && (
                        <>
                          <span>•</span>
                          <span className="text-[#0070f3]">{note.tags[0]}</span>
                          {note.tags.length > 1 && <span>+{note.tags.length - 1}</span>}
                        </>
                      )}
                    </div>
                  </div>
                </div>
                
                <div className="flex items-center space-x-2 flex-shrink-0">
                  <button
                    onClick={() => setExpandedNote(expandedNote === note.id ? null : note.id)}
                    className="p-2 text-[#737373] hover:text-white hover:bg-[#404040] rounded transition-colors"
                    title="View content"
                  >
                    <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                      <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d={expandedNote === note.id ? "M5 15l7-7 7 7" : "M19 9l-7 7-7-7"} />
                    </svg>
                  </button>
                  <button
                    onClick={() => handleDeleteNote(note.id)}
                    className="p-2 text-[#737373] hover:text-[#ee0a24] hover:bg-[#ee0a24]/10 rounded transition-colors"
                    title="Delete note"
                  >
                    <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                      <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M19 7l-.867 12.142A2 2 0 0116.138 21H7.862a2 2 0 01-1.995-1.858L5 7m5 4v6m4-6v6m1-10V4a1 1 0 00-1-1h-4a1 1 0 00-1 1v3M4 7h16" />
                    </svg>
                  </button>
                </div>
              </div>

              {/* Expanded Content */}
              <AnimatePresence>
                {expandedNote === note.id && (
                  <motion.div
                    initial={{ opacity: 0, height: 0 }}
                    animate={{ opacity: 1, height: 'auto' }}
                    exit={{ opacity: 0, height: 0 }}
                    className="mt-4 pt-4 border-t border-[#404040]"
                  >
                    <div className="text-sm text-[#a3a3a3] whitespace-pre-wrap">
                      {note.content}
                    </div>
                    
                    {note.tags && note.tags.length > 0 && (
                      <div className="mt-3">
                        <div className="text-sm font-medium text-white mb-1">Tags:</div>
                        <div className="flex flex-wrap gap-1">
                          {note.tags.map((tag) => (
                            <span
                              key={tag}
                              className="px-2 py-1 text-xs bg-[#0070f3]/10 text-[#0070f3] rounded"
                            >
                              {tag}
                            </span>
                          ))}
                        </div>
                      </div>
                    )}
                  </motion.div>
                )}
              </AnimatePresence>
            </motion.div>
          ))}
        </AnimatePresence>

        {notes.length === 0 && !showAddForm && (
          <div className="text-center py-8 text-[#737373]">
            <div className="text-4xl mb-2">📝</div>
            <div className="text-sm">No context notes yet</div>
            <div className="text-xs mt-1">
              Add quick notes, insights, or research findings to enhance AI suggestions
            </div>
          </div>
        )}
      </div>

      {/* Context Benefits */}
      {notes.length > 0 && (
        <div className="mt-6 p-4 bg-[#0070f3]/5 border border-[#0070f3]/20 rounded-lg">
          <div className="flex items-start space-x-3">
            <div className="text-[#0070f3] mt-0.5">🧠</div>
            <div>
              <div className="text-sm font-medium text-white mb-1">AI Context Enhanced</div>
              <div className="text-xs text-[#a3a3a3]">
                Your notes provide additional context for AI suggestions across all tools, ensuring 
                more relevant and personalized guidance based on your specific insights and research.
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};

export default ContextNotesManager;