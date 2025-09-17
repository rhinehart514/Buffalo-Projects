import React from 'react';

export interface IconProps {
  size?: number | string;
  className?: string;
  color?: string;
}

// Modern geometric icons with electric styling
export const ElectricBolt: React.FC<IconProps> = ({
  size = 24,
  className = '',
  color = 'currentColor'
}) => (
  <svg 
    width={size} 
    height={size} 
    viewBox="0 0 24 24" 
    fill="none" 
    className={className}
  >
    <path 
      d="M13 2L4.09 12.5H10L11 22L19.91 11.5H14L13 2Z" 
      fill={color}
      stroke={color}
      strokeWidth="0.5"
    />
    <defs>
      <filter id="glow">
        <feGaussianBlur stdDeviation="3" result="coloredBlur"/>
        <feMerge>
          <feMergeNode in="coloredBlur"/>
          <feMergeNode in="SourceGraphic"/>
        </feMerge>
      </filter>
    </defs>
  </svg>
);

export const RocketLaunch: React.FC<IconProps> = ({
  size = 24,
  className = '',
  color = 'currentColor'
}) => (
  <svg 
    width={size} 
    height={size} 
    viewBox="0 0 24 24" 
    fill="none" 
    className={className}
  >
    <path 
      d="M12.75 2.75C12.75 2.33579 12.4142 2 12 2C11.5858 2 11.25 2.33579 11.25 2.75V5.25C11.25 5.66421 11.5858 6 12 6C12.4142 6 12.75 5.66421 12.75 5.25V2.75Z"
      fill={color}
    />
    <path 
      d="M6.75 9.25C6.33579 9.25 6 9.58579 6 10C6 10.4142 6.33579 10.75 6.75 10.75H9.25C9.66421 10.75 10 10.4142 10 10C10 9.58579 9.66421 9.25 9.25 9.25H6.75Z"
      fill={color}
    />
    <path 
      d="M14 9.25C13.5858 9.25 13.25 9.58579 13.25 10C13.25 10.4142 13.5858 10.75 14 10.75H16.5C16.9142 10.75 17.25 10.4142 17.25 10C17.25 9.58579 16.9142 9.25 16.5 9.25H14Z"
      fill={color}
    />
    <path 
      d="M12.75 14.75C12.75 14.3358 12.4142 14 12 14C11.5858 14 11.25 14.3358 11.25 14.75V17.25C11.25 17.6642 11.5858 18 12 18C12.4142 18 12.75 17.6642 12.75 17.25V14.75Z"
      fill={color}
    />
    <circle cx="12" cy="10" r="6" stroke={color} strokeWidth="1.5" fill="none" />
  </svg>
);

export const CyberGrid: React.FC<IconProps> = ({
  size = 24,
  className = '',
  color: _color = 'currentColor'
}) => (
  <svg 
    width={size} 
    height={size} 
    viewBox="0 0 24 24" 
    fill="none" 
    className={className}
  >
    <defs>
      <linearGradient id="cyberGrad" x1="0%" y1="0%" x2="100%" y2="100%">
        <stop offset="0%" stopColor="#00d4ff" />
        <stop offset="100%" stopColor="#8b5cf6" />
      </linearGradient>
    </defs>
    <rect x="2" y="2" width="6" height="6" rx="1" stroke="url(#cyberGrad)" strokeWidth="1.5" fill="none" />
    <rect x="10" y="2" width="6" height="6" rx="1" stroke="url(#cyberGrad)" strokeWidth="1.5" fill="none" />
    <rect x="18" y="2" width="4" height="6" rx="1" stroke="url(#cyberGrad)" strokeWidth="1.5" fill="none" />
    <rect x="2" y="10" width="6" height="6" rx="1" stroke="url(#cyberGrad)" strokeWidth="1.5" fill="none" />
    <rect x="10" y="10" width="6" height="6" rx="1" fill="url(#cyberGrad)" opacity="0.3" />
    <rect x="18" y="10" width="4" height="6" rx="1" stroke="url(#cyberGrad)" strokeWidth="1.5" fill="none" />
    <rect x="2" y="18" width="6" height="4" rx="1" stroke="url(#cyberGrad)" strokeWidth="1.5" fill="none" />
    <rect x="10" y="18" width="6" height="4" rx="1" stroke="url(#cyberGrad)" strokeWidth="1.5" fill="none" />
    <rect x="18" y="18" width="4" height="4" rx="1" stroke="url(#cyberGrad)" strokeWidth="1.5" fill="none" />
  </svg>
);

export const NeonTarget: React.FC<IconProps> = ({ 
  size = 24, 
  className = '', 
  color: _color = 'currentColor'
}) => (
  <svg 
    width={size} 
    height={size} 
    viewBox="0 0 24 24" 
    fill="none" 
    className={className}
  >
    <defs>
      <filter id="neonGlow">
        <feGaussianBlur stdDeviation="2" result="coloredBlur"/>
        <feMerge>
          <feMergeNode in="coloredBlur"/>
          <feMergeNode in="SourceGraphic"/>
        </feMerge>
      </filter>
    </defs>
    <circle cx="12" cy="12" r="10" stroke="#00d4ff" strokeWidth="1.5" fill="none" filter="url(#neonGlow)" />
    <circle cx="12" cy="12" r="6" stroke="#00ff88" strokeWidth="1.5" fill="none" filter="url(#neonGlow)" />
    <circle cx="12" cy="12" r="2" fill="#ff0080" filter="url(#neonGlow)" />
  </svg>
);

