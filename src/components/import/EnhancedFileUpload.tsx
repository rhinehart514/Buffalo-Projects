import { useState, useCallback, useRef } from 'react';
import { motion, AnimatePresence } from 'framer-motion';

interface FileUploadProps {
  onFileSelect: (file: File) => void;
  onUrlSubmit: (url: string) => void;
  acceptedTypes: string[];
  maxSize: number; // in MB
  loading?: boolean;
}

interface FileValidation {
  valid: boolean;
  errors: string[];
  warnings: string[];
}

export default function EnhancedFileUpload({
  onFileSelect,
  onUrlSubmit,
  acceptedTypes,
  maxSize,
  loading = false
}: FileUploadProps) {
  const [dragActive, setDragActive] = useState(false);
  const [url, setUrl] = useState('');
  const [mode, setMode] = useState<'file' | 'url'>('url');
  const [validation, setValidation] = useState<FileValidation | null>(null);
  const fileInputRef = useRef<HTMLInputElement>(null);

  const validateFile = useCallback((file: File): FileValidation => {
    const errors: string[] = [];
    const warnings: string[] = [];

    // Size validation
    if (file.size > maxSize * 1024 * 1024) {
      errors.push(`File size (${(file.size / 1024 / 1024).toFixed(1)}MB) exceeds limit of ${maxSize}MB`);
    }

    // Type validation
    const fileExtension = '.' + file.name.split('.').pop()?.toLowerCase();
    const mimeType = file.type.toLowerCase();

    const isTypeAccepted = acceptedTypes.some(type =>
      type === fileExtension || type === mimeType ||
      (type.startsWith('.') && fileExtension === type)
    );

    if (!isTypeAccepted) {
      errors.push(`File type ${fileExtension} is not supported. Accepted types: ${acceptedTypes.join(', ')}`);
    }

    // Content warnings
    if (file.size > 10 * 1024 * 1024) {
      warnings.push('Large files may take longer to process');
    }

    if (file.name.includes(' ')) {
      warnings.push('File names with spaces may cause issues. Consider renaming.');
    }

    return {
      valid: errors.length === 0,
      errors,
      warnings
    };
  }, [acceptedTypes, maxSize]);

  const validateUrl = useCallback((urlString: string): FileValidation => {
    const errors: string[] = [];
    const warnings: string[] = [];

    try {
      const urlObj = new URL(urlString);

      // Check for supported domains
      const supportedDomains = [
        'github.com', 'gitlab.com', 'bitbucket.org',
        'youtube.com', 'youtu.be', 'loom.com',
        'figma.com', 'notion.so', 'devpost.com',
        'linkedin.com'
      ];

      const isSupported = supportedDomains.some(domain =>
        urlObj.hostname.includes(domain)
      );

      if (!isSupported) {
        warnings.push('This domain may have limited import capabilities');
      }

      // GitHub specific validation
      if (urlObj.hostname.includes('github.com')) {
        const pathParts = urlObj.pathname.split('/').filter(p => p);
        if (pathParts.length < 2) {
          errors.push('GitHub URL should be in format: github.com/owner/repository');
        }
      }

      // YouTube specific validation
      if (urlObj.hostname.includes('youtube.com') || urlObj.hostname.includes('youtu.be')) {
        if (!urlObj.searchParams.get('v') && !urlObj.pathname.includes('/')) {
          errors.push('Invalid YouTube URL format');
        }
      }

    } catch {
      errors.push('Invalid URL format');
    }

    return {
      valid: errors.length === 0,
      errors,
      warnings
    };
  }, []);

  const handleDrag = (e: React.DragEvent) => {
    e.preventDefault();
    e.stopPropagation();
    if (e.type === 'dragenter' || e.type === 'dragover') {
      setDragActive(true);
    } else if (e.type === 'dragleave') {
      setDragActive(false);
    }
  };

  const handleDrop = (e: React.DragEvent) => {
    e.preventDefault();
    e.stopPropagation();
    setDragActive(false);

    if (e.dataTransfer.files && e.dataTransfer.files[0]) {
      handleFileSelect(e.dataTransfer.files[0]);
    }
  };

  const handleFileSelect = (file: File) => {
    const validation = validateFile(file);
    setValidation(validation);

    if (validation.valid) {
      onFileSelect(file);
    }
  };

  const handleUrlSubmit = () => {
    const validation = validateUrl(url);
    setValidation(validation);

    if (validation.valid) {
      onUrlSubmit(url);
    }
  };


  return (
    <div className="space-y-6">
      {/* Mode Toggle */}
      <div className="flex gap-2 p-1 bg-zinc-900 rounded-lg">
        <button
          onClick={() => setMode('url')}
          className={`flex-1 py-2 px-4 rounded-md transition-colors ${
            mode === 'url'
              ? 'bg-white text-black'
              : 'text-zinc-400 hover:text-white'
          }`}
        >
          📐 URL Import
        </button>
        <button
          onClick={() => setMode('file')}
          className={`flex-1 py-2 px-4 rounded-md transition-colors ${
            mode === 'file'
              ? 'bg-white text-black'
              : 'text-zinc-400 hover:text-white'
          }`}
        >
          📁 File Upload
        </button>
      </div>

      <AnimatePresence mode="wait">
        {mode === 'url' ? (
          <motion.div
            key="url"
            initial={{ opacity: 0, y: 20 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: -20 }}
            className="space-y-4"
          >
            <div>
              <label className="block text-sm font-medium mb-2">
                Project URL
              </label>
              <div className="flex gap-2">
                <input
                  type="url"
                  value={url}
                  onChange={(e) => {
                    setUrl(e.target.value);
                    if (validation) { setValidation(null); }
                  }}
                  placeholder="https://github.com/user/repo or https://myproject.com"
                  className="flex-1 px-4 py-3 bg-zinc-900 border border-zinc-800 rounded-lg focus:border-zinc-600 focus:outline-none transition-colors"
                  disabled={loading}
                />
                <button
                  onClick={handleUrlSubmit}
                  disabled={!url || loading}
                  className="px-6 py-3 bg-white text-black rounded-lg hover:bg-zinc-200 disabled:opacity-50 disabled:cursor-not-allowed transition-colors"
                >
                  {loading ? 'Importing...' : 'Import'}
                </button>
              </div>
            </div>

            {/* Supported Sources */}
            <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
              {[
                { name: 'GitHub', icon: '📦', example: 'github.com/user/repo' },
                { name: 'YouTube', icon: '🎥', example: 'youtube.com/watch?v=' },
                { name: 'Figma', icon: '🎨', example: 'figma.com/file/' },
                { name: 'Live Site', icon: '🌐', example: 'myproject.com' }
              ].map(source => (
                <div key={source.name} className="text-center p-3 bg-zinc-900 rounded-lg">
                  <div className="text-xl mb-1">{source.icon}</div>
                  <div className="text-sm font-medium">{source.name}</div>
                  <div className="text-xs text-zinc-500 mt-1">{source.example}</div>
                </div>
              ))}
            </div>
          </motion.div>
        ) : (
          <motion.div
            key="file"
            initial={{ opacity: 0, y: 20 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: -20 }}
          >
            {/* Drag & Drop Zone */}
            <div
              className={`relative border-2 border-dashed rounded-lg p-8 text-center transition-all ${
                dragActive
                  ? 'border-white bg-zinc-900'
                  : 'border-zinc-700 hover:border-zinc-600'
              } ${loading ? 'opacity-50 pointer-events-none' : ''}`}
              onDragEnter={handleDrag}
              onDragLeave={handleDrag}
              onDragOver={handleDrag}
              onDrop={handleDrop}
            >
              <input
                ref={fileInputRef}
                type="file"
                accept={acceptedTypes.join(',')}
                onChange={(e) => e.target.files?.[0] && handleFileSelect(e.target.files[0])}
                className="absolute inset-0 w-full h-full opacity-0 cursor-pointer"
                disabled={loading}
              />

              <div className="space-y-4">
                <div className="text-4xl">📄</div>
                <div>
                  <div className="text-lg font-medium mb-2">
                    Drop your file here or click to browse
                  </div>
                  <div className="text-sm text-zinc-400">
                    Supports: {acceptedTypes.join(', ')} • Max size: {maxSize}MB
                  </div>
                </div>

                <button
                  type="button"
                  onClick={() => fileInputRef.current?.click()}
                  className="px-4 py-2 bg-zinc-800 hover:bg-zinc-700 rounded-lg transition-colors"
                  disabled={loading}
                >
                  Choose File
                </button>
              </div>
            </div>

            {/* File Type Examples */}
            <div className="grid grid-cols-2 sm:grid-cols-3 gap-3">
              {[
                { type: 'PDF', icon: '📊', desc: 'Pitch decks, docs' },
                { type: 'ZIP', icon: '📦', desc: 'Project exports' },
                { type: 'JSON', icon: '🔧', desc: 'Config files' },
                { type: 'MD', icon: '📝', desc: 'Documentation' },
                { type: 'CSV', icon: '📈', desc: 'Data exports' },
                { type: 'TXT', icon: '📄', desc: 'Notes, logs' }
              ].map(fileType => (
                <div key={fileType.type} className="text-center p-3 bg-zinc-900 rounded-lg">
                  <div className="text-xl mb-1">{fileType.icon}</div>
                  <div className="text-sm font-medium">{fileType.type}</div>
                  <div className="text-xs text-zinc-500">{fileType.desc}</div>
                </div>
              ))}
            </div>
          </motion.div>
        )}
      </AnimatePresence>

      {/* Validation Results */}
      <AnimatePresence>
        {validation && (
          <motion.div
            initial={{ opacity: 0, height: 0 }}
            animate={{ opacity: 1, height: 'auto' }}
            exit={{ opacity: 0, height: 0 }}
            className="space-y-3"
          >
            {validation.errors.length > 0 && (
              <div className="p-4 bg-red-950 border border-red-800 rounded-lg">
                <div className="flex items-center gap-2 mb-2">
                  <div className="text-red-400">❌</div>
                  <div className="font-medium text-red-300">Validation Errors</div>
                </div>
                <ul className="space-y-1">
                  {validation.errors.map((error, idx) => (
                    <li key={idx} className="text-sm text-red-300">• {error}</li>
                  ))}
                </ul>
              </div>
            )}

            {validation.warnings.length > 0 && (
              <div className="p-4 bg-yellow-950 border border-yellow-800 rounded-lg">
                <div className="flex items-center gap-2 mb-2">
                  <div className="text-yellow-400">⚠️</div>
                  <div className="font-medium text-yellow-300">Warnings</div>
                </div>
                <ul className="space-y-1">
                  {validation.warnings.map((warning, idx) => (
                    <li key={idx} className="text-sm text-yellow-300">• {warning}</li>
                  ))}
                </ul>
              </div>
            )}

            {validation.valid && (
              <div className="p-4 bg-green-950 border border-green-800 rounded-lg">
                <div className="flex items-center gap-2">
                  <div className="text-green-400">✅</div>
                  <div className="font-medium text-green-300">Ready to import!</div>
                </div>
              </div>
            )}
          </motion.div>
        )}
      </AnimatePresence>

      {/* Progress Indicator */}
      {loading && (
        <div className="space-y-3">
          <div className="flex items-center gap-3">
            <div className="w-4 h-4 border-2 border-white border-t-transparent rounded-full animate-spin"></div>
            <div className="text-sm text-zinc-300">Processing your import...</div>
          </div>
          <div className="w-full bg-zinc-800 rounded-full h-2">
            <div className="bg-white h-2 rounded-full animate-pulse" style={{ width: '60%' }}></div>
          </div>
        </div>
      )}
    </div>
  );
}