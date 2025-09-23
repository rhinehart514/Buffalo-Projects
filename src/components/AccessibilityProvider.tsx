/**
 * AccessibilityProvider Component
 * Provides global accessibility features including skip links, landmark regions,
 * screen reader announcements, and keyboard navigation enhancements
 */
import React, { useEffect, useState } from 'react';
import { useLocation } from 'react-router-dom';

interface AccessibilityProviderProps {
  children: React.ReactNode;
}

/**
 * Global accessibility provider that wraps the entire application
 * Implements WCAG 2.1 AA compliance features
 */
export const AccessibilityProvider: React.FC<AccessibilityProviderProps> = ({ children }) => {
  const location = useLocation();
  const [announcement, setAnnouncement] = useState('');

  // Announce route changes to screen readers
  useEffect(() => {
    const getPageName = (pathname: string) => {
      const routes: Record<string, string> = {
        '/': 'Home page',
        '/signin': 'Sign in page',
        '/create': 'Create project page',
        '/workspace': 'Workspace',
        '/projects': 'Public projects',
        '/about': 'About page',
        '/dashboard': 'Dashboard',
        '/profile': 'Profile page'
      };

      for (const [route, name] of Object.entries(routes)) {
        if (pathname.startsWith(route)) {
          return name;
        }
      }
      return 'Page';
    };

    const pageName = getPageName(location.pathname);
    setAnnouncement(`Navigated to ${pageName}`);
  }, [location]);

  // Global keyboard shortcuts
  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      // Alt + H: Go to home
      if (e.altKey && e.key === 'h') {
        e.preventDefault();
        window.location.href = '/';
      }

      // Alt + M: Skip to main content
      if (e.altKey && e.key === 'm') {
        e.preventDefault();
        const main = document.getElementById('main-content');
        main?.focus();
      }

      // Alt + S: Open search
      if (e.altKey && e.key === 's') {
        e.preventDefault();
        const searchInput = document.querySelector('input[type="search"]') as HTMLElement;
        searchInput?.focus();
      }
    };

    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, []);

  return (
    <>
      {/* Skip to content link for keyboard users */}
      <a
        href="#main-content"
        className="sr-only focus:not-sr-only focus:absolute focus:top-4 focus:left-4
                   bg-blue-600 text-white px-6 py-3 rounded-lg z-50 min-w-[44px] min-h-[44px]
                   flex items-center justify-center text-base font-medium
                   focus:outline-none focus:ring-2 focus:ring-blue-500"
        onFocus={(e) => {
          // Make visible when focused
          e.currentTarget.classList.remove('sr-only');
        }}
        onBlur={(e) => {
          // Hide when blurred
          e.currentTarget.classList.add('sr-only');
        }}
      >
        Skip to main content
      </a>

      {/* Screen reader live region for announcements */}
      <div
        role="status"
        aria-live="polite"
        aria-atomic="true"
        className="sr-only"
        aria-label="Page announcements"
      >
        {announcement}
      </div>

      {/* Main application with proper landmark regions */}
      <div className="min-h-screen flex flex-col">
        {/* Header landmark */}
        <header role="banner" className="relative z-40">
          {/* Navigation will be inserted here by PlatformNav */}
        </header>

        {/* Main content landmark */}
        <main
          id="main-content"
          role="main"
          className="flex-1"
          tabIndex={-1}
          aria-label="Main content"
        >
          {children}
        </main>

        {/* Footer landmark */}
        <footer role="contentinfo" className="mt-auto">
          {/* Footer content will go here */}
        </footer>
      </div>

      {/* Additional screen reader helper text */}
      <div className="sr-only" aria-live="polite">
        <p>You are on the Buffalo Projects platform.</p>
        <p>Press Alt + H to go home, Alt + M to skip to main content, Alt + S to search.</p>
      </div>
    </>
  );
};

/**
 * Utility component for making announcements to screen readers
 */
export const ScreenReaderAnnouncement: React.FC<{ message: string }> = ({ message }) => {
  return (
    <div role="alert" className="sr-only" aria-live="assertive">
      {message}
    </div>
  );
};

/**
 * Focus trap component for modals and dialogs
 */
export const FocusTrap: React.FC<{ children: React.ReactNode; active: boolean }> = ({
  children,
  active
}) => {
  useEffect(() => {
    if (!active) {
      return;
    }

    const trapContainer = document.querySelector('[data-focus-trap]') as HTMLElement;
    if (!trapContainer) {
      return;
    }

    const focusableElements = trapContainer.querySelectorAll(
      'a[href], button, textarea, input[type="text"], input[type="radio"], input[type="checkbox"], select, [tabindex]:not([tabindex="-1"])'
    );

    const firstElement = focusableElements[0] as HTMLElement;
    const lastElement = focusableElements[focusableElements.length - 1] as HTMLElement;

    const handleTabKey = (e: KeyboardEvent) => {
      if (e.key !== 'Tab') {
        return;
      }

      if (e.shiftKey) {
        if (document.activeElement === firstElement) {
          e.preventDefault();
          lastElement?.focus();
        }
      } else {
        if (document.activeElement === lastElement) {
          e.preventDefault();
          firstElement?.focus();
        }
      }
    };

    document.addEventListener('keydown', handleTabKey);
    firstElement?.focus();

    return () => {
      document.removeEventListener('keydown', handleTabKey);
    };
  }, [active]);

  return <div data-focus-trap={active}>{children}</div>;
};

export default AccessibilityProvider;