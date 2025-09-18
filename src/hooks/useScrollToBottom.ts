import { useRef, useEffect } from 'react';

interface UseScrollToBottomOptions {
  behavior?: ScrollBehavior;
  enabled?: boolean;
  delay?: number;
}

/**
 * Hook for automatically scrolling to bottom when content changes
 * Consolidates the duplicate scroll patterns found in AIBusinessAdvisor and AIBusinessChat
 */
export const useScrollToBottom = <T>(
  trigger: T, // The data that triggers scroll (e.g., messages array)
  options: UseScrollToBottomOptions = {}
) => {
  const {
    behavior = 'smooth',
    enabled = true,
    delay = 0
  } = options;

  const scrollRef = useRef<HTMLDivElement>(null);

  const scrollToBottom = () => {
    if (!enabled || !scrollRef.current) {return;}

    const scrollToBottomFn = () => {
      scrollRef.current?.scrollIntoView({
        behavior,
        block: 'end'
      });
    };

    if (delay > 0) {
      setTimeout(scrollToBottomFn, delay);
    } else {
      scrollToBottomFn();
    }
  };

  // Auto-scroll when trigger changes
  useEffect(() => {
    scrollToBottom();
  }, [trigger, behavior, enabled, delay]);

  // Manual scroll function
  const scrollToBottomNow = () => {
    scrollToBottom();
  };

  return {
    scrollRef,
    scrollToBottom: scrollToBottomNow
  };
};

export default useScrollToBottom;