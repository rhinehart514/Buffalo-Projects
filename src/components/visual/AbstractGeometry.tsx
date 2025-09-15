import React from 'react';

// Abstract geometric shapes for graphic design layout
export const GeometricShapes: React.FC<{
  className?: string;
  variant?: 'primary' | 'secondary' | 'accent';
}> = ({ className = '', variant = 'primary' }) => {
  const variants = {
    primary: {
      colors: ['#00d4ff', '#8b5cf6', '#0ea5e9'],
      opacity: [0.8, 0.6, 0.4]
    },
    secondary: {
      colors: ['#ff0080', '#fbbf24', '#00ff88'],
      opacity: [0.7, 0.5, 0.3]
    },
    accent: {
      colors: ['#8b5cf6', '#00ff88', '#00d4ff'],
      opacity: [0.9, 0.7, 0.5]
    }
  };

  const config = variants[variant];

  return (
    <div className={`absolute inset-0 overflow-hidden pointer-events-none ${className}`}>
      {/* Large background circle */}
      <div 
        className="absolute -top-32 -right-32 w-96 h-96 rounded-full"
        style={{
          background: `radial-gradient(circle, ${config.colors[0]}${Math.floor(config.opacity[0] * 255).toString(16)} 0%, transparent 70%)`,
          filter: 'blur(40px)',
          animation: 'float 20s ease-in-out infinite'
        }}
      />
      
      {/* Geometric triangle */}
      <div 
        className="absolute top-20 left-20 w-0 h-0"
        style={{
          borderLeft: '150px solid transparent',
          borderRight: '150px solid transparent',
          borderBottom: `200px solid ${config.colors[1]}${Math.floor(config.opacity[1] * 255).toString(16)}`,
          transform: 'rotate(25deg)',
          animation: 'slow-rotate 30s linear infinite'
        }}
      />
      
      {/* Abstract rectangle */}
      <div 
        className="absolute bottom-40 right-40 w-80 h-40 transform rotate-12"
        style={{
          background: `linear-gradient(135deg, ${config.colors[2]}${Math.floor(config.opacity[2] * 255).toString(16)} 0%, ${config.colors[0]}${Math.floor(config.opacity[0] * 255).toString(16)} 100%)`,
          borderRadius: '20px',
          animation: 'pulse 4s ease-in-out infinite'
        }}
      />
      
      {/* Small floating circles */}
      {Array.from({ length: 8 }, (_, i) => (
        <div
          key={i}
          className="absolute rounded-full"
          style={{
            width: Math.random() * 60 + 20,
            height: Math.random() * 60 + 20,
            left: `${Math.random() * 100}%`,
            top: `${Math.random() * 100}%`,
            background: config.colors[i % 3],
            opacity: config.opacity[i % 3],
            animation: `float ${Math.random() * 10 + 10}s ease-in-out infinite ${Math.random() * 5}s`
          }}
        />
      ))}
    </div>
  );
};

// Abstract grid pattern
export const AbstractGrid: React.FC<{
  className?: string;
}> = ({ className = '' }) => (
  <div className={`absolute inset-0 ${className}`}>
    <svg
      className="w-full h-full opacity-10"
      viewBox="0 0 100 100"
      preserveAspectRatio="none"
    >
      {/* Diagonal lines */}
      <defs>
        <pattern id="diagonalLines" patternUnits="userSpaceOnUse" width="10" height="10">
          <path d="M 0,10 l 10,-10 M -2.5,2.5 l 5,-5 M 7.5,12.5 l 5,-5" stroke="#00d4ff" strokeWidth="0.5" opacity="0.3"/>
        </pattern>
      </defs>
      <rect width="100%" height="100%" fill="url(#diagonalLines)" />
      
      {/* Abstract shapes */}
      <polygon points="20,20 40,10 60,30 40,50" fill="#8b5cf6" opacity="0.1" />
      <circle cx="80" cy="80" r="15" fill="#00ff88" opacity="0.2" />
      <rect x="10" y="70" width="30" height="20" fill="#ff0080" opacity="0.15" transform="rotate(45 25 80)" />
    </svg>
  </div>
);

// Dynamic typography with abstract elements
export const AbstractTypography: React.FC<{
  children: string;
  className?: string;
  variant?: 'hero' | 'heading' | 'accent';
}> = ({ children, className = '', variant = 'hero' }) => {
  const variants = {
    hero: {
      fontSize: 'clamp(3rem, 8vw, 8rem)',
      fontWeight: 800,
      letterSpacing: '-0.04em',
      lineHeight: 0.9
    },
    heading: {
      fontSize: 'clamp(2rem, 5vw, 4rem)',
      fontWeight: 700,
      letterSpacing: '-0.02em',
      lineHeight: 1.1
    },
    accent: {
      fontSize: 'clamp(1.5rem, 3vw, 2.5rem)',
      fontWeight: 600,
      letterSpacing: '-0.01em',
      lineHeight: 1.2
    }
  };

  const style = variants[variant];

  return (
    <div className={`relative ${className}`}>
      {/* Main text */}
      <h1 
        className="font-display text-gradient-primary relative z-10"
        style={style}
      >
        {children}
      </h1>
      
      {/* Abstract accent behind text */}
      <div 
        className="absolute inset-0 -z-10"
        style={{
          background: 'linear-gradient(135deg, rgba(0, 212, 255, 0.1) 0%, rgba(139, 92, 246, 0.1) 100%)',
          clipPath: 'polygon(0 20%, 100% 0%, 100% 80%, 0% 100%)',
          transform: 'scale(1.2) rotate(-2deg)'
        }}
      />
    </div>
  );
};

