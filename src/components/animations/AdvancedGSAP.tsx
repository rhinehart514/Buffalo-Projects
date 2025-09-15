import React, { useEffect, useRef } from 'react';
import { gsap } from 'gsap';
import { ScrollTrigger } from 'gsap/ScrollTrigger';

if (typeof window !== 'undefined') {
  gsap.registerPlugin(ScrollTrigger);
}

// Liquid morphing button effect
export const LiquidButton: React.FC<{
  children: React.ReactNode;
  className?: string;
  onClick?: () => void;
}> = ({ children, className = '', onClick }) => {
  const buttonRef = useRef<HTMLButtonElement>(null);
  const liquidRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (!buttonRef.current || !liquidRef.current) return;

    const button = buttonRef.current;
    const liquid = liquidRef.current;

    const handleMouseEnter = () => {
      gsap.to(liquid, {
        scale: 1,
        opacity: 1,
        duration: 0.4,
        ease: "power2.out",
      });
    };

    const handleMouseLeave = () => {
      gsap.to(liquid, {
        scale: 0,
        opacity: 0,
        duration: 0.4,
        ease: "power2.out",
      });
    };

    const handleClick = () => {
      // Ripple effect on click
      gsap.fromTo(liquid, 
        { scale: 1 },
        { 
          scale: 1.5, 
          opacity: 0,
          duration: 0.6,
          ease: "power2.out",
          onComplete: () => {
            gsap.set(liquid, { scale: 0, opacity: 0 });
          }
        }
      );
      
      if (onClick) onClick();
    };

    button.addEventListener('mouseenter', handleMouseEnter);
    button.addEventListener('mouseleave', handleMouseLeave);
    button.addEventListener('click', handleClick);

    return () => {
      button.removeEventListener('mouseenter', handleMouseEnter);
      button.removeEventListener('mouseleave', handleMouseLeave);
      button.removeEventListener('click', handleClick);
    };
  }, [onClick]);

  return (
    <button ref={buttonRef} className={`relative overflow-hidden ${className}`}>
      <div
        ref={liquidRef}
        className="absolute inset-0 bg-gradient-to-r from-buffalo-400 to-buffalo-600 opacity-0 scale-0 rounded-lg"
        style={{ transformOrigin: 'center' }}
      />
      <span className="relative z-10">{children}</span>
    </button>
  );
};

// Magnetic attraction effect
export const MagneticContainer: React.FC<{
  children: React.ReactNode;
  className?: string;
  strength?: number;
}> = ({ children, className = '', strength = 0.1 }) => {
  const containerRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (!containerRef.current) return;

    const container = containerRef.current;

    const handleMouseMove = (e: MouseEvent) => {
      const rect = container.getBoundingClientRect();
      const centerX = rect.left + rect.width / 2;
      const centerY = rect.top + rect.height / 2;
      
      const deltaX = (e.clientX - centerX) * strength;
      const deltaY = (e.clientY - centerY) * strength;
      
      gsap.to(container, {
        x: deltaX,
        y: deltaY,
        duration: 0.3,
        ease: "power2.out",
      });
    };

    const handleMouseLeave = () => {
      gsap.to(container, {
        x: 0,
        y: 0,
        duration: 0.8,
        ease: "elastic.out(1, 0.5)",
      });
    };

    container.addEventListener('mousemove', handleMouseMove);
    container.addEventListener('mouseleave', handleMouseLeave);

    return () => {
      container.removeEventListener('mousemove', handleMouseMove);
      container.removeEventListener('mouseleave', handleMouseLeave);
    };
  }, [strength]);

  return (
    <div ref={containerRef} className={className}>
      {children}
    </div>
  );
};

// Parallax scroll effect
export const ParallaxElement: React.FC<{
  children: React.ReactNode;
  className?: string;
  speed?: number;
  direction?: 'up' | 'down' | 'left' | 'right';
}> = ({ children, className = '', speed = 0.5, direction = 'up' }) => {
  const elementRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (!elementRef.current) return;

    const element = elementRef.current;

    const getTransform = (progress: number) => {
      const distance = progress * speed * 100;
      
      switch (direction) {
        case 'up':
          return { y: -distance };
        case 'down':
          return { y: distance };
        case 'left':
          return { x: -distance };
        case 'right':
          return { x: distance };
        default:
          return { y: -distance };
      }
    };

    ScrollTrigger.create({
      trigger: element,
      start: 'top bottom',
      end: 'bottom top',
      scrub: true,
      onUpdate: (self) => {
        gsap.set(element, getTransform(self.progress));
      },
    });

    return () => {
      ScrollTrigger.getAll().forEach(st => st.kill());
    };
  }, [speed, direction]);

  return (
    <div ref={elementRef} className={className}>
      {children}
    </div>
  );
};

