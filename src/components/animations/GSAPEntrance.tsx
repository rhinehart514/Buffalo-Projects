import React, { useEffect, useRef } from 'react';
import { gsap } from 'gsap';
import { ScrollTrigger } from 'gsap/ScrollTrigger';

// Register ScrollTrigger plugin
if (typeof window !== 'undefined') {
  gsap.registerPlugin(ScrollTrigger);
}

interface GSAPEntranceProps {
  children: React.ReactNode;
  animation?: 'fadeUp' | 'fadeIn' | 'scaleIn' | 'slideLeft' | 'slideRight' | 'stagger';
  delay?: number;
  duration?: number;
  trigger?: boolean; // Use scroll trigger
  className?: string;
}

export const GSAPEntrance: React.FC<GSAPEntranceProps> = ({
  children,
  animation = 'fadeUp',
  delay = 0,
  duration = 0.8,
  trigger = false,
  className = '',
}) => {
  const elementRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const element = elementRef.current;
    if (!element) return;

    // Set initial state
    const initialState = getInitialState(animation);
    gsap.set(element, initialState);

    // Create animation
    const animationConfig = getAnimationConfig(animation, duration, delay);
    
    if (trigger) {
      // Scroll-triggered animation
      gsap.to(element, {
        ...animationConfig,
        scrollTrigger: {
          trigger: element,
          start: 'top 80%',
          toggleActions: 'play none none reverse',
        },
      });
    } else {
      // Immediate animation
      gsap.to(element, animationConfig);
    }

    return () => {
      ScrollTrigger.getAll().forEach(st => st.kill());
    };
  }, [animation, delay, duration, trigger]);

  return (
    <div ref={elementRef} className={className}>
      {children}
    </div>
  );
};

// Stagger children animation
export const GSAPStagger: React.FC<{
  children: React.ReactNode;
  stagger?: number;
  animation?: 'fadeUp' | 'fadeIn' | 'scaleIn';
  duration?: number;
  trigger?: boolean;
  className?: string;
}> = ({
  children,
  stagger = 0.1,
  animation = 'fadeUp',
  duration = 0.6,
  trigger = false,
  className = '',
}) => {
  const containerRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const container = containerRef.current;
    if (!container) return;

    const childElements = container.children;
    if (childElements.length === 0) return;

    // Set initial state for all children
    const initialState = getInitialState(animation);
    gsap.set(childElements, initialState);

    // Create staggered animation
    const animationConfig = getAnimationConfig(animation, duration, 0);
    
    if (trigger) {
      gsap.to(childElements, {
        ...animationConfig,
        stagger: stagger,
        scrollTrigger: {
          trigger: container,
          start: 'top 80%',
          toggleActions: 'play none none reverse',
        },
      });
    } else {
      gsap.to(childElements, {
        ...animationConfig,
        stagger: stagger,
      });
    }

    return () => {
      ScrollTrigger.getAll().forEach(st => st.kill());
    };
  }, [stagger, animation, duration, trigger]);

  return (
    <div ref={containerRef} className={className}>
      {children}
    </div>
  );
};

// Hero entrance animation - specifically for landing page
export const HeroEntrance: React.FC<{
  children: React.ReactNode;
  className?: string;
}> = ({ children, className = '' }) => {
  const containerRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const container = containerRef.current;
    if (!container) return;

    const elements = container.querySelectorAll('[data-gsap]');
    
    // Set initial states
    gsap.set(elements, {
      opacity: 0,
      y: 50,
      scale: 0.95,
    });

    // Create timeline for orchestrated entrance
    const tl = gsap.timeline({ delay: 0.2 });

    elements.forEach((element, index) => {
      const animationType = element.getAttribute('data-gsap');
      
      switch (animationType) {
        case 'title':
          tl.to(element, {
            opacity: 1,
            y: 0,
            scale: 1,
            duration: 1,
            ease: 'power3.out',
          }, index * 0.1);
          break;
        case 'subtitle':
          tl.to(element, {
            opacity: 1,
            y: 0,
            scale: 1,
            duration: 0.8,
            ease: 'power2.out',
          }, 0.3);
          break;
        case 'cta':
          tl.to(element, {
            opacity: 1,
            y: 0,
            scale: 1,
            duration: 0.6,
            ease: 'back.out(1.7)',
          }, 0.6);
          break;
        default:
          tl.to(element, {
            opacity: 1,
            y: 0,
            scale: 1,
            duration: 0.6,
            ease: 'power2.out',
          }, index * 0.1);
      }
    });

    return () => {
      tl.kill();
    };
  }, []);

  return (
    <div ref={containerRef} className={className}>
      {children}
    </div>
  );
};

// Utility functions
function getInitialState(animation: string) {
  switch (animation) {
    case 'fadeUp':
      return { opacity: 0, y: 30 };
    case 'fadeIn':
      return { opacity: 0 };
    case 'scaleIn':
      return { opacity: 0, scale: 0.9 };
    case 'slideLeft':
      return { opacity: 0, x: 50 };
    case 'slideRight':
      return { opacity: 0, x: -50 };
    default:
      return { opacity: 0, y: 30 };
  }
}

function getAnimationConfig(animation: string, duration: number, delay: number) {
  const baseConfig = {
    duration,
    delay,
    ease: 'power3.out',
  };

  switch (animation) {
    case 'fadeUp':
      return { ...baseConfig, opacity: 1, y: 0 };
    case 'fadeIn':
      return { ...baseConfig, opacity: 1 };
    case 'scaleIn':
      return { ...baseConfig, opacity: 1, scale: 1, ease: 'back.out(1.7)' };
    case 'slideLeft':
      return { ...baseConfig, opacity: 1, x: 0 };
    case 'slideRight':
      return { ...baseConfig, opacity: 1, x: 0 };
    default:
      return { ...baseConfig, opacity: 1, y: 0 };
  }
}