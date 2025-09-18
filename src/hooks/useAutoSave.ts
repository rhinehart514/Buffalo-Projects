import { useRef, useEffect } from 'react';
import { logger } from '../utils/logger';

interface UseAutoSaveOptions {
  delay?: number;
  onSaveStart?: () => void;
  onSaveComplete?: () => void;
  onSaveError?: (error: any) => void;
  enabled?: boolean;
}

/**
 * Hook for auto-saving data with debouncing
 * Consolidates the duplicate auto-save patterns found in BMC, Lean Canvas, and MVP Planner
 */
export const useAutoSave = <T>(
  data: T,
  onSave: (data: T) => void | Promise<void>,
  options: UseAutoSaveOptions = {}
) => {
  const {
    delay = 1000,
    onSaveStart,
    onSaveComplete,
    onSaveError,
    enabled = true
  } = options;

  const saveTimeoutRef = useRef<NodeJS.Timeout | null>(null);
  const isMountedRef = useRef(true);
  const lastSavedDataRef = useRef<T>(data);

  // Clean up on unmount
  useEffect(() => {
    return () => {
      isMountedRef.current = false;
      if (saveTimeoutRef.current) {
        clearTimeout(saveTimeoutRef.current);
      }
    };
  }, []);

  // Auto-save effect
  useEffect(() => {
    if (!enabled) {return;}

    // Skip if data hasn't changed (deep comparison for objects)
    if (JSON.stringify(data) === JSON.stringify(lastSavedDataRef.current)) {
      return;
    }

    // Clear existing timeout
    if (saveTimeoutRef.current) {
      clearTimeout(saveTimeoutRef.current);
    }

    // Set new timeout
    saveTimeoutRef.current = setTimeout(async () => {
      if (!isMountedRef.current) {return;}

      try {
        onSaveStart?.();
        logger.debug('Auto-save triggered');

        await onSave(data);
        lastSavedDataRef.current = data;

        if (isMountedRef.current) {
          onSaveComplete?.();
          logger.debug('Auto-save completed');
        }
      } catch (error) {
        if (isMountedRef.current) {
          onSaveError?.(error);
          logger.error('Auto-save failed:', error);
        }
      }
    }, delay);

    // Cleanup function
    return () => {
      if (saveTimeoutRef.current) {
        clearTimeout(saveTimeoutRef.current);
      }
    };
  }, [data, onSave, delay, enabled, onSaveStart, onSaveComplete, onSaveError]);

  // Manual save function
  const saveNow = async (): Promise<boolean> => {
    if (!enabled) {return false;}

    try {
      // Cancel pending auto-save
      if (saveTimeoutRef.current) {
        clearTimeout(saveTimeoutRef.current);
        saveTimeoutRef.current = null;
      }

      onSaveStart?.();
      await onSave(data);
      lastSavedDataRef.current = data;
      onSaveComplete?.();

      logger.debug('Manual save completed');
      return true;
    } catch (error) {
      onSaveError?.(error);
      logger.error('Manual save failed:', error);
      return false;
    }
  };

  // Check if there are unsaved changes
  const hasUnsavedChanges = JSON.stringify(data) !== JSON.stringify(lastSavedDataRef.current);

  return {
    saveNow,
    hasUnsavedChanges,
    isEnabled: enabled
  };
};

export default useAutoSave;