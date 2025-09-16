import React from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import { pageVariants } from '../../lib/motion';

interface PageTransitionProps {
  children: React.ReactNode;
  className?: string;
  customVariants?: any;
}

export const PageTransition: React.FC<PageTransitionProps> = ({
  children,
  className = '',
  customVariants,
}) => {
  return (
    <AnimatePresence mode="wait">
      <motion.div
        className={className}
        initial="initial"
        animate="enter"
        exit="exit"
        variants={customVariants || pageVariants}
      >
        {children}
      </motion.div>
    </AnimatePresence>
  );
};

// Stagger container for lists and grids
interface StaggerContainerProps {
  children: React.ReactNode;
  className?: string;
  staggerDelay?: number;
  initialDelay?: number;
}

export const StaggerContainer: React.FC<StaggerContainerProps> = ({
  children,
  className = '',
  staggerDelay = 0.05,
  initialDelay = 0.1,
}) => {
  return (
    <motion.div
      className={className}
      initial="hidden"
      animate="show"
      variants={{
        hidden: { opacity: 0 },
        show: {
          opacity: 1,
          transition: {
            staggerChildren: staggerDelay,
            delayChildren: initialDelay,
          },
        },
      }}
    >
      {children}
    </motion.div>
  );
};

// Stagger item for use within StaggerContainer
interface StaggerItemProps {
  children: React.ReactNode;
  className?: string;
}

export const StaggerItem: React.FC<StaggerItemProps> = ({
  children,
  className = '',
}) => {
  return (
    <motion.div
      className={className}
      variants={{
        hidden: { 
          opacity: 0, 
          y: 20,
          scale: 0.95,
        },
        show: { 
          opacity: 1, 
          y: 0,
          scale: 1,
          transition: {
            duration: 0.4,
            ease: [0.16, 1, 0.3, 1],
          },
        },
      }}
    >
      {children}
    </motion.div>
  );
};