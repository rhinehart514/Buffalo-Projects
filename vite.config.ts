import path from 'path';
import { defineConfig, loadEnv } from 'vite';
import react from '@vitejs/plugin-react';

export default defineConfig(({ mode }) => {
    const env = loadEnv(mode, '.', '');
    return {
      plugins: [react()],
      define: {
        // Vite already handles import.meta.env.VITE_* variables
        // No need to define process.env variables
      },
      envPrefix: 'VITE_', // Only expose VITE_ prefixed variables to the client
      resolve: {
        alias: {
          '@': path.resolve(__dirname, '.'),
        }
      },
      build: {
        target: 'esnext',
        minify: 'terser',
        terserOptions: {
          compress: {
            drop_console: true,        // Remove console.log in production
            drop_debugger: true,       // Remove debugger statements
            dead_code: true,           // Remove unreachable code
            unused: true,              // Remove unused variables
            pure_funcs: ['console.info', 'console.debug', 'console.warn'], // Remove specific console methods
          },
          mangle: {
            safari10: true,            // Fix Safari 10 issues
          },
        },
        rollupOptions: {
          output: {
            manualChunks: {
              'vendor': ['react', 'react-dom', 'react-router-dom'],
              'animation': ['framer-motion'],
              'utilities': ['zustand', 'nanoid', 'clsx', 'tailwind-merge'],
              // Note: document-libs (pdfjs-dist, mammoth) are dynamically imported, so no manual chunk needed
            },
          },
        },
        chunkSizeWarningLimit: 500,
        reportCompressedSize: true,
        sourcemap: false,
        cssCodeSplit: true,
      },
      optimizeDeps: {
        include: ['react', 'react-dom', 'react-router-dom', 'framer-motion'],
      },
    };
});
