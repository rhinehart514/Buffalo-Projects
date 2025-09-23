import { useState, useCallback, useRef } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import { ProjectDocument, ContextNote } from '../../types';

interface DocumentHubProps {
  projectCode: string;
  documents: ProjectDocument[];
  contextNotes: ContextNote[];
  onDocumentsChange: (documents: ProjectDocument[]) => void;
  onNotesChange: (notes: ContextNote[]) => void;
}

const DocumentHub: React.FC<DocumentHubProps> = ({
  projectCode: _projectCode,
  documents = [],
  contextNotes = [],
  onDocumentsChange,
  onNotesChange
}) => {
  const [activeTab, setActiveTab] = useState<'documents' | 'notes'>('documents');
  const [searchQuery, setSearchQuery] = useState('');
  const [selectedCategory, setSelectedCategory] = useState<string>('all');
  const [dragActive, setDragActive] = useState(false);
  const [uploadProgress, setUploadProgress] = useState<number>(0);
  const [_selectedDoc, __setSelectedDoc] = useState<ProjectDocument | null>(null);
  const [isAddingNote, setIsAddingNote] = useState(false);
  const [viewMode, setViewMode] = useState<'grid' | 'list'>('grid');
  const fileInputRef = useRef<HTMLInputElement>(null);

  // Categories for documents
  const documentCategories = [
    { id: 'all', name: 'All Files', icon: '📁', color: 'gray' },
    { id: 'research', name: 'Research', icon: '🔬', color: 'blue' },
    { id: 'business', name: 'Business', icon: '💼', color: 'purple' },
    { id: 'financial', name: 'Financial', icon: '💰', color: 'green' },
    { id: 'legal', name: 'Legal', icon: '⚖️', color: 'red' },
    { id: 'design', name: 'Design', icon: '🎨', color: 'pink' },
    { id: 'technical', name: 'Technical', icon: '🔧', color: 'indigo' },
    { id: 'marketing', name: 'Marketing', icon: '📢', color: 'yellow' }
  ];

  // Note categories
  const noteCategories = [
    { id: 'all', name: 'All Notes', icon: '📝', color: 'gray' },
    { id: 'strategy', name: 'Strategy', icon: '🎯', color: 'blue' },
    { id: 'customer', name: 'Customer', icon: '👥', color: 'green' },
    { id: 'competitor', name: 'Competitor', icon: '⚔️', color: 'red' },
    { id: 'insight', name: 'Insights', icon: '💡', color: 'yellow' },
    { id: 'todo', name: 'To-Do', icon: '✅', color: 'purple' }
  ];

  // File type icons
  const getFileIcon = (type: string) => {
    const icons: Record<string, string> = {
      'pdf': '📄',
      'doc': '📝',
      'docx': '📝',
      'xls': '📊',
      'xlsx': '📊',
      'ppt': '📊',
      'pptx': '📊',
      'txt': '📃',
      'md': '📑',
      'jpg': '🖼️',
      'jpeg': '🖼️',
      'png': '🖼️',
      'gif': '🖼️',
      'mp4': '🎥',
      'mov': '🎥',
      'zip': '🗜️',
      'default': '📎'
    };
    return icons[type.toLowerCase()] || icons.default;
  };

  // Handle drag events
  const handleDrag = useCallback((e: React.DragEvent) => {
    e.preventDefault();
    e.stopPropagation();
  }, []);

  const handleDragIn = useCallback((e: React.DragEvent) => {
    e.preventDefault();
    e.stopPropagation();
    setDragActive(true);
  }, []);

  const handleDragOut = useCallback((e: React.DragEvent) => {
    e.preventDefault();
    e.stopPropagation();
    setDragActive(false);
  }, []);

  const handleDrop = useCallback((e: React.DragEvent) => {
    e.preventDefault();
    e.stopPropagation();
    setDragActive(false);

    const files = Array.from(e.dataTransfer.files);
    handleFileUpload(files);
  }, []);

  // Handle file upload
  const handleFileUpload = (files: File[]) => {
    files.forEach((file) => {
      const reader = new FileReader();
      reader.onloadstart = () => setUploadProgress(0);
      reader.onprogress = (e) => {
        if (e.lengthComputable) {
          setUploadProgress((e.loaded / e.total) * 100);
        }
      };
      reader.onload = () => {
        const fileExt = file.name.split('.').pop()?.toLowerCase() || '';
        const documentType: ProjectDocument['type'] =
          ['pdf', 'txt', 'md', 'doc'].includes(fileExt)
            ? fileExt as ProjectDocument['type']
            : 'txt'; // Default to txt for unknown types

        const newDoc: ProjectDocument = {
          id: `doc_${Date.now()}_${Math.random().toString(36).substr(2, 9)}`,
          name: file.name,
          type: documentType,
          content: reader.result as string,
          uploadedAt: new Date().toISOString(),
          size: file.size,
          tags: []
        };
        onDocumentsChange([...documents, newDoc]);
        setUploadProgress(0);
      };
      reader.readAsDataURL(file);
    });
  };

  // Add new context note
  const handleAddNote = (note: Partial<ContextNote>) => {
    const newNote: ContextNote = {
      id: `note_${Date.now()}`,
      title: note.title || 'New Note',
      content: note.content || '',
      category: note.category || 'insight',
      createdAt: new Date().toISOString(),
      tags: note.tags || []
    };
    onNotesChange([...contextNotes, newNote]);
    setIsAddingNote(false);
  };

  // Filter documents/notes based on search and category
  const filteredDocuments = documents.filter(doc => {
    const matchesSearch = doc.name.toLowerCase().includes(searchQuery.toLowerCase()) ||
                         doc.tags?.some(tag => tag.toLowerCase().includes(searchQuery.toLowerCase()));
    const matchesCategory = selectedCategory === 'all' || doc.type === selectedCategory;
    return matchesSearch && matchesCategory;
  });

  const filteredNotes = contextNotes.filter(note => {
    const matchesSearch = note.title.toLowerCase().includes(searchQuery.toLowerCase()) ||
                         note.content.toLowerCase().includes(searchQuery.toLowerCase()) ||
                         note.tags?.some(tag => tag.toLowerCase().includes(searchQuery.toLowerCase()));
    const matchesCategory = selectedCategory === 'all' || note.category === selectedCategory;
    return matchesSearch && matchesCategory;
  });

  // Format file size
  const formatFileSize = (bytes: number) => {
    if (bytes < 1024) {return bytes + ' B';}
    if (bytes < 1024 * 1024) {return (bytes / 1024).toFixed(1) + ' KB';}
    return (bytes / (1024 * 1024)).toFixed(1) + ' MB';
  };

  return (
    <div className="space-y-6">
      {/* Header */}
      <motion.div
        initial={{ opacity: 0, y: -20 }}
        animate={{ opacity: 1, y: 0 }}
        className="bg-gradient-to-r from-gray-900 to-gray-800 rounded-xl p-6 border border-gray-700"
      >
        <div className="flex flex-col lg:flex-row lg:items-center lg:justify-between gap-4">
          <div>
            <h1 className="text-2xl font-bold text-white flex items-center gap-3">
              <span className="text-3xl">📚</span>
              Knowledge Hub
            </h1>
            <p className="text-gray-400 mt-1">
              Organize your research, documents, and insights in one place
            </p>
          </div>

          <div className="flex items-center gap-3">
            {/* View Mode Toggle */}
            <div className="flex bg-gray-800 rounded-lg p-1">
              <button
                onClick={() => setViewMode('grid')}
                className={`p-2 rounded transition-colors ${
                  viewMode === 'grid' ? 'bg-gray-700 text-white' : 'text-gray-400 hover:text-white'
                }`}
              >
                <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2}
                    d="M4 6a2 2 0 012-2h2a2 2 0 012 2v2a2 2 0 01-2 2H6a2 2 0 01-2-2V6zM14 6a2 2 0 012-2h2a2 2 0 012 2v2a2 2 0 01-2 2h-2a2 2 0 01-2-2V6zM4 16a2 2 0 012-2h2a2 2 0 012 2v2a2 2 0 01-2 2H6a2 2 0 01-2-2v-2zM14 16a2 2 0 012-2h2a2 2 0 012 2v2a2 2 0 01-2 2h-2a2 2 0 01-2-2v-2z" />
                </svg>
              </button>
              <button
                onClick={() => setViewMode('list')}
                className={`p-2 rounded transition-colors ${
                  viewMode === 'list' ? 'bg-gray-700 text-white' : 'text-gray-400 hover:text-white'
                }`}
              >
                <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2}
                    d="M4 6h16M4 12h16M4 18h16" />
                </svg>
              </button>
            </div>

            {/* Upload Button */}
            <button
              onClick={() => fileInputRef.current?.click()}
              className="px-4 py-2 bg-blue-600 hover:bg-blue-700 text-white rounded-lg transition-colors flex items-center gap-2"
            >
              <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2}
                  d="M7 16a4 4 0 01-.88-7.903A5 5 0 1115.9 6L16 6a5 5 0 011 9.9M15 13l-3-3m0 0l-3 3m3-3v12" />
              </svg>
              Upload
            </button>
            <input
              ref={fileInputRef}
              type="file"
              multiple
              onChange={(e) => {
                const files = Array.from(e.target.files || []);
                handleFileUpload(files);
              }}
              className="hidden"
            />
          </div>
        </div>

        {/* Stats */}
        <div className="flex gap-6 mt-4 text-sm">
          <div className="flex items-center gap-2">
            <span className="text-gray-500">Documents:</span>
            <span className="text-white font-medium">{documents.length}</span>
          </div>
          <div className="flex items-center gap-2">
            <span className="text-gray-500">Notes:</span>
            <span className="text-white font-medium">{contextNotes.length}</span>
          </div>
          <div className="flex items-center gap-2">
            <span className="text-gray-500">Total Size:</span>
            <span className="text-white font-medium">
              {formatFileSize(documents.reduce((acc, doc) => acc + (doc.size || 0), 0))}
            </span>
          </div>
        </div>
      </motion.div>

      {/* Tabs */}
      <div className="flex gap-2 border-b border-gray-800">
        <button
          onClick={() => {
            setActiveTab('documents');
            setSelectedCategory('all');
          }}
          className={`px-4 py-2 font-medium transition-colors border-b-2 ${
            activeTab === 'documents'
              ? 'text-blue-400 border-blue-400'
              : 'text-gray-400 border-transparent hover:text-white'
          }`}
        >
          📄 Documents ({documents.length})
        </button>
        <button
          onClick={() => {
            setActiveTab('notes');
            setSelectedCategory('all');
          }}
          className={`px-4 py-2 font-medium transition-colors border-b-2 ${
            activeTab === 'notes'
              ? 'text-blue-400 border-blue-400'
              : 'text-gray-400 border-transparent hover:text-white'
          }`}
        >
          📝 Context Notes ({contextNotes.length})
        </button>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-4 gap-6">
        {/* Sidebar - Categories & Search */}
        <div className="lg:col-span-1 space-y-4">
          {/* Search */}
          <div className="relative">
            <input
              type="text"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder={`Search ${activeTab}...`}
              className="w-full px-4 py-2 pl-10 bg-gray-900/50 border border-gray-700 rounded-lg text-white placeholder-gray-500 focus:border-blue-500 focus:outline-none"
            />
            <svg className="w-5 h-5 text-gray-500 absolute left-3 top-2.5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2}
                d="M21 21l-6-6m2-5a7 7 0 11-14 0 7 7 0 0114 0z" />
            </svg>
          </div>

          {/* Categories */}
          <div className="bg-gray-900/50 rounded-lg p-4 border border-gray-800">
            <h3 className="text-sm font-medium text-white mb-3">Categories</h3>
            <div className="space-y-1">
              {(activeTab === 'documents' ? documentCategories : noteCategories).map((category) => (
                <button
                  key={category.id}
                  onClick={() => setSelectedCategory(category.id)}
                  className={`w-full text-left px-3 py-2 rounded-lg transition-colors flex items-center gap-2 ${
                    selectedCategory === category.id
                      ? 'bg-blue-600/20 text-blue-400 border border-blue-600/30'
                      : 'text-gray-400 hover:text-white hover:bg-gray-800'
                  }`}
                >
                  <span>{category.icon}</span>
                  <span className="text-sm">{category.name}</span>
                  <span className="ml-auto text-xs text-gray-600">
                    {activeTab === 'documents'
                      ? documents.filter(d => category.id === 'all' || d.type === category.id).length
                      : contextNotes.filter(n => category.id === 'all' || n.category === category.id).length}
                  </span>
                </button>
              ))}
            </div>
          </div>

          {/* Quick Actions */}
          {activeTab === 'notes' && (
            <button
              onClick={() => setIsAddingNote(true)}
              className="w-full px-4 py-2 bg-green-600 hover:bg-green-700 text-white rounded-lg transition-colors flex items-center justify-center gap-2"
            >
              <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 4v16m8-8H4" />
              </svg>
              Add Note
            </button>
          )}
        </div>

        {/* Main Content Area */}
        <div className="lg:col-span-3">
          {/* Drag & Drop Zone */}
          {activeTab === 'documents' && (
            <motion.div
              onDragEnter={handleDragIn}
              onDragLeave={handleDragOut}
              onDragOver={handleDrag}
              onDrop={handleDrop}
              className={`mb-6 p-8 border-2 border-dashed rounded-xl transition-all ${
                dragActive
                  ? 'border-blue-500 bg-blue-500/10'
                  : 'border-gray-700 bg-gray-900/30'
              }`}
              animate={{ scale: dragActive ? 1.02 : 1 }}
            >
              <div className="text-center">
                <svg className="w-12 h-12 mx-auto mb-3 text-gray-600" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2}
                    d="M7 16a4 4 0 01-.88-7.903A5 5 0 1115.9 6L16 6a5 5 0 011 9.9M15 13l-3-3m0 0l-3 3m3-3v12" />
                </svg>
                <p className="text-gray-400 mb-2">
                  Drag and drop files here, or click to browse
                </p>
                <p className="text-xs text-gray-600">
                  Supports PDF, DOC, XLS, PPT, images, and more
                </p>
              </div>

              {/* Upload Progress */}
              {uploadProgress > 0 && (
                <div className="mt-4">
                  <div className="h-2 bg-gray-700 rounded-full overflow-hidden">
                    <motion.div
                      className="h-full bg-gradient-to-r from-blue-500 to-purple-500"
                      initial={{ width: 0 }}
                      animate={{ width: `${uploadProgress}%` }}
                    />
                  </div>
                  <p className="text-xs text-gray-500 mt-1 text-center">
                    Uploading... {Math.round(uploadProgress)}%
                  </p>
                </div>
              )}
            </motion.div>
          )}

          {/* Documents Grid/List */}
          {activeTab === 'documents' && (
            <div className={viewMode === 'grid'
              ? 'grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4'
              : 'space-y-3'
            }>
              <AnimatePresence>
                {filteredDocuments.length > 0 ? (
                  filteredDocuments.map((doc) => (
                    <motion.div
                      key={doc.id}
                      initial={{ opacity: 0, scale: 0.9 }}
                      animate={{ opacity: 1, scale: 1 }}
                      exit={{ opacity: 0, scale: 0.9 }}
                      whileHover={{ scale: 1.02 }}
                      className={`bg-gray-900/50 border border-gray-800 rounded-lg overflow-hidden cursor-pointer hover:border-blue-600/50 transition-all ${
                        viewMode === 'list' ? 'flex items-center p-4' : 'p-4'
                      }`}
                      onClick={() => __setSelectedDoc(doc)}
                    >
                      {viewMode === 'grid' ? (
                        <>
                          <div className="flex items-center justify-between mb-3">
                            <span className="text-3xl">{getFileIcon(doc.type)}</span>
                            <span className="text-xs text-gray-500">{doc.type.toUpperCase()}</span>
                          </div>
                          <h3 className="text-sm font-medium text-white truncate mb-1">{doc.name}</h3>
                          <p className="text-xs text-gray-500 mb-3">
                            {formatFileSize(doc.size || 0)}
                          </p>
                          <div className="flex items-center justify-between">
                            <span className="text-xs text-gray-600">
                              {new Date(doc.uploadedAt).toLocaleDateString()}
                            </span>
                            <div className="flex gap-1">
                              {doc.tags?.slice(0, 2).map((tag, i) => (
                                <span key={i} className="px-2 py-0.5 bg-gray-800 text-gray-400 text-xs rounded">
                                  {tag}
                                </span>
                              ))}
                            </div>
                          </div>
                        </>
                      ) : (
                        <>
                          <span className="text-2xl mr-3">{getFileIcon(doc.type)}</span>
                          <div className="flex-1">
                            <h3 className="text-sm font-medium text-white">{doc.name}</h3>
                            <div className="flex items-center gap-3 mt-1 text-xs text-gray-500">
                              <span>{doc.type.toUpperCase()}</span>
                              <span>{formatFileSize(doc.size || 0)}</span>
                              <span>{new Date(doc.uploadedAt).toLocaleDateString()}</span>
                            </div>
                          </div>
                          <button
                            onClick={(e) => {
                              e.stopPropagation();
                              const filtered = documents.filter(d => d.id !== doc.id);
                              onDocumentsChange(filtered);
                            }}
                            className="p-2 hover:bg-gray-800 rounded-lg transition-colors"
                          >
                            <svg className="w-4 h-4 text-red-400" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2}
                                d="M19 7l-.867 12.142A2 2 0 0116.138 21H7.862a2 2 0 01-1.995-1.858L5 7m5 4v6m4-6v6m1-10V4a1 1 0 00-1-1h-4a1 1 0 00-1 1v3M4 7h16" />
                            </svg>
                          </button>
                        </>
                      )}
                    </motion.div>
                  ))
                ) : (
                  <div className="col-span-full text-center py-12">
                    <span className="text-5xl mb-3 block">📭</span>
                    <p className="text-gray-400">No documents yet</p>
                    <p className="text-sm text-gray-600 mt-1">Upload your first document to get started</p>
                  </div>
                )}
              </AnimatePresence>
            </div>
          )}

          {/* Notes Grid/List */}
          {activeTab === 'notes' && (
            <div className={viewMode === 'grid'
              ? 'grid grid-cols-1 md:grid-cols-2 gap-4'
              : 'space-y-3'
            }>
              <AnimatePresence>
                {filteredNotes.length > 0 ? (
                  filteredNotes.map((note) => (
                    <motion.div
                      key={note.id}
                      initial={{ opacity: 0, scale: 0.9 }}
                      animate={{ opacity: 1, scale: 1 }}
                      exit={{ opacity: 0, scale: 0.9 }}
                      className={`bg-gray-900/50 border border-gray-800 rounded-lg overflow-hidden hover:border-purple-600/50 transition-all ${
                        viewMode === 'list' ? 'p-4' : 'p-4'
                      }`}
                    >
                      <div className="flex items-start justify-between mb-2">
                        <h3 className="text-sm font-medium text-white">{note.title}</h3>
                        <span className="px-2 py-0.5 bg-purple-900/30 text-purple-400 text-xs rounded">
                          {note.category}
                        </span>
                      </div>
                      <p className="text-sm text-gray-400 line-clamp-3 mb-3">{note.content}</p>
                      <div className="flex items-center justify-between">
                        <span className="text-xs text-gray-600">
                          {new Date(note.createdAt).toLocaleDateString()}
                        </span>
                        <div className="flex gap-2">
                          <button
                            onClick={() => {
                              const filtered = contextNotes.filter(n => n.id !== note.id);
                              onNotesChange(filtered);
                            }}
                            className="text-xs text-red-400 hover:text-red-300"
                          >
                            Delete
                          </button>
                        </div>
                      </div>
                    </motion.div>
                  ))
                ) : (
                  <div className="col-span-full text-center py-12">
                    <span className="text-5xl mb-3 block">📝</span>
                    <p className="text-gray-400">No notes yet</p>
                    <button
                      onClick={() => setIsAddingNote(true)}
                      className="mt-3 text-sm text-blue-400 hover:text-blue-300"
                    >
                      Add your first note →
                    </button>
                  </div>
                )}
              </AnimatePresence>
            </div>
          )}
        </div>
      </div>

      {/* Add Note Modal */}
      <AnimatePresence>
        {isAddingNote && (
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            className="fixed inset-0 bg-black/50 z-50 flex items-center justify-center p-4"
            onClick={() => setIsAddingNote(false)}
          >
            <motion.div
              initial={{ scale: 0.9 }}
              animate={{ scale: 1 }}
              exit={{ scale: 0.9 }}
              className="bg-gray-900 rounded-xl p-6 max-w-lg w-full"
              onClick={(e) => e.stopPropagation()}
            >
              <h2 className="text-xl font-semibold text-white mb-4">Add Context Note</h2>
              <form
                onSubmit={(e) => {
                  e.preventDefault();
                  const formData = new FormData(e.currentTarget);
                  const categoryValue = formData.get('category') as string;
                  const validCategory = ['research', 'insight', 'competitor', 'customer', 'market', 'strategy', 'general', 'technical', 'feature'].includes(categoryValue)
                    ? categoryValue as ContextNote['category']
                    : 'general';

                  handleAddNote({
                    title: formData.get('title') as string,
                    content: formData.get('content') as string,
                    category: validCategory,
                    tags: (formData.get('tags') as string).split(',').map(t => t.trim()).filter(Boolean)
                  });
                }}
                className="space-y-4"
              >
                <input
                  name="title"
                  type="text"
                  placeholder="Note title"
                  required
                  className="w-full px-4 py-2 bg-gray-800 border border-gray-700 rounded-lg text-white placeholder-gray-500 focus:border-blue-500 focus:outline-none"
                />
                <textarea
                  name="content"
                  placeholder="Write your note..."
                  required
                  rows={4}
                  className="w-full px-4 py-2 bg-gray-800 border border-gray-700 rounded-lg text-white placeholder-gray-500 focus:border-blue-500 focus:outline-none resize-none"
                />
                <select
                  name="category"
                  className="w-full px-4 py-2 bg-gray-800 border border-gray-700 rounded-lg text-white focus:border-blue-500 focus:outline-none"
                >
                  {noteCategories.slice(1).map(cat => (
                    <option key={cat.id} value={cat.id}>{cat.name}</option>
                  ))}
                </select>
                <input
                  name="tags"
                  type="text"
                  placeholder="Tags (comma separated)"
                  className="w-full px-4 py-2 bg-gray-800 border border-gray-700 rounded-lg text-white placeholder-gray-500 focus:border-blue-500 focus:outline-none"
                />
                <div className="flex gap-3">
                  <button
                    type="button"
                    onClick={() => setIsAddingNote(false)}
                    className="flex-1 px-4 py-2 bg-gray-800 hover:bg-gray-700 text-white rounded-lg transition-colors"
                  >
                    Cancel
                  </button>
                  <button
                    type="submit"
                    className="flex-1 px-4 py-2 bg-blue-600 hover:bg-blue-700 text-white rounded-lg transition-colors"
                  >
                    Add Note
                  </button>
                </div>
              </form>
            </motion.div>
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
};

export default DocumentHub;