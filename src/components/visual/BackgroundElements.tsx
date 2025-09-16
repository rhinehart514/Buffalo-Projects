import React from 'react';

// Animated mesh gradient background
export const MeshGradient: React.FC<{
  className?: string;
  intensity?: 'subtle' | 'medium' | 'intense';
}> = ({ className = '', intensity = 'medium' }) => {
  const intensityStyles = {
    subtle: 'opacity-30',
    medium: 'opacity-50', 
    intense: 'opacity-70'
  };

  return (
    <div className={`absolute inset-0 ${intensityStyles[intensity]} ${className}`}>
      <div 
        className="absolute inset-0 animate-pulse duration-[8s]"
        style={{
          background: `
            radial-gradient(circle at 20% 20%, rgba(0, 212, 255, 0.4) 0px, transparent 50%),
            radial-gradient(circle at 80% 20%, rgba(139, 92, 246, 0.4) 0px, transparent 50%),
            radial-gradient(circle at 40% 80%, rgba(0, 255, 136, 0.4) 0px, transparent 50%),
            radial-gradient(circle at 80% 80%, rgba(255, 0, 128, 0.4) 0px, transparent 50%)
          `
        }}
      />
    </div>
  );
};

// Floating geometric shapes
export const FloatingShapes: React.FC<{
  className?: string;
  count?: number;
}> = ({ className = '', count = 6 }) => {
  const shapes = Array.from({ length: count }, (_, i) => ({
    id: i,
    type: ['circle', 'square', 'triangle'][i % 3],
    size: Math.random() * 60 + 20,
    x: Math.random() * 100,
    y: Math.random() * 100,
    delay: Math.random() * 4
  }));

  return (
    <div className={`absolute inset-0 overflow-hidden pointer-events-none ${className}`}>
      {shapes.map((shape) => (
        <div
          key={shape.id}
          className="absolute animate-bounce"
          style={{
            left: `${shape.x}%`,
            top: `${shape.y}%`,
            animationDelay: `${shape.delay}s`,
            animationDuration: `${6 + Math.random() * 4}s`
          }}
        >
          {shape.type === 'circle' && (
            <div
              className="rounded-full bg-gradient-to-br from-blue-400/20 to-purple-600/20 backdrop-blur-sm"
              style={{
                width: shape.size,
                height: shape.size,
                boxShadow: '0 0 20px rgba(0, 212, 255, 0.3)'
              }}
            />
          )}
          {shape.type === 'square' && (
            <div
              className="bg-gradient-to-br from-purple-400/20 to-pink-600/20 backdrop-blur-sm transform rotate-45"
              style={{
                width: shape.size,
                height: shape.size,
                boxShadow: '0 0 20px rgba(139, 92, 246, 0.3)'
              }}
            />
          )}
          {shape.type === 'triangle' && (
            <div
              className="w-0 h-0 border-l-[15px] border-r-[15px] border-b-[25px] border-l-transparent border-r-transparent border-b-green-400/30"
              style={{
                filter: 'drop-shadow(0 0 10px rgba(0, 255, 136, 0.5))'
              }}
            />
          )}
        </div>
      ))}
    </div>
  );
};

// Electric grid pattern with animation
export const ElectricGrid: React.FC<{
  className?: string;
  animated?: boolean;
}> = ({ className = '', animated = true }) => (
  <div className={`absolute inset-0 ${className}`}>
    <svg
      className="w-full h-full opacity-20"
      xmlns="http://www.w3.org/2000/svg"
    >
      <defs>
        <pattern
          id="electric-grid"
          width="60"
          height="60"
          patternUnits="userSpaceOnUse"
        >
          <rect width="60" height="60" fill="none" />
          <circle cx="30" cy="30" r="2" fill="#00d4ff">
            {animated && (
              <animate
                attributeName="opacity"
                values="0.3;1;0.3"
                dur="3s"
                repeatCount="indefinite"
              />
            )}
          </circle>
          <path
            d="M0,30 L60,30 M30,0 L30,60"
            stroke="#00d4ff"
            strokeWidth="0.5"
            opacity="0.3"
          />
        </pattern>
        <linearGradient id="gridGrad" x1="0%" y1="0%" x2="100%" y2="100%">
          <stop offset="0%" stopColor="#00d4ff" opacity="0.1" />
          <stop offset="50%" stopColor="#8b5cf6" opacity="0.2" />
          <stop offset="100%" stopColor="#00ff88" opacity="0.1" />
        </linearGradient>
      </defs>
      <rect width="100%" height="100%" fill="url(#electric-grid)" />
      <rect width="100%" height="100%" fill="url(#gridGrad)" />
    </svg>
  </div>
);