export const ElectricBrain: React.FC<IconProps> = ({ 
  size = 24, 
  className = '', 
  color: _color = 'currentColor'
}) => (
  <svg 
    width={size} 
    height={size} 
    viewBox="0 0 24 24" 
    fill="none" 
    className={className}
  >
    <defs>
      <linearGradient id="brainGrad" x1="0%" y1="0%" x2="100%" y2="100%">
        <stop offset="0%" stopColor="#8b5cf6" />
        <stop offset="50%" stopColor="#00d4ff" />
        <stop offset="100%" stopColor="#00ff88" />
      </linearGradient>
    </defs>
    <path 
      d="M9.5 2C7.01 2 5 4.01 5 6.5C5 7.14 5.14 7.75 5.38 8.3C4.55 8.69 4 9.5 4 10.5C4 11.88 5.12 13 6.5 13H17.5C18.88 13 20 11.88 20 10.5C20 9.5 19.45 8.69 18.62 8.3C18.86 7.75 19 7.14 19 6.5C19 4.01 16.99 2 14.5 2C13.56 2 12.67 2.26 11.89 2.71C11.11 2.26 10.44 2 9.5 2Z"
      stroke="url(#brainGrad)" 
      strokeWidth="1.5" 
      fill="none"
    />
    <path 
      d="M8 15V19C8 20.66 9.34 22 11 22H13C14.66 22 16 20.66 16 19V15"
      stroke="url(#brainGrad)" 
      strokeWidth="1.5" 
      fill="none"
    />
    <circle cx="10" cy="8" r="0.5" fill="url(#brainGrad)" />
    <circle cx="14" cy="8" r="0.5" fill="url(#brainGrad)" />
  </svg>
);

export const DataFlow: React.FC<IconProps> = ({ 
  size = 24, 
  className = '', 
  color: _color = 'currentColor'
}) => (
  <svg 
    width={size} 
    height={size} 
    viewBox="0 0 24 24" 
    fill="none" 
    className={className}
  >
    <defs>
      <linearGradient id="flowGrad" x1="0%" y1="0%" x2="100%" y2="0%">
        <stop offset="0%" stopColor="#00d4ff" />
        <stop offset="50%" stopColor="#8b5cf6" />
        <stop offset="100%" stopColor="#ff0080" />
      </linearGradient>
    </defs>
    <path 
      d="M2 7L6 3L10 7M2 17L6 21L10 17"
      stroke="url(#flowGrad)" 
      strokeWidth="2" 
      strokeLinecap="round" 
      strokeLinejoin="round"
      fill="none"
    />
    <path 
      d="M14 7L18 3L22 7M14 17L18 21L22 17"
      stroke="url(#flowGrad)" 
      strokeWidth="2" 
      strokeLinecap="round" 
      strokeLinejoin="round"
      fill="none"
    />
    <path 
      d="M10 12H14"
      stroke="url(#flowGrad)" 
      strokeWidth="2" 
      strokeLinecap="round"
      fill="none"
    >
      <animate 
        attributeName="stroke-dasharray" 
        values="0,10;10,0;0,10" 
        dur="2s" 
        repeatCount="indefinite"
      />
    </path>
  </svg>
);

// Animated loading spinner
export const ElectricSpinner: React.FC<IconProps> = ({ 
  size = 24, 
  className = '', 
  color: _color = 'currentColor'
}) => (
  <svg 
    width={size} 
    height={size} 
    viewBox="0 0 24 24" 
    fill="none" 
    className={`animate-spin ${className}`}
  >
    <circle 
      cx="12" 
      cy="12" 
      r="10" 
      stroke="#1f1f26" 
      strokeWidth="4"
    />
    <path 
      d="M4 12a8 8 0 018-8V2.5" 
      stroke="url(#spinnerGrad)" 
      strokeWidth="4" 
      strokeLinecap="round"
    />
    <defs>
      <linearGradient id="spinnerGrad" x1="0%" y1="0%" x2="100%" y2="0%">
        <stop offset="0%" stopColor="#00d4ff" />
        <stop offset="100%" stopColor="#8b5cf6" />
      </linearGradient>
    </defs>
  </svg>
);

// Status indicators
export const StatusDot: React.FC<{
  status: 'active' | 'beta' | 'coming-soon' | 'error';
  size?: number;
  className?: string;
}> = ({ status, size = 8, className = '' }) => {
  const colors = {
    active: '#00ff88',
    beta: '#8b5cf6', 
    'coming-soon': '#fbbf24',
    error: '#ff4757'
  };

  return (
    <div 
      className={`rounded-full ${className}`}
      style={{
        width: size,
        height: size,
        backgroundColor: colors[status],
        boxShadow: `0 0 ${size * 2}px ${colors[status]}40`
      }}
    />
  );
};

// Buffalo logo component
export const BuffaloLogo: React.FC<IconProps> = ({ 
  size = 32, 
  className = '' 
}) => (
  <div className={`relative ${className}`}>
    <svg 
      width={size} 
      height={size} 
      viewBox="0 0 32 32" 
      fill="none"
    >
      <defs>
        <linearGradient id="logoGrad" x1="0%" y1="0%" x2="100%" y2="100%">
          <stop offset="0%" stopColor="#00d4ff" />
          <stop offset="100%" stopColor="#8b5cf6" />
        </linearGradient>
      </defs>
      <rect 
        x="2" 
        y="2" 
        width="28" 
        height="28" 
        rx="6" 
        fill="url(#logoGrad)"
      />
      <text 
        x="16" 
        y="22" 
        textAnchor="middle" 
        fill="white" 
        fontSize="14" 
        fontWeight="700"
        fontFamily="Inter"
      >
        B
      </text>
    </svg>
  </div>
);