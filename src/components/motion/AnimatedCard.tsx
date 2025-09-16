import React from 'react';
import { motion, MotionProps } from 'framer-motion';
import { cardVariants } from '../../lib/motion';

interface AnimatedCardProps extends MotionProps {
  children: React.ReactNode;
  className?: string;
  onClick?: () => void;
  glowOnHover?: boolean;
  liftOnHover?: boolean;
}

export const AnimatedCard: React.FC<AnimatedCardProps> = ({
  children,
  className = '',
  onClick,
  glowOnHover = false,
  liftOnHover = true,
  ...motionProps
}) => {
  return (
    <motion.div
      className={`
        relative bg-white dark:bg-gray-900 rounded-xl 
        border border-gray-200 dark:border-gray-800
        overflow-hidden cursor-pointer
        ${className}
      `}
      variants={liftOnHover ? cardVariants : undefined}
      initial="rest"
      whileHover="hover"
      whileTap="tap"
      onClick={onClick}
      {...motionProps}
    >
      {/* Glow effect overlay */}
      {glowOnHover && (
        <motion.div
          className="absolute inset-0 opacity-0 pointer-events-none"
          style={{
            background: 'radial-gradient(circle at center, rgba(0, 112, 243, 0.1) 0%, transparent 70%)',
          }}
          whileHover={{ opacity: 1 }}
          transition={{ duration: 0.3 }}
        />
      )}
      
      {/* Card content */}
      <div className="relative z-10">
        {children}
      </div>
      
      {/* Hover border glow */}
      {glowOnHover && (
        <motion.div
          className="absolute inset-0 rounded-xl pointer-events-none"
          style={{
            boxShadow: '0 0 0 1px transparent',
          }}
          whileHover={{
            boxShadow: '0 0 0 1px rgba(0, 112, 243, 0.5)',
          }}
          transition={{ duration: 0.3 }}
        />
      )}
    </motion.div>
  );
};