// Neon border frame
export const NeonFrame: React.FC<{
  children: React.ReactNode;
  className?: string;
  color?: 'blue' | 'purple' | 'green' | 'pink';
  intensity?: 'low' | 'medium' | 'high';
}> = ({ children, className = '', color = 'blue', intensity = 'medium' }) => {
  const colors = {
    blue: '#00d4ff',
    purple: '#8b5cf6',
    green: '#00ff88',
    pink: '#ff0080'
  };

  const intensities = {
    low: '0 0 10px',
    medium: '0 0 20px',
    high: '0 0 30px'
  };

  return (
    <div
      className={`relative ${className}`}
      style={{
        border: `1px solid ${colors[color]}`,
        boxShadow: `${intensities[intensity]} ${colors[color]}40`,
        borderRadius: '8px'
      }}
    >
      {children}
      <div
        className="absolute inset-0 pointer-events-none rounded-lg"
        style={{
          background: `linear-gradient(45deg, transparent 30%, ${colors[color]}20 50%, transparent 70%)`,
          animation: 'shimmer 3s ease-in-out infinite'
        }}
      />
    </div>
  );
};

// Holographic text effect
export const HolographicText: React.FC<{
  children: string;
  className?: string;
  animated?: boolean;
}> = ({ children, className = '', animated = true }) => (
  <div className={`relative ${className}`}>
    <span
      className="block font-display font-bold text-transparent bg-clip-text"
      style={{
        background: 'linear-gradient(45deg, #00d4ff, #8b5cf6, #00ff88, #ff0080)',
        backgroundSize: '300% 300%',
        WebkitBackgroundClip: 'text',
        WebkitTextFillColor: 'transparent',
        animation: animated ? 'gradientShift 4s ease infinite' : undefined
      }}
    >
      {children}
    </span>
    <span
      className="absolute inset-0 block font-display font-bold text-white opacity-50"
      style={{
        textShadow: '0 0 30px rgba(255, 255, 255, 0.8)',
        filter: 'blur(2px)'
      }}
    >
      {children}
    </span>
  </div>
);

// Particle field background
export const ParticleField: React.FC<{
  className?: string;
  particleCount?: number;
  color?: string;
}> = ({ className = '', particleCount = 50, color = '#00d4ff' }) => {
  const particles = Array.from({ length: particleCount }, (_, i) => ({
    id: i,
    size: Math.random() * 3 + 1,
    x: Math.random() * 100,
    y: Math.random() * 100,
    delay: Math.random() * 5,
    duration: Math.random() * 10 + 10
  }));

  return (
    <div className={`absolute inset-0 overflow-hidden pointer-events-none ${className}`}>
      {particles.map((particle) => (
        <div
          key={particle.id}
          className="absolute rounded-full animate-pulse opacity-30"
          style={{
            left: `${particle.x}%`,
            top: `${particle.y}%`,
            width: particle.size,
            height: particle.size,
            backgroundColor: color,
            boxShadow: `0 0 ${particle.size * 4}px ${color}`,
            animationDelay: `${particle.delay}s`,
            animationDuration: `${particle.duration}s`
          }}
        />
      ))}
    </div>
  );
};

// Cyber grid overlay
export const CyberOverlay: React.FC<{
  className?: string;
}> = ({ className = '' }) => (
  <div className={`absolute inset-0 pointer-events-none ${className}`}>
    <div className="absolute inset-0 bg-gradient-to-br from-transparent via-blue-500/5 to-purple-500/5" />
    <div className="absolute inset-0 bg-[url('data:image/svg+xml,%3Csvg%20width%3D%2260%22%20height%3D%2260%22%20viewBox%3D%220%200%2060%2060%22%20xmlns%3D%22http%3A//www.w3.org/2000/svg%22%3E%3Cg%20fill%3D%22none%22%20fill-rule%3D%22evenodd%22%3E%3Cg%20fill%3D%22%2300d4ff%22%20fill-opacity%3D%220.05%22%3E%3Ccircle%20cx%3D%2230%22%20cy%3D%2230%22%20r%3D%222%22/%3E%3C/g%3E%3C/g%3E%3C/svg%3E')] animate-pulse" />
  </div>
);

// Add keyframes to globals.css
export const AnimationStyles = () => (
  <style jsx global>{`
    @keyframes shimmer {
      0%, 100% { transform: translateX(-100%); }
      50% { transform: translateX(100%); }
    }
    
    @keyframes gradientShift {
      0%, 100% { background-position: 0% 50%; }
      50% { background-position: 100% 50%; }
    }
    
    @keyframes neonPulse {
      0%, 100% { 
        box-shadow: 0 0 5px currentColor, 0 0 10px currentColor, 0 0 15px currentColor;
      }
      50% { 
        box-shadow: 0 0 10px currentColor, 0 0 20px currentColor, 0 0 30px currentColor;
      }
    }
  `}</style>
);