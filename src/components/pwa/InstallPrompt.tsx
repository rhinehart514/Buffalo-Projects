import React, { useState, useEffect } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import pwaService from '../../services/pwaService';

const InstallPrompt: React.FC = () => {
  const [showPrompt, setShowPrompt] = useState(false);
  const [showBanner, setShowBanner] = useState(false);
  const [isIOS, setIsIOS] = useState(false);
  const [isDismissed, setIsDismissed] = useState(false);

  useEffect(() => {
    // Check if prompt was previously dismissed
    const dismissed = localStorage.getItem('pwa-prompt-dismissed');
    if (dismissed) {
      setIsDismissed(true);
      return;
    }

    // Detect iOS
    const isIOSDevice = /iPad|iPhone|iPod/.test(navigator.userAgent) && !(window as any).MSStream;
    setIsIOS(isIOSDevice);

    // Listen for install available event
    const handleInstallAvailable = () => {
      if (!isDismissed) {
        setShowPrompt(true);
        // Show banner after a delay
        setTimeout(() => setShowBanner(true), 3000);
      }
    };

    window.addEventListener('pwa:installAvailable', handleInstallAvailable);

    // Check current install status
    const status = pwaService.getInstallStatus();
    if (status.canInstall && !status.isInstalled && !isDismissed) {
      setShowPrompt(true);
      setTimeout(() => setShowBanner(true), 3000);
    }

    // For iOS, show special instructions
    if (isIOSDevice && !status.isIOS && !isDismissed) {
      setShowPrompt(true);
      setShowBanner(true);
    }

    return () => {
      window.removeEventListener('pwa:installAvailable', handleInstallAvailable);
    };
  }, [isDismissed]);

  const handleInstall = async () => {
    if (isIOS) {
      // Show iOS instructions
      setShowBanner(true);
    } else {
      // Trigger install prompt
      const installed = await pwaService.promptInstall();
      if (installed) {
        setShowPrompt(false);
        setShowBanner(false);
      }
    }
  };

  const handleDismiss = () => {
    setShowBanner(false);
    setShowPrompt(false);
    setIsDismissed(true);
    localStorage.setItem('pwa-prompt-dismissed', 'true');
  };

  const handleRemindLater = () => {
    setShowBanner(false);
    // Show again in 7 days
    setTimeout(() => {
      localStorage.removeItem('pwa-prompt-dismissed');
      setIsDismissed(false);
    }, 7 * 24 * 60 * 60 * 1000);
  };

  if (!showPrompt) {return null;}

  return (
    <>
      {/* Floating Install Button */}
      <AnimatePresence>
        {showPrompt && !showBanner && (
          <motion.button
            initial={{ scale: 0, opacity: 0 }}
            animate={{ scale: 1, opacity: 1 }}
            exit={{ scale: 0, opacity: 0 }}
            whileHover={{ scale: 1.1 }}
            whileTap={{ scale: 0.9 }}
            onClick={() => setShowBanner(true)}
            className="fixed bottom-24 right-4 z-40 bg-blue-500 text-white rounded-full p-4 shadow-lg"
          >
            <svg className="w-6 h-6" fill="none" stroke="currentColor" viewBox="0 0 24 24">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 4v16m8-8l-8 8-8-8" />
            </svg>
          </motion.button>
        )}
      </AnimatePresence>

      {/* Install Banner */}
      <AnimatePresence>
        {showBanner && (
          <motion.div
            initial={{ y: '100%', opacity: 0 }}
            animate={{ y: 0, opacity: 1 }}
            exit={{ y: '100%', opacity: 0 }}
            transition={{ type: 'spring', damping: 25, stiffness: 300 }}
            className="fixed bottom-0 left-0 right-0 z-50 bg-white rounded-t-2xl shadow-2xl safe-bottom"
          >
            <div className="p-6">
              {/* Handle */}
              <div className="w-12 h-1 bg-gray-300 rounded-full mx-auto mb-4" />

              {/* Icon and Title */}
              <div className="flex items-start gap-4 mb-4">
                <div className="w-16 h-16 bg-blue-100 rounded-2xl flex items-center justify-center flex-shrink-0">
                  <span className="text-2xl">🚀</span>
                </div>
                <div>
                  <h3 className="text-lg font-semibold text-gray-900">
                    Install Buffalo Projects
                  </h3>
                  <p className="text-sm text-gray-600 mt-1">
                    Access your business canvas offline and get a native app experience
                  </p>
                </div>
              </div>

              {/* Benefits */}
              <div className="space-y-2 mb-6">
                <div className="flex items-center gap-2">
                  <svg className="w-5 h-5 text-green-500 flex-shrink-0" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M5 13l4 4L19 7" />
                  </svg>
                  <span className="text-sm text-gray-700">Works offline - perfect for dorm wifi</span>
                </div>
                <div className="flex items-center gap-2">
                  <svg className="w-5 h-5 text-green-500 flex-shrink-0" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M5 13l4 4L19 7" />
                  </svg>
                  <span className="text-sm text-gray-700">Quick access from home screen</span>
                </div>
                <div className="flex items-center gap-2">
                  <svg className="w-5 h-5 text-green-500 flex-shrink-0" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M5 13l4 4L19 7" />
                  </svg>
                  <span className="text-sm text-gray-700">No app store needed - 100% free</span>
                </div>
              </div>

              {/* iOS Instructions */}
              {isIOS ? (
                <div className="bg-blue-50 rounded-lg p-4 mb-6">
                  <p className="text-sm font-medium text-blue-900 mb-2">To install on iPhone/iPad:</p>
                  <ol className="text-sm text-blue-800 space-y-1">
                    <li className="flex items-start gap-2">
                      <span className="font-medium">1.</span>
                      <span>Tap the share button <span className="inline-block w-4 h-4 align-middle">
                        <svg viewBox="0 0 24 24" fill="none" stroke="currentColor">
                          <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M8.684 13.342C8.886 12.938 9 12.482 9 12c0-.482-.114-.938-.316-1.342m0 2.684a3 3 0 110-2.684m9.032 4.026a9.001 9.001 0 01-7.432 0m9.032-4.026A9.001 9.001 0 0112 3c-2.796 0-5.29 1.28-6.716 3.284m9.432 10.4a9.003 9.003 0 01-9.432 0" />
                        </svg>
                      </span> in Safari</span>
                    </li>
                    <li className="flex items-start gap-2">
                      <span className="font-medium">2.</span>
                      <span>Scroll down and tap "Add to Home Screen"</span>
                    </li>
                    <li className="flex items-start gap-2">
                      <span className="font-medium">3.</span>
                      <span>Tap "Add" to install</span>
                    </li>
                  </ol>
                </div>
              ) : null}

              {/* Action Buttons */}
              <div className="flex gap-3">
                {!isIOS && (
                  <button
                    onClick={handleInstall}
                    className="flex-1 py-3 bg-blue-500 text-white rounded-lg font-medium hover:bg-blue-600 transition-colors"
                  >
                    Install App
                  </button>
                )}
                <button
                  onClick={handleRemindLater}
                  className="flex-1 py-3 bg-gray-100 text-gray-700 rounded-lg font-medium hover:bg-gray-200 transition-colors"
                >
                  Maybe Later
                </button>
                {isIOS && (
                  <button
                    onClick={handleDismiss}
                    className="px-4 py-3 text-gray-500 hover:text-gray-700"
                  >
                    <svg className="w-6 h-6" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                      <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M6 18L18 6M6 6l12 12" />
                    </svg>
                  </button>
                )}
              </div>
            </div>
          </motion.div>
        )}
      </AnimatePresence>

      {/* CSS for safe area */}
      <style>{`
        .safe-bottom {
          padding-bottom: env(safe-area-inset-bottom);
        }
      `}</style>
    </>
  );
};

export default InstallPrompt;