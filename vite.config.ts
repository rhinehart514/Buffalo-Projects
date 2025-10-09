import path from 'path';

import react from '@vitejs/plugin-react';
import { defineConfig, loadEnv } from 'vite';

export default defineConfig(({ mode }) => {
    void loadEnv(mode, '.', '');
    return {
      plugins: [react()],
      define: {
        // Vite already handles import.meta.env.VITE_* variables
        // No need to define process.env variables
      },
      envPrefix: 'VITE_', // Only expose VITE_ prefixed variables to the client
      resolve: {
        alias: {
          '@': path.resolve(__dirname, './src'),
          '@/utils': path.resolve(__dirname, './src/lib/utils.ts'),
        }
      },
      build: {
        target: 'esnext',
        minify: 'terser',
        terserOptions: {
          compress: {
            drop_console: mode === 'production', // Remove console.log only in production
            drop_debugger: mode === 'production', // Remove debugger statements only in production
            dead_code: true,           // Remove unreachable code
            unused: true,              // Remove unused variables
            pure_funcs: mode === 'production' ? ['console.info', 'console.debug', 'console.warn'] : [], // Remove specific console methods only in production
          },
          mangle: {
            safari10: true,            // Fix Safari 10 issues
          },
        },
        rollupOptions: {
          output: {
            manualChunks: (id) => {
              // Node modules - more granular splitting
              if (id.includes('node_modules')) {
                // Core React libraries
                if (id.includes('react') || id.includes('react-dom')) {
                  return 'react-core';
                }
                // React ecosystem
                if (id.includes('react-router')) {
                  return 'react-router';
                }
                // Firebase - split into separate chunks
                if (id.includes('firebase/auth')) {
                  return 'firebase-auth';
                }
                if (id.includes('firebase/firestore')) {
                  return 'firebase-firestore';
                }
                if (id.includes('firebase/storage')) {
                  return 'firebase-storage';
                }
                if (id.includes('firebase/analytics')) {
                  return 'firebase-analytics';
                }
                // Other Firebase
                if (id.includes('firebase/')) {
                  return 'firebase-core';
                }
                // Animation libraries
                if (id.includes('framer-motion')) {
                  return 'animation';
                }
                // Document processing
                if (id.includes('pdfjs') || id.includes('mammoth')) {
                  return 'document-libs';
                }
                // Utility libraries
                if (id.includes('zustand') || id.includes('nanoid')) {
                  return 'state-mgmt';
                }
                if (id.includes('clsx') || id.includes('class-variance-authority')) {
                  return 'utilities';
                }
                // AI and large libraries
                if (id.includes('@google/generative-ai')) {
                  return 'ai-libs';
                }
                if (id.includes('posthog')) {
                  return 'analytics';
                }
                // UI and styling
                if (id.includes('tailwind')) {
                  return 'styles';
                }
                // All other node_modules
                return 'vendor';
              }

              // App code splitting - more granular
              if (id.includes('src/services/')) {
                if (id.includes('src/services/aiService')) {
                  return 'services-ai';
                }
                if (id.includes('src/services/firebase')) {
                  return 'services-firebase';
                }
                return 'services';
              }
              if (id.includes('src/components/')) {
                if (id.includes('src/components/tools/')) {
                  return 'components-tools';
                }
                if (id.includes('src/components/workspace/')) {
                  return 'components-workspace';
                }
                return 'components';
              }
              if (id.includes('src/pages/')) {
                return 'pages';
              }
              if (id.includes('src/stores/')) {
                return 'stores';
              }
              if (id.includes('src/utils/')) {
                return 'utils';
              }
              if (id.includes('src/hooks/')) {
                return 'hooks';
              }
            },
          },
        },
        chunkSizeWarningLimit: 1000, // Increased limit for heavy libraries
        reportCompressedSize: true,
        sourcemap: mode === 'development', // Enable sourcemaps only in development
        cssCodeSplit: true,
        // Asset optimization
        assetsInlineLimit: 4096, // Inline assets smaller than 4KB
        // Preload modules for better performance
        modulePreload: {
          polyfill: false
        },
      },
      optimizeDeps: {
        include: ['react', 'react-dom', 'react-router-dom', 'framer-motion'],
      },
    };
});
