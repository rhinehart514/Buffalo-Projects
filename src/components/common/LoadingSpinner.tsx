import React from 'react';
import { design } from '../../design/system';

interface LoadingSpinnerProps {
  size?: 'sm' | 'md' | 'lg';
  color?: string;
  fullScreen?: boolean;
  message?: string;
}

export const LoadingSpinner: React.FC<LoadingSpinnerProps> = ({
  size = 'md',
  color = design.colors.primary[500],
  fullScreen = false,
  message
}) => {
  const sizeMap = {
    sm: { spinner: '24px', border: '2px' },
    md: { spinner: '40px', border: '3px' },
    lg: { spinner: '64px', border: '4px' }
  };

  const spinnerStyle: React.CSSProperties = {
    width: sizeMap[size].spinner,
    height: sizeMap[size].spinner,
    border: `${sizeMap[size].border} solid ${design.colors.neutral[800]}`,
    borderTop: `${sizeMap[size].border} solid ${color}`,
    borderRadius: '50%',
    animation: 'spin 0.8s linear infinite'
  };

  const content = (
    <div style={{
      display: 'flex',
      flexDirection: 'column',
      alignItems: 'center',
      gap: design.space[4]
    }}>
      <div style={spinnerStyle} />
      {message && (
        <p style={{
          color: design.colors.neutral[400],
          fontSize: design.font.size.sm,
          margin: 0
        }}>
          {message}
        </p>
      )}
    </div>
  );

  if (fullScreen) {
    return (
      <div style={{
        position: 'fixed',
        top: 0,
        left: 0,
        right: 0,
        bottom: 0,
        display: 'flex',
        alignItems: 'center',
        justifyContent: 'center',
        backgroundColor: 'rgba(0, 0, 0, 0.8)',
        backdropFilter: 'blur(4px)',
        zIndex: design.zIndex.modal
      }}>
        {content}
      </div>
    );
  }

  return content;
};

export const LoadingSkeleton: React.FC<{
  height?: string;
  width?: string;
  borderRadius?: string;
}> = ({
  height = '20px',
  width = '100%',
  borderRadius = design.radius.md
}) => {
  return (
    <div
      style={{
        height,
        width,
        borderRadius,
        background: `linear-gradient(90deg,
          ${design.colors.neutral[900]} 0%,
          ${design.colors.neutral[800]} 50%,
          ${design.colors.neutral[900]} 100%)`,
        backgroundSize: '200% 100%',
        animation: 'shimmer 1.5s infinite'
      }}
    />
  );
};

// Add keyframe animations to globals.css or inline here
const styleSheet = document.createElement("style");
styleSheet.textContent = `
  @keyframes spin {
    0% { transform: rotate(0deg); }
    100% { transform: rotate(360deg); }
  }

  @keyframes shimmer {
    0% { background-position: -200% 0; }
    100% { background-position: 200% 0; }
  }
`;
document.head.appendChild(styleSheet);

export default LoadingSpinner;