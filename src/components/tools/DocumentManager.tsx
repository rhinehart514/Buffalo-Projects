import React, { useState, useRef } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import { ProjectDocument } from '../../types';
import DocumentService from '../../services/documentService';
import IframeRenderer from '../documents/IframeRenderer';

interface DocumentManagerProps {
  projectCode: string;
  documents: ProjectDocument[];
  onDocumentsChange: (documents: ProjectDocument[]) => void;
  className?: string;
}

const DocumentManager = ({ projectCode, documents, onDocumentsChange, className = '' }: DocumentManagerProps) => {
  const [uploading, setUploading] = useState(false);
  const [uploadError, setUploadError] = useState<string | null>(null);
  const [expandedDoc, setExpandedDoc] = useState<string | null>(null);
  const [fullDocContent, setFullDocContent] = useState<Record<string, string>>({});
  const fileInputRef = useRef<HTMLInputElement>(null);

  // iframe embed states
  const [showEmbedForm, setShowEmbedForm] = useState(false);
  const [embedUrl, setEmbedUrl] = useState('');
  const [embedTitle, setEmbedTitle] = useState('');
  const [embedDescription, setEmbedDescription] = useState('');
  const [embedError, setEmbedError] = useState<string | null>(null);

  const handleFileUpload = async (event: React.ChangeEvent<HTMLInputElement>) => {
    const files = event.target.files;
    if (!files || files.length === 0) {return;}

    const file = files[0];
    setUploading(true);
    setUploadError(null);

    try {
      const newDocument = await DocumentService.uploadDocument(file, projectCode);
      const updatedDocuments = [...documents, newDocument];
      onDocumentsChange(updatedDocuments);
      
      // Reset file input
      if (fileInputRef.current) {
        fileInputRef.current.value = '';
      }
    } catch (error) {
      setUploadError(error instanceof Error ? error.message : 'Upload failed');
    } finally {
      setUploading(false);
    }
  };

  const handleDeleteDocument = (documentId: string) => {
    DocumentService.deleteDocument(projectCode, documentId);
    const updatedDocuments = documents.filter(doc => doc.id !== documentId);
    onDocumentsChange(updatedDocuments);
  };

  const handleEmbedSubmit = async () => {
    if (!embedUrl.trim() || !embedTitle.trim()) {
      setEmbedError('URL and title are required');
      return;
    }

    setUploading(true);
    setEmbedError(null);

    try {
      const newDocument = await DocumentService.createIframeEmbed(
        embedUrl.trim(),
        embedTitle.trim(),
        embedDescription.trim() || undefined,
        projectCode
      );

      const updatedDocuments = [...documents, newDocument];
      onDocumentsChange(updatedDocuments);

      // Reset form
      setEmbedUrl('');
      setEmbedTitle('');
      setEmbedDescription('');
      setShowEmbedForm(false);

    } catch (error) {
      setEmbedError(error instanceof Error ? error.message : 'Failed to create embed');
    } finally {
      setUploading(false);
    }
  };

  const getTotalSize = () => {
    const totalBytes = documents.reduce((sum, doc) => sum + doc.size, 0);
    return DocumentService.formatFileSize(totalBytes);
  };

  return (
    <div className={`bg-[#111111] border border-[#262626] rounded-lg p-6 ${className}`}>
      <div className="flex items-center justify-between mb-6">
        <div>
          <h2 className="text-xl font-semibold text-white mb-1">Project Documents</h2>
          <p className="text-sm text-[#737373]">
            Upload files or embed interactive prototypes, demos, and videos
          </p>
        </div>
        <div className="text-right text-xs text-[#737373]">
          <div>{documents.length} document{documents.length !== 1 ? 's' : ''}</div>
          <div>{getTotalSize()} total</div>
        </div>
      </div>

      {/* Upload Area */}
      <div className="mb-6">
        <input
          ref={fileInputRef}
          type="file"
          accept=".pdf,.txt,.md,.markdown,.doc,.docx"
          onChange={handleFileUpload}
          className="hidden"
          disabled={uploading}
        />

        {/* Upload/Embed Buttons */}
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4 mb-4">
          <motion.button
            onClick={() => fileInputRef.current?.click()}
            disabled={uploading}
            className="p-4 border-2 border-dashed border-[#404040] rounded-lg text-center transition-colors hover:border-[#0070f3] hover:bg-[#0070f3]/5 disabled:opacity-50 disabled:cursor-not-allowed"
            whileHover={{ scale: uploading ? 1 : 1.02 }}
            whileTap={{ scale: uploading ? 1 : 0.98 }}
          >
            <div className="text-2xl mb-2">📄</div>
            <div className="text-white font-medium mb-1">Upload Files</div>
            <div className="text-xs text-[#737373]">PDF, DOC, TXT, MD files</div>
          </motion.button>

          <motion.button
            onClick={() => setShowEmbedForm(true)}
            disabled={uploading}
            className="p-4 border-2 border-dashed border-[#404040] rounded-lg text-center transition-colors hover:border-[#10b981] hover:bg-[#10b981]/5 disabled:opacity-50 disabled:cursor-not-allowed"
            whileHover={{ scale: uploading ? 1 : 1.02 }}
            whileTap={{ scale: uploading ? 1 : 0.98 }}
          >
            <div className="text-2xl mb-2">🔗</div>
            <div className="text-white font-medium mb-1">Embed Demo</div>
            <div className="text-xs text-[#737373]">Framer, Figma, CodePen, YouTube</div>
          </motion.button>
        </div>

        {(uploadError || embedError) && (
          <motion.div
            initial={{ opacity: 0, y: -10 }}
            animate={{ opacity: 1, y: 0 }}
            className="mt-3 p-3 bg-[#ee0a24]/10 border border-[#ee0a24]/20 rounded-lg"
          >
            <p className="text-[#ee0a24] text-sm">{uploadError || embedError}</p>
          </motion.div>
        )}

        {/* iframe Embed Form */}
        <AnimatePresence>
          {showEmbedForm && (
            <motion.div
              initial={{ opacity: 0, height: 0 }}
              animate={{ opacity: 1, height: 'auto' }}
              exit={{ opacity: 0, height: 0 }}
              className="mt-4 p-4 bg-[#262626] rounded-lg border border-[#404040]"
            >
              <h3 className="text-white font-medium mb-3">Add Embed</h3>

              <div className="space-y-3">
                <div>
                  <label className="block text-sm text-[#a3a3a3] mb-1">URL *</label>
                  <input
                    type="url"
                    value={embedUrl}
                    onChange={(e) => setEmbedUrl(e.target.value)}
                    placeholder="https://framer.com/share/..."
                    className="w-full px-3 py-2 bg-[#111111] border border-[#404040] rounded text-white text-sm focus:border-[#0070f3] focus:outline-none"
                  />
                  <p className="text-xs text-[#737373] mt-1">
                    Supports: Framer, Figma, CodePen, YouTube, Vimeo, GitHub Pages, Vercel, Netlify
                  </p>
                </div>

                <div>
                  <label className="block text-sm text-[#a3a3a3] mb-1">Title *</label>
                  <input
                    type="text"
                    value={embedTitle}
                    onChange={(e) => setEmbedTitle(e.target.value)}
                    placeholder="My Awesome Prototype"
                    className="w-full px-3 py-2 bg-[#111111] border border-[#404040] rounded text-white text-sm focus:border-[#0070f3] focus:outline-none"
                  />
                </div>

                <div>
                  <label className="block text-sm text-[#a3a3a3] mb-1">Description</label>
                  <textarea
                    value={embedDescription}
                    onChange={(e) => setEmbedDescription(e.target.value)}
                    placeholder="Brief description of what this demonstrates..."
                    rows={2}
                    className="w-full px-3 py-2 bg-[#111111] border border-[#404040] rounded text-white text-sm focus:border-[#0070f3] focus:outline-none resize-none"
                  />
                </div>

                <div className="flex gap-2 pt-2">
                  <button
                    onClick={handleEmbedSubmit}
                    disabled={uploading || !embedUrl.trim() || !embedTitle.trim()}
                    className="px-4 py-2 bg-[#10b981] text-white rounded text-sm font-medium hover:bg-[#059669] disabled:opacity-50 disabled:cursor-not-allowed transition-colors"
                  >
                    {uploading ? 'Adding...' : 'Add Embed'}
                  </button>
                  <button
                    onClick={() => {
                      setShowEmbedForm(false);
                      setEmbedUrl('');
                      setEmbedTitle('');
                      setEmbedDescription('');
                      setEmbedError(null);
                    }}
                    className="px-4 py-2 bg-[#404040] text-white rounded text-sm hover:bg-[#525252] transition-colors"
                  >
                    Cancel
                  </button>
                </div>
              </div>
            </motion.div>
          )}
        </AnimatePresence>
      </div>

      {/* Documents List */}
      <div className="space-y-3">
        <AnimatePresence>
          {documents.map((doc) => (
            <motion.div
              key={doc.id}
              initial={{ opacity: 0, y: 10 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: -10 }}
              className="bg-[#262626] rounded-lg p-4"
            >
              <div className="flex items-center justify-between">
                <div className="flex items-center space-x-3 flex-1 min-w-0">
                  <div className="text-xl flex-shrink-0">
                    {DocumentService.getDocumentIcon(doc.type)}
                  </div>
                  <div className="flex-1 min-w-0">
                    <div className="font-medium text-white truncate">{doc.name}</div>
                    <div className="flex items-center space-x-3 text-xs text-[#737373]">
                      <span>{DocumentService.formatFileSize(doc.size)}</span>
                      <span>•</span>
                      <span>{new Date(doc.uploadedAt).toLocaleDateString()}</span>
                      {doc.tags && doc.tags.length > 0 && (
                        <>
                          <span>•</span>
                          <span className="text-[#0070f3]">{doc.tags[0]}</span>
                          {doc.tags.length > 1 && <span>+{doc.tags.length - 1}</span>}
                        </>
                      )}
                    </div>
                  </div>
                </div>
                
                <div className="flex items-center space-x-2 flex-shrink-0">
                  <button
                    onClick={() => {
                      if (expandedDoc === doc.id) {
                        setExpandedDoc(null);
                      } else {
                        setExpandedDoc(doc.id);
                        // Fetch full document content if not already loaded
                        if (!fullDocContent[doc.id]) {
                          const fullDoc = DocumentService.getFullDocument(projectCode, doc.id);
                          if (fullDoc?.content) {
                            setFullDocContent(prev => ({ ...prev, [doc.id]: fullDoc.content || '' }));
                          }
                        }
                      }
                    }}
                    className="p-2 text-[#737373] hover:text-white hover:bg-[#404040] rounded transition-colors"
                    title="View content"
                  >
                    <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                      <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M15 12a3 3 0 11-6 0 3 3 0 016 0z" />
                      <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M2.458 12C3.732 7.943 7.523 5 12 5c4.478 0 8.268 2.943 9.542 7-1.274 4.057-5.064 7-9.542 7-4.477 0-8.268-2.943-9.542-7z" />
                    </svg>
                  </button>
                  <button
                    onClick={() => handleDeleteDocument(doc.id)}
                    className="p-2 text-[#737373] hover:text-[#ee0a24] hover:bg-[#ee0a24]/10 rounded transition-colors"
                    title="Delete document"
                  >
                    <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                      <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M19 7l-.867 12.142A2 2 0 0116.138 21H7.862a2 2 0 01-1.995-1.858L5 7m5 4v6m4-6v6m1-10V4a1 1 0 00-1-1h-4a1 1 0 00-1 1v3M4 7h16" />
                    </svg>
                  </button>
                </div>
              </div>

              {/* Expanded Content */}
              <AnimatePresence>
                {expandedDoc === doc.id && (
                  <motion.div
                    initial={{ opacity: 0, height: 0 }}
                    animate={{ opacity: 1, height: 'auto' }}
                    exit={{ opacity: 0, height: 0 }}
                    className="mt-4 pt-4 border-t border-[#404040]"
                  >
                    {doc.summary && (
                      <div className="mb-3">
                        <div className="text-sm font-medium text-white mb-1">Summary:</div>
                        <div className="text-sm text-[#a3a3a3] italic">{doc.summary}</div>
                      </div>
                    )}
                    
                    {doc.type === 'iframe_embed' && doc.iframeEmbed ? (
                      <IframeRenderer
                        embed={doc.iframeEmbed}
                        showHeader={false}
                        className="w-full"
                      />
                    ) : (fullDocContent[doc.id] || doc.contentPreview || doc.content) && (
                      <div>
                        <div className="text-sm font-medium text-white mb-2">Content Preview:</div>
                        <div className="text-xs text-[#737373] bg-[#111111] rounded p-3 max-h-40 overflow-y-auto font-mono">
                          {(() => {
                            const content = fullDocContent[doc.id] || doc.content || doc.contentPreview || '';
                            return (
                              <>
                                {content.slice(0, 1000)}
                                {content.length > 1000 && '...\n\n[Content truncated for display]'}
                              </>
                            );
                          })()}
                        </div>
                      </div>
                    )}
                    
                    {doc.tags && doc.tags.length > 0 && (
                      <div className="mt-3">
                        <div className="text-sm font-medium text-white mb-1">Tags:</div>
                        <div className="flex flex-wrap gap-1">
                          {doc.tags.map((tag) => (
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

        {documents.length === 0 && (
          <div className="text-center py-8 text-[#737373]">
            <div className="text-4xl mb-2">📁</div>
            <div className="text-sm">No documents uploaded yet</div>
            <div className="text-xs mt-1">
              Upload research papers, business plans, or any relevant documents to enhance AI suggestions
            </div>
          </div>
        )}
      </div>

      {/* Context Benefits */}
      {documents.length > 0 && (
        <div className="mt-6 p-4 bg-[#0070f3]/5 border border-[#0070f3]/20 rounded-lg">
          <div className="flex items-start space-x-3">
            <div className="text-[#0070f3] mt-0.5">🤖</div>
            <div>
              <div className="text-sm font-medium text-white mb-1">AI Context Enhanced</div>
              <div className="text-xs text-[#a3a3a3]">
                Your uploaded documents will inform AI suggestions across all tools, providing more 
                relevant and personalized guidance based on your research and business documentation.
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};

export default DocumentManager;