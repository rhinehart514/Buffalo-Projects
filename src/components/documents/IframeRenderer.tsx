import { useState, useEffect } from 'react';
import { motion } from 'framer-motion';
import { IframeEmbed } from '../../types';
import IframeService from '../../services/iframeService';

interface IframeRendererProps {
  embed: IframeEmbed;
  className?: string;
  showHeader?: boolean;
}

const IframeRenderer = ({ embed, className = '', showHeader = true }: IframeRendererProps) => {
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [retryCount, setRetryCount] = useState(0);

  useEffect(() => {
    setLoading(true);
    setError(null);
  }, [embed.url]);

  const handleLoad = () => {
    setLoading(false);
    setError(null);
  };

  const handleError = () => {
    setLoading(false);
    setError('Failed to load embed');
  };

  const handleRetry = () => {
    setRetryCount(prev => prev + 1);
    setLoading(true);
    setError(null);
  };

  const getEmbedIcon = (type: IframeEmbed['type'] | IframeEmbed['embedType']) => {
    const icons = {
      framer: '🎨',
      figma: '🎯',
      codepen: '⚡',
      youtube: '📺',
      vimeo: '🎬',
      github_pages: '🐙',
      vercel: '▲',
      netlify: '🌐',
      custom: '🔗'
    };
    return (type && icons[type as keyof typeof icons]) || '🔗';
  };

  const getDimensions = () => {
    const { dimensions } = embed;
    if (!dimensions) {return { width: '100%', height: 400 };}

    const width = dimensions.width ? `${dimensions.width}px` : '100%';
    let height = dimensions.height || 400;

    // Handle aspect ratios
    if (dimensions.aspectRatio && !dimensions.height) {
      switch (dimensions.aspectRatio) {
        case '16:9':
          height = 400; // Default height for aspect ratios
          break;
        case '4:3':
          height = 400;
          break;
        case '1:1':
          height = 400;
          break;
        default:
          height = 400;
      }
    }

    return {
      width,
      height: typeof height === 'number' ? height : undefined,
      aspectRatio: dimensions.aspectRatio
    };
  };

  const { width, height, aspectRatio } = getDimensions();
  const sandboxAttributes = IframeService.getSandboxAttributes(embed.type || embed.embedType || 'custom');

  return (
    <div className={`iframe-embed-container ${className}`}>
      {showHeader && (
        <div className="iframe-header flex items-center justify-between mb-4 p-3 bg-zinc-800 rounded-lg">
          <div className="flex items-center gap-3">
            <span className="text-xl">{getEmbedIcon(embed.type || embed.embedType)}</span>
            <div>
              <h3 className="text-white font-medium text-sm">{embed.title}</h3>
              <p className="text-zinc-400 text-xs capitalize">{embed.type || embed.embedType} embed</p>
            </div>
          </div>
          <div className="flex items-center gap-2">
            <a
              href={embed.url}
              target="_blank"
              rel="noopener noreferrer"
              className="text-zinc-400 hover:text-white text-xs transition-colors flex items-center gap-1"
            >
              Open in new tab
              <svg className="w-3 h-3" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M10 6H6a2 2 0 00-2 2v10a2 2 0 002 2h10a2 2 0 002-2v-4M14 4h6m0 0v6m0-6L10 14" />
              </svg>
            </a>
          </div>
        </div>
      )}

      <div
        className="iframe-wrapper relative bg-zinc-900 rounded-lg overflow-hidden"
        style={{
          width,
          aspectRatio: aspectRatio && aspectRatio !== 'auto' ? aspectRatio : undefined
        }}
      >
        {loading && (
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            className="absolute inset-0 flex items-center justify-center bg-zinc-800"
          >
            <div className="text-center">
              <div className="w-8 h-8 border-2 border-blue-500 border-t-transparent rounded-full animate-spin mx-auto mb-2"></div>
              <p className="text-zinc-400 text-sm">Loading {embed.type || embed.embedType} embed...</p>
            </div>
          </motion.div>
        )}

        {error && (
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            className="absolute inset-0 flex items-center justify-center bg-zinc-800 border-2 border-red-500/20"
          >
            <div className="text-center p-6">
              <div className="text-4xl mb-3">⚠️</div>
              <p className="text-red-400 text-sm mb-3">{error}</p>
              <button
                onClick={handleRetry}
                className="px-4 py-2 text-xs bg-red-500/20 text-red-300 rounded hover:bg-red-500/30 transition-colors"
              >
                Retry ({retryCount}/3)
              </button>
            </div>
          </motion.div>
        )}

        <iframe
          key={`${embed.url}-${retryCount}`} // Force re-render on retry
          src={embed.url}
          title={embed.title}
          width="100%"
          height={height}
          sandbox={sandboxAttributes}
          allow={embed.allowFeatures?.join('; ') || ''}
          onLoad={handleLoad}
          onError={handleError}
          className={`w-full transition-opacity duration-300 ${loading ? 'opacity-0' : 'opacity-100'}`}
          style={{
            minHeight: height || 400,
            border: 'none'
          }}
        />
      </div>

      {embed.description && (
        <div className="iframe-description mt-3 p-3 bg-zinc-900 rounded-lg">
          <p className="text-zinc-300 text-sm">{embed.description}</p>
        </div>
      )}

      {!embed.isVerified && (
        <div className="iframe-warning mt-2 p-2 bg-yellow-500/10 border border-yellow-500/20 rounded text-yellow-300 text-xs">
          ⚠️ This embed hasn&apos;t been verified for security. Use caution.
        </div>
      )}
    </div>
  );
};

export default IframeRenderer;