import React, { useEffect, useRef } from 'react';
import { gsap } from 'gsap';
import { ScrollTrigger } from 'gsap/ScrollTrigger';

// Register ScrollTrigger
if (typeof window !== 'undefined') {
  gsap.registerPlugin(ScrollTrigger);
}

// Hero text animation with staggered reveal
export const HeroTextReveal: React.FC<{
  children: React.ReactNode;
  className?: string;
}> = ({ children, className = '' }) => {
  const containerRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (!containerRef.current) return;

    const container = containerRef.current;
    const lines = container.querySelectorAll('.hero-line');
    
    gsap.set(lines, { 
      y: 100, 
      opacity: 0,
      clipPath: 'inset(0 0 100% 0)'
    });

    const tl = gsap.timeline({ delay: 0.3 });
    
    tl.to(lines, {
      y: 0,
      opacity: 1,
      clipPath: 'inset(0 0 0% 0)',
      duration: 1.2,
      stagger: 0.2,
      ease: "power4.out"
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

// Card entrance with scale and fade
export const CardEntrance: React.FC<{
  children: React.ReactNode;
  className?: string;
  delay?: number;
  trigger?: boolean;
}> = ({ children, className = '', delay = 0, trigger = false }) => {
  const cardRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (!cardRef.current) return;

    const card = cardRef.current;
    
    gsap.set(card, { 
      scale: 0.9, 
      opacity: 0,
      y: 30
    });

    if (trigger) {
      ScrollTrigger.create({
        trigger: card,
        start: 'top 85%',
        onEnter: () => {
          gsap.to(card, {
            scale: 1,
            opacity: 1,
            y: 0,
            duration: 0.8,
            delay,
            ease: "power3.out"
          });
        },
        once: true
      });
    } else {
      gsap.to(card, {
        scale: 1,
        opacity: 1,
        y: 0,
        duration: 0.8,
        delay,
        ease: "power3.out"
      });
    }

    return () => {
      ScrollTrigger.getAll().forEach(st => st.kill());
    };
  }, [delay, trigger]);

  return (
    <div ref={cardRef} className={className}>
      {children}
    </div>
  );
};

// Smooth counter animation
export const CounterAnimation: React.FC<{
  value: number;
  duration?: number;
  prefix?: string;
  suffix?: string;
  className?: string;
}> = ({ value, duration = 2, prefix = '', suffix = '', className = '' }) => {
  const counterRef = useRef<HTMLSpanElement>(null);

  useEffect(() => {
    if (!counterRef.current) return;

    const counter = { value: 0 };
    
    ScrollTrigger.create({
      trigger: counterRef.current,
      start: 'top 80%',
      onEnter: () => {
        gsap.to(counter, {
          value,
          duration,
          ease: "power2.out",
          onUpdate: () => {
            if (counterRef.current) {
              counterRef.current.textContent = `${prefix}${Math.floor(counter.value)}${suffix}`;
            }
          }
        });
      },
      once: true
    });

    return () => {
      ScrollTrigger.getAll().forEach(st => st.kill());
    };
  }, [value, duration, prefix, suffix]);

  return <span ref={counterRef} className={className}>{prefix}0{suffix}</span>;
};

// Image parallax effect
export const ImageParallax: React.FC<{
  src: string;
  alt: string;
  className?: string;
  speed?: number;
}> = ({ src, alt, className = '', speed = 0.5 }) => {
  const containerRef = useRef<HTMLDivElement>(null);
  const imageRef = useRef<HTMLImageElement>(null);

  useEffect(() => {
    if (!containerRef.current || !imageRef.current) return;

    const container = containerRef.current;
    const image = imageRef.current;

    gsap.set(image, { scale: 1.2 });

    ScrollTrigger.create({
      trigger: container,
      start: 'top bottom',
      end: 'bottom top',
      scrub: true,
      onUpdate: (self) => {
        const progress = self.progress;
        gsap.set(image, {
          y: -100 * progress * speed,
        });
      }
    });

    return () => {
      ScrollTrigger.getAll().forEach(st => st.kill());
    };
  }, [speed]);

  return (
    <div ref={containerRef} className={`overflow-hidden ${className}`}>
      <img 
        ref={imageRef}
        src={src} 
        alt={alt}
        className="w-full h-full object-cover"
      />
    </div>
  );
};

// Text scramble effect for tech feel
export const TextScramble: React.FC<{
  text: string;
  className?: string;
  trigger?: boolean;
}> = ({ text, className = '', trigger = false }) => {
  const textRef = useRef<HTMLSpanElement>(null);

  useEffect(() => {
    if (!textRef.current) return;

    const element = textRef.current;
    const chars = 'ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789';
    let interval: NodeJS.Timeout;
    
    const scramble = () => {
      let iteration = 0;
      clearInterval(interval);
      
      interval = setInterval(() => {
        element.textContent = text
          .split("")
          .map((letter, index) => {
            if (index < iteration) {
              return text[index];
            }
            return chars[Math.floor(Math.random() * chars.length)];
          })
          .join("");
        
        if (iteration >= text.length) {
          clearInterval(interval);
        }
        
        iteration += 1 / 3;
      }, 30);
    };

    if (trigger) {
      ScrollTrigger.create({
        trigger: element,
        start: 'top 80%',
        onEnter: scramble,
        once: true
      });
    } else {
      setTimeout(scramble, 100);
    }

    return () => {
      clearInterval(interval);
      ScrollTrigger.getAll().forEach(st => st.kill());
    };
  }, [text, trigger]);

  return <span ref={textRef} className={className}>{text}</span>;
};

// Smooth fade in sections
export const FadeInSection: React.FC<{
  children: React.ReactNode;
  className?: string;
  direction?: 'up' | 'down' | 'left' | 'right';
}> = ({ children, className = '', direction = 'up' }) => {
  const sectionRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (!sectionRef.current) return;

    const section = sectionRef.current;
    
    const getInitialPosition = () => {
      switch (direction) {
        case 'up': return { y: 50, x: 0 };
        case 'down': return { y: -50, x: 0 };
        case 'left': return { x: 50, y: 0 };
        case 'right': return { x: -50, y: 0 };
        default: return { y: 50, x: 0 };
      }
    };

    const initial = getInitialPosition();
    
    gsap.set(section, { 
      opacity: 0,
      ...initial
    });

    ScrollTrigger.create({
      trigger: section,
      start: 'top 80%',
      onEnter: () => {
        gsap.to(section, {
          opacity: 1,
          x: 0,
          y: 0,
          duration: 1,
          ease: "power3.out"
        });
      },
      once: true
    });

    return () => {
      ScrollTrigger.getAll().forEach(st => st.kill());
    };
  }, [direction]);

  return (
    <div ref={sectionRef} className={className}>
      {children}
    </div>
  );
};

