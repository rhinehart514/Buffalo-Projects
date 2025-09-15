import React from 'react';
import { motion } from 'framer-motion';

export type CardVariant = 'default' | 'elevated' | 'ghost' | 'glow';

interface CardProps extends React.HTMLAttributes<HTMLDivElement> {
  variant?: CardVariant;
  hover?: boolean;
  children: React.ReactNode;
  className?: string;
}

const variants = {
  default: 'bg-bg-secondary border-border-primary',
  elevated: 'bg-bg-secondary border-border-primary shadow-lg',
  ghost: 'bg-transparent border-transparent',
  glow: 'bg-bg-secondary border-buffalo-500/30 shadow-glow',
};

export const Card: React.FC<CardProps> = ({
  variant = 'default',
  hover = true,
  children,
  className = '',
  ...props
}) => {
  const baseClasses = `
    rounded-xl border transition-all duration-300 ease-out
    ${variants[variant]}
    ${className}
  `;

  return (
    <motion.div
      className={baseClasses}
      whileHover={hover ? { 
        y: -2,
        borderColor: 'rgb(59 130 246 / 0.5)',
        boxShadow: '0 10px 25px -5px rgb(0 0 0 / 0.4), 0 4px 6px -4px rgb(0 0 0 / 0.4)'
      } : undefined}
      transition={{ type: "spring", stiffness: 300, damping: 25 }}
      {...props}
    >
      {children}
    </motion.div>
  );
};

// Specialized card variants
export const WorkspaceCard: React.FC<{
  title: string;
  description?: string;
  code: string;
  createdAt: string;
  isPublic?: boolean;
  onClick?: () => void;
  className?: string;
}> = ({
  title,
  description,
  code,
  createdAt,
  isPublic = false,
  onClick,
  className = ''
}) => {
  return (
    <Card
      variant="default"
      hover={!!onClick}
      className={`p-6 cursor-pointer group ${className}`}
      onClick={onClick}
    >
      <div className="flex items-start justify-between mb-4">
        <div className="flex items-center gap-3">
          <motion.div
            className="w-10 h-10 bg-buffalo-600/20 rounded-lg flex items-center justify-center group-hover:bg-buffalo-600/30"
            whileHover={{ scale: 1.1 }}
            transition={{ type: "spring", stiffness: 400, damping: 25 }}
          >
            <span className="text-buffalo-400 font-mono font-bold text-sm">
              {code.split('-')[1]}
            </span>
          </motion.div>
          
          <div>
            <h3 className="text-lg font-semibold text-text-primary group-hover:text-buffalo-400 transition-colors">
              {title}
            </h3>
            <p className="text-sm text-text-tertiary font-mono">
              {code}
            </p>
          </div>
        </div>

        {isPublic && (
          <motion.span
            className="px-2 py-1 text-xs font-medium bg-green-500/20 text-green-400 rounded-md border border-green-500/30"
            initial={{ scale: 0, opacity: 0 }}
            animate={{ scale: 1, opacity: 1 }}
            transition={{ delay: 0.1 }}
          >
            Public
          </motion.span>
        )}
      </div>

      {description && (
        <p className="text-text-secondary text-sm mb-4 line-clamp-2">
          {description}
        </p>
      )}

      <div className="flex items-center justify-between text-xs text-text-tertiary">
        <span>Created {new Date(createdAt).toLocaleDateString()}</span>
        <motion.div
          className="opacity-0 group-hover:opacity-100 transition-opacity"
          initial={false}
        >
          <span className="text-buffalo-400">View workspace →</span>
        </motion.div>
      </div>
    </Card>
  );
};

export const FeatureCard: React.FC<{
  icon: React.ReactNode;
  title: string;
  description: string;
  status?: 'active' | 'coming-soon' | 'beta';
  className?: string;
}> = ({
  icon,
  title,
  description,
  status = 'active',
  className = ''
}) => {
  const statusColors = {
    active: 'bg-green-500/20 text-green-400 border-green-500/30',
    'coming-soon': 'bg-orange-500/20 text-orange-400 border-orange-500/30',
    beta: 'bg-purple-500/20 text-purple-400 border-purple-500/30',
  };

  const statusLabels = {
    active: 'Active',
    'coming-soon': 'Coming Soon',
    beta: 'Beta',
  };

  return (
    <Card className={`p-6 h-full ${className}`}>
      <div className="flex items-start justify-between mb-4">
        <motion.div
          className="w-12 h-12 bg-buffalo-600/20 rounded-xl flex items-center justify-center"
          whileHover={{ scale: 1.1, rotate: 5 }}
          transition={{ type: "spring", stiffness: 400, damping: 25 }}
        >
          <span className="text-buffalo-400 text-xl">
            {icon}
          </span>
        </motion.div>

        <motion.span
          className={`px-2 py-1 text-xs font-medium rounded-md border ${statusColors[status]}`}
          initial={{ scale: 0, opacity: 0 }}
          animate={{ scale: 1, opacity: 1 }}
          transition={{ delay: 0.2 }}
        >
          {statusLabels[status]}
        </motion.span>
      </div>

      <h3 className="text-lg font-semibold text-text-primary mb-2">
        {title}
      </h3>
      
      <p className="text-text-secondary text-sm leading-relaxed">
        {description}
      </p>
    </Card>
  );
};