// Text reveal on scroll
export const TextReveal: React.FC<{
  children: string;
  className?: string;
  stagger?: number;
}> = ({ children, className = '', stagger = 0.05 }) => {
  const textRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (!textRef.current) return;

    const text = textRef.current;
    const words = children.split(' ');
    
    // Create spans for each word
    text.innerHTML = words
      .map(word => `<span class="inline-block opacity-0 translate-y-full">${word}</span>`)
      .join(' ');

    const spans = text.querySelectorAll('span');

    ScrollTrigger.create({
      trigger: text,
      start: 'top 80%',
      onEnter: () => {
        gsap.to(spans, {
          opacity: 1,
          y: 0,
          duration: 0.6,
          stagger,
          ease: "power2.out",
        });
      },
    });

    return () => {
      ScrollTrigger.getAll().forEach(st => st.kill());
    };
  }, [children, stagger]);

  return <div ref={textRef} className={className} />;
};

// Morphing shapes background
export const MorphingBackground: React.FC<{
  className?: string;
  intensity?: number;
}> = ({ className = '', intensity = 1 }) => {
  const svgRef = useRef<SVGSVGElement>(null);

  useEffect(() => {
    if (!svgRef.current) return;

    const svg = svgRef.current;
    const paths = svg.querySelectorAll('path');

    // Create morphing animation
    const tl = gsap.timeline({ repeat: -1, yoyo: true });

    paths.forEach((path, index) => {
      tl.to(path, {
        attr: {
          d: generateRandomPath(),
        },
        duration: 8 + index * 2,
        ease: "sine.inOut",
      }, 0);
    });

    return () => {
      tl.kill();
    };
  }, [intensity]);

  const generateRandomPath = () => {
    const points = Array.from({ length: 6 }, () => ({
      x: Math.random() * 100,
      y: Math.random() * 100,
    }));
    
    return `M ${points[0].x} ${points[0].y} 
            Q ${points[1].x} ${points[1].y} ${points[2].x} ${points[2].y}
            T ${points[3].x} ${points[3].y}
            Q ${points[4].x} ${points[4].y} ${points[5].x} ${points[5].y}
            T ${points[0].x} ${points[0].y} Z`;
  };

  return (
    <svg
      ref={svgRef}
      className={`absolute inset-0 w-full h-full ${className}`}
      viewBox="0 0 100 100"
      preserveAspectRatio="none"
    >
      <defs>
        <linearGradient id="grad1" x1="0%" y1="0%" x2="100%" y2="100%">
          <stop offset="0%" stopColor="rgba(59, 130, 246, 0.1)" />
          <stop offset="100%" stopColor="rgba(147, 51, 234, 0.1)" />
        </linearGradient>
      </defs>
      <path
        d="M20,20 Q40,10 60,20 T80,30 Q90,50 80,70 T60,80 Q40,90 20,80 T20,20 Z"
        fill="url(#grad1)"
      />
    </svg>
  );
};

// Glitch effect for dramatic emphasis
export const GlitchText: React.FC<{
  children: string;
  className?: string;
  trigger?: boolean;
}> = ({ children, className = '', trigger = false }) => {
  const textRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (!textRef.current || !trigger) return;

    const text = textRef.current;
    
    // Create glitch animation
    const tl = gsap.timeline();
    
    tl.to(text, {
      duration: 0.1,
      skewX: 20,
      skewY: 2,
      scaleX: 0.8,
      scaleY: 1.2,
    })
    .to(text, {
      duration: 0.1,
      skewX: -10,
      skewY: -1,
      scaleX: 1.2,
      scaleY: 0.9,
    })
    .to(text, {
      duration: 0.1,
      skewX: 5,
      skewY: 1,
      scaleX: 1,
      scaleY: 1,
    });

    return () => {
      tl.kill();
    };
  }, [trigger]);

  return (
    <div ref={textRef} className={className}>
      {children}
    </div>
  );
};

// Loading animation with particles
export const ParticleLoader: React.FC<{
  className?: string;
  particleCount?: number;
}> = ({ className = '', particleCount = 20 }) => {
  const containerRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (!containerRef.current) return;

    const container = containerRef.current;
    
    // Create particles
    for (let i = 0; i < particleCount; i++) {
      const particle = document.createElement('div');
      particle.className = 'absolute w-1 h-1 bg-buffalo-400 rounded-full';
      container.appendChild(particle);

      // Random position and animation
      gsap.set(particle, {
        x: Math.random() * 100 + '%',
        y: Math.random() * 100 + '%',
        scale: Math.random() * 0.5 + 0.5,
      });

      gsap.to(particle, {
        y: '-=100%',
        opacity: 0,
        duration: Math.random() * 2 + 1,
        repeat: -1,
        ease: "power2.out",
        delay: Math.random() * 2,
      });
    }

    return () => {
      // Cleanup particles
      container.innerHTML = '';
    };
  }, [particleCount]);

  return <div ref={containerRef} className={`relative ${className}`} />;
};