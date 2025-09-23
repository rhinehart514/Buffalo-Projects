import React, { useState, useRef } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import { ProjectDocument, IframeEmbed, Workspace } from '../../types';
import documentService from '../../services/documentService';
import IframeService from '../../services/iframeService';
import { logger } from '../../utils/logger';

interface DocumentManagerMobileProps {
  projectCode: string;
  workspace: Workspace;
  onDocumentsChange: (documents: ProjectDocument[]) => void;
  onEmbedsChange: (embeds: IframeEmbed[]) => void;
}

const DocumentManagerMobile: React.FC<DocumentManagerMobileProps> = ({
  projectCode,
  workspace,
  onDocumentsChange,
  onEmbedsChange
}) => {
  const [activeView, setActiveView] = useState<'documents' | 'embeds'>('documents');
  const [selectedDoc, setSelectedDoc] = useState<ProjectDocument | null>(null);
  const [selectedEmbed, setSelectedEmbed] = useState<IframeEmbed | null>(null);
  const [isUploading, setIsUploading] = useState(false);
  const [uploadProgress, setUploadProgress] = useState(0);
  const [showEmbedInput, setShowEmbedInput] = useState(false);
  const [embedUrl, setEmbedUrl] = useState('');
  const [embedError, setEmbedError] = useState('');
  const fileInputRef = useRef<HTMLInputElement>(null);

  const documents = workspace.documents || [];
  const embeds = workspace.iframeEmbeds || [];

  const handleFileUpload = async (event: React.ChangeEvent<HTMLInputElement>) => {
    const file = event.target.files?.[0];
    if (!file) {return;}

    setIsUploading(true);
    setUploadProgress(0);

    try {
      // Simulate upload progress
      const progressInterval = setInterval(() => {
        setUploadProgress(prev => Math.min(prev + 10, 90));
      }, 100);

      const newDoc = await documentService.uploadDocument(file, projectCode);

      clearInterval(progressInterval);
      setUploadProgress(100);

      const updatedDocs = [...documents, newDoc];
      onDocumentsChange(updatedDocs);

      // Reset after success
      setTimeout(() => {
        setIsUploading(false);
        setUploadProgress(0);
      }, 500);
    } catch (error) {
      logger.error('Upload failed:', error);
      setIsUploading(false);
      setUploadProgress(0);
    }

    // Reset input
    if (fileInputRef.current) {
      fileInputRef.current.value = '';
    }
  };

  const handleAddEmbed = () => {
    setEmbedError('');
    setEmbedUrl('');
    setShowEmbedInput(true);
  };

  const handleSubmitEmbed = async () => {
    if (!embedUrl.trim()) {
      setEmbedError('Please enter a URL');
      return;
    }

    try {
      const embedInfo = IframeService.parseEmbedUrl(embedUrl);
      if (!embedInfo) {
        setEmbedError('Unsupported URL. Please use Figma, Framer, CodePen, or YouTube links.');
        return;
      }

      const newEmbed: IframeEmbed = {
        id: Date.now().toString(),
        url: embedUrl,
        title: embedInfo.title || 'Untitled Embed',
        type: embedInfo.type,
        addedAt: new Date().toISOString()
      };

      const updatedEmbeds = [...embeds, newEmbed];
      onEmbedsChange(updatedEmbeds);

      // Reset and close
      setShowEmbedInput(false);
      setEmbedUrl('');
      setEmbedError('');
    } catch (error) {
      logger.error('Failed to add embed:', error);
      setEmbedError('Failed to add embed. Please check the URL and try again.');
    }
  };

  const handleDeleteDocument = (docId: string) => {
    const updatedDocs = documents.filter(doc => doc.id !== docId);
    onDocumentsChange(updatedDocs);
    setSelectedDoc(null);
  };

  const handleDeleteEmbed = (embedId: string) => {
    const updatedEmbeds = embeds.filter(embed => embed.id !== embedId);
    onEmbedsChange(updatedEmbeds);
    setSelectedEmbed(null);
  };

  const getFileIcon = (type: string) => {
    switch (type) {
      case 'application/pdf':
        return '📄';
      case 'application/vnd.openxmlformats-officedocument.wordprocessingml.document':
        return '📝';
      case 'text/plain':
        return '📃';
      case 'text/markdown':
        return '📑';
      default:
        return '📎';
    }
  };

  const getEmbedIcon = (type: string) => {
    switch (type) {
      case 'figma':
        return '🎨';
      case 'framer':
        return '🖼️';
      case 'codepen':
        return '💻';
      case 'youtube':
        return '📺';
      default:
        return '🔗';
    }
  };

  return (
    <div className="h-screen bg-gray-50 flex flex-col">
      {/* Header */}
      <div className="bg-white border-b px-4 py-3">
        <h1 className="font-semibold text-gray-800 mb-2">Document Manager</h1>

        {/* View Toggle */}
        <div className="flex gap-1 bg-gray-100 rounded-lg p-1">
          <button
            onClick={() => setActiveView('documents')}
            className={`
              flex-1 px-3 py-1 rounded text-sm font-medium transition-all
              ${activeView === 'documents'
                ? 'bg-white text-gray-800 shadow-sm'
                : 'text-gray-500'
              }
            `}
          >
            Documents ({documents.length})
          </button>
          <button
            onClick={() => setActiveView('embeds')}
            className={`
              flex-1 px-3 py-1 rounded text-sm font-medium transition-all
              ${activeView === 'embeds'
                ? 'bg-white text-gray-800 shadow-sm'
                : 'text-gray-500'
              }
            `}
          >
            Embeds ({embeds.length})
          </button>
        </div>
      </div>

      {/* Content Area */}
      <div className="flex-1 overflow-y-auto">
        <AnimatePresence mode="wait">
          {activeView === 'documents' ? (
            <motion.div
              key="documents"
              initial={{ opacity: 0, x: -20 }}
              animate={{ opacity: 1, x: 0 }}
              exit={{ opacity: 0, x: 20 }}
              className="p-4 space-y-3"
            >
              {/* Upload Progress */}
              {isUploading && (
                <div className="bg-white rounded-lg p-4 border border-gray-200">
                  <div className="flex items-center justify-between mb-2">
                    <span className="text-sm font-medium">Uploading...</span>
                    <span className="text-sm text-gray-500">{uploadProgress}%</span>
                  </div>
                  <div className="w-full bg-gray-200 rounded-full h-2">
                    <motion.div
                      className="bg-blue-500 h-2 rounded-full"
                      initial={{ width: 0 }}
                      animate={{ width: `${uploadProgress}%` }}
                      transition={{ duration: 0.3 }}
                    />
                  </div>
                </div>
              )}

              {/* Document List */}
              {documents.length === 0 ? (
                <div className="text-center py-8">
                  <div className="text-4xl mb-2">📚</div>
                  <p className="text-gray-500 mb-4">No documents yet</p>
                  <button
                    onClick={() => fileInputRef.current?.click()}
                    className="px-4 py-2 bg-blue-500 text-white rounded-lg font-medium active:bg-blue-600"
                  >
                    Upload First Document
                  </button>
                </div>
              ) : (
                documents.map((doc) => (
                  <motion.div
                    key={doc.id}
                    whileTap={{ scale: 0.98 }}
                    onClick={() => setSelectedDoc(doc)}
                    className="bg-white rounded-lg p-4 border border-gray-200 cursor-pointer hover:shadow-md transition-shadow"
                  >
                    <div className="flex items-start justify-between">
                      <div className="flex items-start gap-3">
                        <span className="text-2xl">{getFileIcon(doc.type)}</span>
                        <div>
                          <h3 className="font-medium text-gray-800 text-sm">{doc.name}</h3>
                          <p className="text-xs text-gray-500 mt-1">
                            {new Date(doc.uploadedAt).toLocaleDateString()}
                          </p>
                          {doc.content && (
                            <p className="text-xs text-gray-600 mt-2 line-clamp-2">
                              {doc.content.substring(0, 100)}...
                            </p>
                          )}
                        </div>
                      </div>
                      <button
                        onClick={(e) => {
                          e.stopPropagation();
                          handleDeleteDocument(doc.id);
                        }}
                        className="text-red-500 hover:text-red-600 p-1"
                      >
                        <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                          <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M6 18L18 6M6 6l12 12" />
                        </svg>
                      </button>
                    </div>
                  </motion.div>
                ))
              )}
            </motion.div>
          ) : (
            <motion.div
              key="embeds"
              initial={{ opacity: 0, x: 20 }}
              animate={{ opacity: 1, x: 0 }}
              exit={{ opacity: 0, x: -20 }}
              className="p-4 space-y-3"
            >
              {/* Embed List */}
              {embeds.length === 0 ? (
                <div className="text-center py-8">
                  <div className="text-4xl mb-2">🔗</div>
                  <p className="text-gray-500 mb-4">No embeds yet</p>
                  <button
                    onClick={handleAddEmbed}
                    className="px-4 py-2 bg-blue-500 text-white rounded-lg font-medium active:bg-blue-600"
                  >
                    Add First Embed
                  </button>
                </div>
              ) : (
                embeds.map((embed) => (
                  <motion.div
                    key={embed.id}
                    whileTap={{ scale: 0.98 }}
                    onClick={() => setSelectedEmbed(embed)}
                    className="bg-white rounded-lg p-4 border border-gray-200 cursor-pointer hover:shadow-md transition-shadow"
                  >
                    <div className="flex items-start justify-between">
                      <div className="flex items-start gap-3">
                        <span className="text-2xl">{getEmbedIcon(embed.type)}</span>
                        <div>
                          <h3 className="font-medium text-gray-800 text-sm">{embed.title}</h3>
                          <p className="text-xs text-gray-500 mt-1">{embed.type}</p>
                          <p className="text-xs text-blue-600 mt-2 truncate">
                            {embed.url}
                          </p>
                        </div>
                      </div>
                      <button
                        onClick={(e) => {
                          e.stopPropagation();
                          handleDeleteEmbed(embed.id);
                        }}
                        className="text-red-500 hover:text-red-600 p-1"
                      >
                        <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                          <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M6 18L18 6M6 6l12 12" />
                        </svg>
                      </button>
                    </div>
                  </motion.div>
                ))
              )}
            </motion.div>
          )}
        </AnimatePresence>
      </div>

      {/* Action Button */}
      <div className="bg-white border-t p-4">
        {activeView === 'documents' ? (
          <>
            <input
              ref={fileInputRef}
              type="file"
              onChange={handleFileUpload}
              accept=".pdf,.doc,.docx,.txt,.md"
              className="hidden"
            />
            <button
              onClick={() => fileInputRef.current?.click()}
              disabled={isUploading}
              className="w-full py-3 bg-blue-500 text-white rounded-lg font-medium active:bg-blue-600 disabled:bg-gray-300 transition-colors"
            >
              {isUploading ? 'Uploading...' : 'Upload Document'}
            </button>
          </>
        ) : (
          <button
            onClick={handleAddEmbed}
            className="w-full py-3 bg-blue-500 text-white rounded-lg font-medium active:bg-blue-600 transition-colors"
          >
            Add Embed Link
          </button>
        )}
      </div>

      {/* Document/Embed Viewer Modal */}
      <AnimatePresence>
        {(selectedDoc || selectedEmbed) && (
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            className="fixed inset-0 bg-black/50 z-50 flex items-center justify-center p-4"
            onClick={() => {
              setSelectedDoc(null);
              setSelectedEmbed(null);
            }}
          >
            <motion.div
              initial={{ scale: 0.9 }}
              animate={{ scale: 1 }}
              exit={{ scale: 0.9 }}
              className="bg-white rounded-lg max-w-md w-full max-h-[80vh] overflow-hidden"
              onClick={(e) => e.stopPropagation()}
            >
              {selectedDoc && (
                <div className="p-4">
                  <div className="flex items-center justify-between mb-4">
                    <h2 className="font-semibold text-lg">{selectedDoc.name}</h2>
                    <button
                      onClick={() => setSelectedDoc(null)}
                      className="text-gray-500 hover:text-gray-700"
                    >
                      <svg className="w-6 h-6" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                        <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M6 18L18 6M6 6l12 12" />
                      </svg>
                    </button>
                  </div>
                  <div className="text-sm text-gray-600 overflow-y-auto max-h-[60vh]">
                    {selectedDoc.content || 'No text content available'}
                  </div>
                </div>
              )}
              {selectedEmbed && (
                <div className="p-4">
                  <div className="flex items-center justify-between mb-4">
                    <h2 className="font-semibold text-lg">{selectedEmbed.title}</h2>
                    <button
                      onClick={() => setSelectedEmbed(null)}
                      className="text-gray-500 hover:text-gray-700"
                    >
                      <svg className="w-6 h-6" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                        <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M6 18L18 6M6 6l12 12" />
                      </svg>
                    </button>
                  </div>
                  <div className="aspect-video bg-gray-100 rounded-lg overflow-hidden">
                    <iframe
                      src={selectedEmbed.url}
                      className="w-full h-full"
                      allowFullScreen
                      title={selectedEmbed.title}
                    />
                  </div>
                </div>
              )}
            </motion.div>
          </motion.div>
        )}
      </AnimatePresence>

      {/* Embed URL Input Modal */}
      {showEmbedInput && (
        <div className="fixed inset-0 bg-black/50 flex items-center justify-center z-50">
          <div className="bg-zinc-900 border border-zinc-800 rounded-lg p-6 w-full max-w-md mx-4">
            <h3 className="text-lg font-semibold text-white mb-4">Add Embed</h3>
            <p className="text-sm text-gray-400 mb-4">
              Enter a URL from Figma, Framer, CodePen, or YouTube
            </p>

            <div className="space-y-4">
              <div>
                <input
                  type="url"
                  value={embedUrl}
                  onChange={(e) => setEmbedUrl(e.target.value)}
                  placeholder="https://..."
                  className="w-full px-3 py-2 bg-zinc-800 border border-zinc-700 rounded focus:outline-none focus:border-blue-500 text-white"
                  autoFocus
                />
              </div>

              {embedError && (
                <div className="p-3 bg-red-500/10 border border-red-500/20 rounded">
                  <p className="text-sm text-red-400">{embedError}</p>
                </div>
              )}

              <div className="flex gap-2">
                <button
                  onClick={handleSubmitEmbed}
                  className="flex-1 px-4 py-2 bg-blue-600 hover:bg-blue-700 text-white rounded transition-colors"
                >
                  Add Embed
                </button>
                <button
                  onClick={() => {
                    setShowEmbedInput(false);
                    setEmbedUrl('');
                    setEmbedError('');
                  }}
                  className="px-4 py-2 bg-zinc-700 hover:bg-zinc-600 text-white rounded transition-colors"
                >
                  Cancel
                </button>
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};

export default DocumentManagerMobile;