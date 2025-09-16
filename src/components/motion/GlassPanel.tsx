import React from 'react';
import { motion, MotionProps } from 'framer-motion';

interface GlassPanelProps extends MotionProps {
  children: React.ReactNode;
  className?: string;
  blur?: 'sm' | 'md' | 'lg' | 'xl';
  opacity?: number;
  borderGlow?: boolean;
}

export const GlassPanel: React.FC<GlassPanelProps> = ({
  children,
  className = '',
  blur = 'md',
  opacity = 0.7,
  borderGlow = false,
  ...motionProps
}) => {
  const blurValues = {
    sm: 'backdrop-blur-sm',
    md: 'backdrop-blur-md',
    lg: 'backdrop-blur-lg',
    xl: 'backdrop-blur-xl',
  };
  
  return (
    <motion.div
      className={`
        relative overflow-hidden rounded-2xl
        border border-white/10
        ${blurValues[blur]}
        ${className}
      `}
      style={{
        backgroundColor: `rgba(17, 17, 17, ${opacity})`,
        boxShadow: borderGlow 
          ? '0 0 40px rgba(0, 112, 243, 0.1), inset 0 0 40px rgba(0, 112, 243, 0.05)'
          : '0 8px 32px rgba(0, 0, 0, 0.3)',
      }}
      whileHover={borderGlow ? {
        boxShadow: '0 0 60px rgba(0, 112, 243, 0.2), inset 0 0 40px rgba(0, 112, 243, 0.08)',
      } : undefined}
      transition={{ duration: 0.3 }}
      {...motionProps}
    >
      {/* Noise texture overlay for premium feel */}
      <div 
        className="absolute inset-0 opacity-[0.03] pointer-events-none"
        style={{
          backgroundImage: `url("data:image/svg+xml,%3Csvg width='100' height='100' xmlns='http://www.w3.org/2000/svg'%3E%3Cfilter id='noise'%3E%3CfeTurbulence type='fractalNoise' baseFrequency='0.9' numOctaves='4' /%3E%3C/filter%3E%3Crect width='100' height='100' filter='url(%23noise)' /%3E%3C/svg%3E")`,
        }}
      />
      
      {/* Gradient overlay */}
      <div 
        className="absolute inset-0 opacity-30 pointer-events-none"
        style={{
          background: 'radial-gradient(circle at top right, rgba(0, 112, 243, 0.1), transparent 50%)',
        }}
      />
      
      {/* Content */}
      <div className="relative z-10">
        {children}
      </div>
    </motion.div>
  );
};