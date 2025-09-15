import React from 'react';
import { motion } from 'framer-motion';
import { theme } from '../../styles/theme';

export type ButtonVariant = 'primary' | 'secondary' | 'ghost' | 'buffalo';
export type ButtonSize = 'sm' | 'md' | 'lg';

interface ButtonProps extends React.ButtonHTMLAttributes<HTMLButtonElement> {
  variant?: ButtonVariant;
  size?: ButtonSize;
  loading?: boolean;
  icon?: React.ReactNode;
  iconPosition?: 'left' | 'right';
  children: React.ReactNode;
}

const variants = {
  primary: 'bg-white text-black border-white hover:bg-gray-100 hover:border-gray-100',
  secondary: 'bg-zinc-900 text-white border-zinc-800 hover:bg-zinc-800 hover:border-blue-500',
  ghost: 'bg-transparent text-zinc-400 border-transparent hover:bg-zinc-800 hover:text-white',
  buffalo: 'bg-buffalo-600 text-white border-buffalo-600 hover:bg-buffalo-700 hover:border-buffalo-700 shadow-md hover:shadow-lg hover:shadow-buffalo-600/25',
};

const sizes = {
  sm: 'px-3 py-1.5 text-sm',
  md: 'px-4 py-2 text-sm',
  lg: 'px-6 py-3 text-base',
};

export const Button: React.FC<ButtonProps> = ({
  variant = 'secondary',
  size = 'md',
  loading = false,
  icon,
  iconPosition = 'left',
  disabled,
  className = '',
  children,
  ...props
}) => {
  const baseClasses = `
    inline-flex items-center justify-center gap-2 
    font-medium rounded-lg border transition-all duration-200 
    focus:outline-none focus:ring-2 focus:ring-buffalo-500 focus:ring-offset-2 focus:ring-offset-black
    disabled:opacity-50 disabled:cursor-not-allowed disabled:hover:bg-current
    relative overflow-hidden
  `;

  const variantClasses = variants[variant];
  const sizeClasses = sizes[size];
  
  return (
    <motion.button
      className={`${baseClasses} ${variantClasses} ${sizeClasses} ${className}`}
      disabled={disabled || loading}
      whileTap={{ scale: disabled ? 1 : 0.98 }}
      whileHover={{ scale: disabled ? 1 : 1.02 }}
      transition={{ type: "spring", stiffness: 400, damping: 25 }}
      {...props}
    >
      {/* Loading spinner */}
      {loading && (
        <motion.div
          className="absolute inset-0 flex items-center justify-center bg-inherit"
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          transition={{ duration: 0.15 }}
        >
          <motion.div
            className="w-4 h-4 border-2 border-current border-t-transparent rounded-full"
            animate={{ rotate: 360 }}
            transition={{ duration: 1, repeat: Infinity, ease: "linear" }}
          />
        </motion.div>
      )}
      
      {/* Content */}
      <motion.div
        className={`flex items-center gap-2 ${loading ? 'opacity-0' : 'opacity-100'}`}
        transition={{ duration: 0.15 }}
      >
        {icon && iconPosition === 'left' && (
          <span className="flex items-center">{icon}</span>
        )}
        
        <span>{children}</span>
        
        {icon && iconPosition === 'right' && (
          <span className="flex items-center">{icon}</span>
        )}
      </motion.div>
      
      {/* Hover effect overlay */}
      <motion.div
        className="absolute inset-0 bg-white/10 opacity-0"
        whileHover={{ opacity: variant === 'buffalo' ? 1 : 0 }}
        transition={{ duration: 0.2 }}
      />
    </motion.button>
  );
};

// Icon Button variant for minimal actions
export const IconButton: React.FC<{
  icon: React.ReactNode;
  size?: ButtonSize;
  variant?: ButtonVariant;
  className?: string;
} & React.ButtonHTMLAttributes<HTMLButtonElement>> = ({
  icon,
  size = 'md',
  variant = 'ghost',
  className = '',
  ...props
}) => {
  const sizeMap = {
    sm: 'w-8 h-8',
    md: 'w-10 h-10', 
    lg: 'w-12 h-12',
  };

  return (
    <motion.button
      className={`
        ${sizeMap[size]} flex items-center justify-center rounded-lg border
        ${variants[variant]} 
        focus:outline-none focus:ring-2 focus:ring-buffalo-500 focus:ring-offset-2 focus:ring-offset-black
        disabled:opacity-50 disabled:cursor-not-allowed
        transition-all duration-200
        ${className}
      `}
      whileTap={{ scale: 0.95 }}
      whileHover={{ scale: 1.05 }}
      transition={{ type: "spring", stiffness: 400, damping: 25 }}
      {...props}
    >
      {icon}
    </motion.button>
  );
};