// Hover lift effect for cards
export const HoverLift: React.FC<{
  children: React.ReactNode;
  className?: string;
  lift?: number;
}> = ({ children, className = '', lift = -5 }) => {
  const elementRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (!elementRef.current) return;

    const element = elementRef.current;

    const handleMouseEnter = () => {
      gsap.to(element, {
        y: lift,
        boxShadow: '0 20px 40px rgba(0, 0, 0, 0.2)',
        duration: 0.3,
        ease: "power2.out"
      });
    };

    const handleMouseLeave = () => {
      gsap.to(element, {
        y: 0,
        boxShadow: '0 4px 6px rgba(0, 0, 0, 0.1)',
        duration: 0.3,
        ease: "power2.out"
      });
    };

    element.addEventListener('mouseenter', handleMouseEnter);
    element.addEventListener('mouseleave', handleMouseLeave);

    return () => {
      element.removeEventListener('mouseenter', handleMouseEnter);
      element.removeEventListener('mouseleave', handleMouseLeave);
    };
  }, [lift]);

  return (
    <div ref={elementRef} className={className}>
      {children}
    </div>
  );
};

// Stagger children animation
export const StaggerChildren: React.FC<{
  children: React.ReactNode;
  className?: string;
  stagger?: number;
  trigger?: boolean;
}> = ({ children, className = '', stagger = 0.1, trigger = true }) => {
  const containerRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (!containerRef.current) return;

    const container = containerRef.current;
    const childElements = container.children;

    gsap.set(childElements, { 
      opacity: 0, 
      y: 20 
    });

    if (trigger) {
      ScrollTrigger.create({
        trigger: container,
        start: 'top 80%',
        onEnter: () => {
          gsap.to(childElements, {
            opacity: 1,
            y: 0,
            duration: 0.6,
            stagger,
            ease: "power2.out"
          });
        },
        once: true
      });
    } else {
      gsap.to(childElements, {
        opacity: 1,
        y: 0,
        duration: 0.6,
        stagger,
        ease: "power2.out",
        delay: 0.3
      });
    }

    return () => {
      ScrollTrigger.getAll().forEach(st => st.kill());
    };
  }, [stagger, trigger]);

  return (
    <div ref={containerRef} className={className}>
      {children}
    </div>
  );
};

// Progress bar animation
export const ProgressBar: React.FC<{
  value: number;
  label: string;
  className?: string;
}> = ({ value, label, className = '' }) => {
  const barRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (!barRef.current) return;

    const bar = barRef.current;
    
    gsap.set(bar, { width: '0%' });

    ScrollTrigger.create({
      trigger: bar,
      start: 'top 80%',
      onEnter: () => {
        gsap.to(bar, {
          width: `${value}%`,
          duration: 1.5,
          ease: "power2.out"
        });
      },
      once: true
    });

    return () => {
      ScrollTrigger.getAll().forEach(st => st.kill());
    };
  }, [value]);

  return (
    <div className={className}>
      <div className="flex justify-between mb-2">
        <span className="text-sm text-gray-400">{label}</span>
        <span className="text-sm text-gray-400">{value}%</span>
      </div>
      <div className="h-2 bg-gray-800 rounded-full overflow-hidden">
        <div 
          ref={barRef}
          className="h-full bg-gradient-to-r from-blue-500 to-blue-400 rounded-full"
        />
      </div>
    </div>
  );
};