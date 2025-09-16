import React from 'react';

export const LiquidButton: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  return <button>{children}</button>;
};

export const MagneticContainer: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  return <div>{children}</div>;
};

export const ParallaxElement: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  return <div>{children}</div>;
};

export const TextReveal: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  return <div>{children}</div>;
};

export const MorphingBackground: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  return <div>{children}</div>;
};

export const GlitchText: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  return <div>{children}</div>;
};

export const ParticleLoader: React.FC = () => {
  return <div>Loading...</div>;
};