// Asymmetric card layout
export const AsymmetricCard: React.FC<{
  children: React.ReactNode;
  className?: string;
  variant?: 'tilted' | 'cut' | 'skewed';
  accent?: 'blue' | 'purple' | 'green' | 'pink';
}> = ({ children, className = '', variant = 'tilted', accent = 'blue' }) => {
  const accents = {
    blue: '#00d4ff',
    purple: '#8b5cf6',
    green: '#00ff88',
    pink: '#ff0080'
  };

  const variants = {
    tilted: {
      transform: 'rotate(-2deg)',
      clipPath: 'none'
    },
    cut: {
      transform: 'none',
      clipPath: 'polygon(0 0, calc(100% - 20px) 0, 100% 20px, 100% 100%, 20px 100%, 0 calc(100% - 20px))'
    },
    skewed: {
      transform: 'skew(-5deg, 0deg)',
      clipPath: 'none'
    }
  };

  const variantStyle = variants[variant];

  return (
    <div 
      className={`relative glass-card p-8 transition-all duration-500 hover:scale-105 ${className}`}
      style={{
        ...variantStyle,
        border: `1px solid ${accents[accent]}40`,
        boxShadow: `0 20px 40px rgba(0, 0, 0, 0.3), 0 0 0 1px ${accents[accent]}20`
      }}
    >
      {/* Accent corner */}
      <div 
        className="absolute top-0 right-0 w-16 h-16"
        style={{
          background: `linear-gradient(135deg, ${accents[accent]} 0%, transparent 100%)`,
          clipPath: 'polygon(100% 0, 0 0, 100% 100%)'
        }}
      />
      
      {/* Content */}
      <div className="relative z-10">
        {children}
      </div>
    </div>
  );
};

// Abstract button with graphic elements
export const AbstractButton: React.FC<{
  children: React.ReactNode;
  className?: string;
  variant?: 'primary' | 'secondary' | 'accent';
  onClick?: () => void;
}> = ({ children, className = '', variant = 'primary', onClick }) => {
  const variants = {
    primary: {
      background: 'linear-gradient(135deg, #00d4ff 0%, #8b5cf6 100%)',
      hoverTransform: 'translateY(-2px) scale(1.02)',
      shadow: '0 10px 30px rgba(0, 212, 255, 0.3)'
    },
    secondary: {
      background: 'linear-gradient(135deg, #8b5cf6 0%, #ff0080 100%)',
      hoverTransform: 'translateY(-2px) scale(1.02)',
      shadow: '0 10px 30px rgba(139, 92, 246, 0.3)'
    },
    accent: {
      background: 'linear-gradient(135deg, #00ff88 0%, #00d4ff 100%)',
      hoverTransform: 'translateY(-2px) scale(1.02)',
      shadow: '0 10px 30px rgba(0, 255, 136, 0.3)'
    }
  };

  const variantStyle = variants[variant];

  return (
    <button
      className={`relative px-8 py-4 rounded-xl font-heading font-semibold text-white overflow-hidden transition-all duration-300 group ${className}`}
      style={{
        background: variantStyle.background,
        boxShadow: variantStyle.shadow
      }}
      onClick={onClick}
      onMouseEnter={(e) => {
        e.currentTarget.style.transform = variantStyle.hoverTransform;
      }}
      onMouseLeave={(e) => {
        e.currentTarget.style.transform = 'translateY(0) scale(1)';
      }}
    >
      {/* Abstract shape overlay */}
      <div 
        className="absolute inset-0 opacity-0 group-hover:opacity-20 transition-opacity duration-300"
        style={{
          background: 'linear-gradient(45deg, transparent 30%, rgba(255, 255, 255, 0.5) 50%, transparent 70%)',
          animation: 'shimmer 2s ease-in-out infinite'
        }}
      />
      
      {/* Corner accent */}
      <div 
        className="absolute bottom-0 left-0 w-8 h-8 opacity-30"
        style={{
          background: 'rgba(255, 255, 255, 0.3)',
          clipPath: 'polygon(0 100%, 0 0, 100% 100%)'
        }}
      />
      
      <span className="relative z-10">{children}</span>
    </button>
  );
};

// Add keyframes for animations
export const AbstractAnimations = () => (
  <style jsx global>{`
    @keyframes slow-rotate {
      from { transform: rotate(25deg); }
      to { transform: rotate(385deg); }
    }
    
    @keyframes float {
      0%, 100% { 
        transform: translateY(0px) rotate(0deg); 
      }
      33% { 
        transform: translateY(-20px) rotate(5deg); 
      }
      66% { 
        transform: translateY(-10px) rotate(-5deg); 
      }
    }
  `}</style>
);