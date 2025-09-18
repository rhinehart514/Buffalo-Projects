/**
 * PWA Service - Handles Progressive Web App functionality
 *
 * Features:
 * - Service worker registration
 * - Install prompt handling
 * - Update detection
 * - Offline detection
 */

import { createLogger } from '../utils/prodLogger';

const logger = createLogger('PWA');

class PWAService {
  private deferredPrompt: any = null;
  private isInstalled = false;
  private registration: ServiceWorkerRegistration | null = null;

  /**
   * Initialize PWA features
   */
  async init() {
    if (!this.isSupported()) {
      logger.info('Service workers not supported');
      return;
    }

    try {
      // Register service worker
      await this.registerServiceWorker();

      // Listen for install prompt
      this.setupInstallPrompt();

      // Check if already installed
      this.checkInstallStatus();

      // Setup update detection
      this.setupUpdateDetection();

      // Setup offline detection
      this.setupOfflineDetection();

      logger.info('Initialized successfully');
    } catch (error) {
      logger.error('Initialization failed', error);
    }
  }

  /**
   * Check if service workers are supported
   */
  isSupported(): boolean {
    return 'serviceWorker' in navigator;
  }

  /**
   * Register the service worker
   */
  private async registerServiceWorker() {
    try {
      this.registration = await navigator.serviceWorker.register('/service-worker.js', {
        scope: '/'
      });

      logger.info('Service Worker registered', { registration: this.registration });

      // Check for updates periodically
      setInterval(() => {
        this.registration?.update();
      }, 60000); // Check every minute

    } catch (error) {
      logger.error('Service Worker registration failed', error);
      throw error;
    }
  }

  /**
   * Setup install prompt handling
   */
  private setupInstallPrompt() {
    window.addEventListener('beforeinstallprompt', (event: any) => {
      // Prevent Chrome 67 and earlier from automatically showing the prompt
      event.preventDefault();

      // Stash the event so it can be triggered later
      this.deferredPrompt = event;

      // Notify that install is available
      this.notifyInstallAvailable();

      logger.info('Install prompt ready');
    });

    // Listen for successful install
    window.addEventListener('appinstalled', () => {
      this.isInstalled = true;
      this.deferredPrompt = null;
      logger.info('App installed successfully');

      // Track installation
      if ((window as any).gtag) {
        (window as any).gtag('event', 'pwa_installed', {
          event_category: 'PWA',
          event_label: 'Install'
        });
      }
    });
  }

  /**
   * Check if app is already installed
   */
  private checkInstallStatus() {
    // Check if running in standalone mode
    if (window.matchMedia('(display-mode: standalone)').matches) {
      this.isInstalled = true;
      logger.info('Running in standalone mode');
    }

    // iOS detection
    if ((navigator as any).standalone) {
      this.isInstalled = true;
      logger.info('Running as iOS standalone');
    }
  }

  /**
   * Notify user that install is available
   */
  private notifyInstallAvailable() {
    // Create a custom event that components can listen to
    const event = new CustomEvent('pwa:installAvailable', {
      detail: { canInstall: true }
    });
    window.dispatchEvent(event);
  }

  /**
   * Prompt user to install the app
   */
  async promptInstall(): Promise<boolean> {
    if (!this.deferredPrompt) {
      logger.info('No install prompt available');
      return false;
    }

    try {
      // Show the install prompt
      this.deferredPrompt.prompt();

      // Wait for the user to respond
      const { outcome } = await this.deferredPrompt.userChoice;

      logger.info(`User response: ${outcome}`);

      // Track the response
      if ((window as any).gtag) {
        (window as any).gtag('event', 'pwa_install_prompt', {
          event_category: 'PWA',
          event_label: outcome
        });
      }

      // Clear the prompt
      this.deferredPrompt = null;

      return outcome === 'accepted';
    } catch (error) {
      logger.error('Install prompt failed', error);
      return false;
    }
  }

  /**
   * Setup update detection
   */
  private setupUpdateDetection() {
    if (!this.registration) {return;}

    this.registration.addEventListener('updatefound', () => {
      const newWorker = this.registration?.installing;

      newWorker?.addEventListener('statechange', () => {
        if (newWorker.state === 'installed' && navigator.serviceWorker.controller) {
          // New update available
          this.notifyUpdateAvailable();
        }
      });
    });
  }

  /**
   * Notify user that an update is available
   */
  private notifyUpdateAvailable() {
    const event = new CustomEvent('pwa:updateAvailable', {
      detail: { hasUpdate: true }
    });
    window.dispatchEvent(event);

    logger.info('Update available');
  }

  /**
   * Apply update (reload the app)
   */
  applyUpdate() {
    window.location.reload();
  }

  /**
   * Setup offline detection
   */
  private setupOfflineDetection() {
    window.addEventListener('online', () => {
      this.notifyOnlineStatus(true);
    });

    window.addEventListener('offline', () => {
      this.notifyOnlineStatus(false);
    });

    // Check initial status
    this.notifyOnlineStatus(navigator.onLine);
  }

  /**
   * Notify online status change
   */
  private notifyOnlineStatus(isOnline: boolean) {
    const event = new CustomEvent('pwa:onlineStatus', {
      detail: { isOnline }
    });
    window.dispatchEvent(event);

    logger.info(`${isOnline ? 'Online' : 'Offline'}`);
  }

  /**
   * Get install status
   */
  getInstallStatus() {
    return {
      isInstalled: this.isInstalled,
      canInstall: !!this.deferredPrompt,
      isStandalone: window.matchMedia('(display-mode: standalone)').matches,
      isIOS: !!(navigator as any).standalone
    };
  }

  /**
   * Get online status
   */
  isOnline(): boolean {
    return navigator.onLine;
  }

  /**
   * Clear all caches (for debugging)
   */
  async clearCaches() {
    const cacheNames = await caches.keys();
    await Promise.all(
      cacheNames.map(cacheName => caches.delete(cacheName))
    );
    logger.info('All caches cleared');
  }

  /**
   * Unregister service worker (for debugging)
   */
  async unregister() {
    if (this.registration) {
      await this.registration.unregister();
      logger.info('Service worker unregistered');
    }
  }
}

// Export singleton instance
export default new PWAService();