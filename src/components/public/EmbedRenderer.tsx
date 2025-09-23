import React, { useState } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import { EmbedConfig } from '../../types';
import { transformToEmbedUrl, generateEmbedCode } from '../../utils/embedUtils';
import { Button } from '../ui/Button';
import { Card } from '../ui/Card';

interface EmbedRendererProps {
  config: EmbedConfig;
  title?: string;
  description?: string;
  className?: string;
}

export const EmbedRenderer: React.FC<EmbedRendererProps> = ({
  config,
  title,
  description,
  className = ''
}) => {
  const [showCopyCode, setShowCopyCode] = useState(false);
  const [copied, setCopied] = useState(false);
  const [embedError, setEmbedError] = useState(false);

  const embedUrl = transformToEmbedUrl(config.url, config.type);
  const embedCode = generateEmbedCode(config.url, config.type, title);

  const handleCopyCode = async () => {
    try {
      await navigator.clipboard.writeText(embedCode);
      setCopied(true);
      setTimeout(() => setCopied(false), 2000);
    } catch (err) {
      console.error('Failed to copy:', err);
    }
  };

  const getAspectRatioClass = () => {
    switch (config.aspectRatio) {
      case '16:9':
        return 'aspect-video';
      case '4:3':
        return 'aspect-4/3';
      case '1:1':
        return 'aspect-square';
      default:
        return '';
    }
  };

  const renderEmbed = () => {
    if (embedError) {
      return (
        <div className="flex flex-col items-center justify-center h-64 bg-zinc-900 rounded-lg border border-zinc-800">
          <div className="text-zinc-500 mb-2">⚠️</div>
          <p className="text-zinc-400 text-sm">Failed to load embed</p>
          <a
            href={config.url}
            target="_blank"
            rel="noopener noreferrer"
            className="text-[#0070f3] hover:underline mt-2 text-sm"
          >
            Open in new tab →
          </a>
        </div>
      );
    }

    return (
      <div
        className={`relative w-full bg-zinc-950 rounded-lg overflow-hidden ${getAspectRatioClass()}`}
        style={!config.aspectRatio || config.aspectRatio === 'auto' ? { height: config.height } : undefined}
      >
        <iframe
          src={embedUrl}
          className="absolute inset-0 w-full h-full"
          frameBorder="0"
          sandbox={config.sandbox}
          allowFullScreen={config.allowFullscreen}
          loading="lazy"
          title={title || 'Embedded content'}
          onError={() => setEmbedError(true)}
        />
      </div>
    );
  };

  return (
    <div className={`embed-renderer ${className}`}>
      {/* Header */}
      {(title || description || config.copyable) && (
        <div className="mb-4 flex items-start justify-between">
          <div className="flex-1">
            {title && (
              <h3 className="text-lg font-semibold text-white mb-1">{title}</h3>
            )}
            {description && (
              <p className="text-sm text-zinc-400">{description}</p>
            )}
          </div>
          {config.copyable && (
            <div className="flex items-center space-x-2 ml-4">
              <Button
                size="sm"
                variant="outline"
                onClick={() => setShowCopyCode(!showCopyCode)}
              >
                {showCopyCode ? 'Hide Code' : '</> Embed'}
              </Button>
              {config.type === 'framer' && (
                <a
                  href={config.url}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="text-sm text-[#0070f3] hover:underline"
                >
                  Open in Framer →
                </a>
              )}
            </div>
          )}
        </div>
      )}

      {/* Embed Code Panel */}
      <AnimatePresence>
        {showCopyCode && config.copyable && (
          <motion.div
            initial={{ height: 0, opacity: 0 }}
            animate={{ height: 'auto', opacity: 1 }}
            exit={{ height: 0, opacity: 0 }}
            className="overflow-hidden mb-4"
          >
            <Card className="p-4 bg-zinc-900 border-zinc-800">
              <div className="flex items-center justify-between mb-2">
                <h4 className="text-sm font-medium text-white">
                  {config.type === 'framer' ? 'Copy this code to use in your Framer project:' : 'Embed Code:'}
                </h4>
                <Button
                  size="sm"
                  variant="primary"
                  onClick={handleCopyCode}
                >
                  {copied ? '✓ Copied!' : 'Copy Code'}
                </Button>
              </div>
              <pre className="bg-black rounded-lg p-3 overflow-x-auto">
                <code className="text-xs text-zinc-400 font-mono">
                  {embedCode}
                </code>
              </pre>
              {config.type === 'framer' && (
                <p className="text-xs text-zinc-500 mt-2">
                  💡 Paste this into a Custom HTML component in Framer
                </p>
              )}
            </Card>
          </motion.div>
        )}
      </AnimatePresence>

      {/* Embed Container */}
      <div className="embed-container">
        {renderEmbed()}
      </div>

      {/* Type Indicator */}
      <div className="mt-2 flex items-center justify-between">
        <div className="flex items-center space-x-2">
          <span className="text-xs text-zinc-600 uppercase tracking-wide">
            {config.type} embed
          </span>
          {embedError && (
            <span className="text-xs text-red-500">
              (Failed to load)
            </span>
          )}
        </div>
        {!config.copyable && (
          <a
            href={config.url}
            target="_blank"
            rel="noopener noreferrer"
            className="text-xs text-zinc-500 hover:text-white transition-colors"
          >
            View source →
          </a>
        )}
      </div>
    </div>
  );
};