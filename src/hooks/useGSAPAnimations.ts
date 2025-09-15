import { useEffect, useRef } from 'react';
import { gsap } from 'gsap';
import { ScrollTrigger } from 'gsap/ScrollTrigger';

if (typeof window !== 'undefined') {
  gsap.registerPlugin(ScrollTrigger);
}

// Hook for entrance animations
export const useEntranceAnimation = (
  animation: 'fadeUp' | 'scaleIn' | 'slideLeft' | 'slideRight' | 'elastic' = 'fadeUp',
  delay: number = 0
) => {
  const elementRef = useRef<HTMLElement>(null);

  useEffect(() => {
    if (!elementRef.current) return;

    const element = elementRef.current;
    
    const animations = {
      fadeUp: {
        from: { opacity: 0, y: 50 },
        to: { opacity: 1, y: 0, ease: "power3.out" }
      },
      scaleIn: {
        from: { opacity: 0, scale: 0.8 },
        to: { opacity: 1, scale: 1, ease: "back.out(1.7)" }
      },
      slideLeft: {
        from: { opacity: 0, x: 100 },
        to: { opacity: 1, x: 0, ease: "power3.out" }
      },
      slideRight: {
        from: { opacity: 0, x: -100 },
        to: { opacity: 1, x: 0, ease: "power3.out" }
      },
      elastic: {
        from: { opacity: 0, scale: 0 },
        to: { opacity: 1, scale: 1, ease: "elastic.out(1, 0.8)" }
      }
    };

    const { from, to } = animations[animation];
    
    gsap.set(element, from);
    gsap.to(element, { ...to, delay, duration: 0.8 });

  }, [animation, delay]);

  return elementRef;
};

// Hook for scroll-triggered animations
export const useScrollAnimation = (
  animation: 'fadeUp' | 'scaleIn' | 'slideLeft' | 'slideRight' = 'fadeUp',
  triggerPoint: string = 'top 80%'
) => {
  const elementRef = useRef<HTMLElement>(null);

  useEffect(() => {
    if (!elementRef.current) return;

    const element = elementRef.current;
    
    const animations = {
      fadeUp: {
        from: { opacity: 0, y: 50 },
        to: { opacity: 1, y: 0, ease: "power3.out" }
      },
      scaleIn: {
        from: { opacity: 0, scale: 0.8 },
        to: { opacity: 1, scale: 1, ease: "back.out(1.7)" }
      },
      slideLeft: {
        from: { opacity: 0, x: 100 },
        to: { opacity: 1, x: 0, ease: "power3.out" }
      },
      slideRight: {
        from: { opacity: 0, x: -100 },
        to: { opacity: 1, x: 0, ease: "power3.out" }
      }
    };

    const { from, to } = animations[animation];
    
    gsap.set(element, from);

    ScrollTrigger.create({
      trigger: element,
      start: triggerPoint,
      onEnter: () => {
        gsap.to(element, { ...to, duration: 0.8 });
      },
    });

    return () => {
      ScrollTrigger.getAll().forEach(st => st.kill());
    };
  }, [animation, triggerPoint]);

  return elementRef;
};

// Hook for magnetic effect
export const useMagneticEffect = (strength: number = 0.15) => {
  const elementRef = useRef<HTMLElement>(null);

  useEffect(() => {
    if (!elementRef.current) return;

    const element = elementRef.current;

    const handleMouseMove = (e: MouseEvent) => {
      const rect = element.getBoundingClientRect();
      const centerX = rect.left + rect.width / 2;
      const centerY = rect.top + rect.height / 2;
      
      const deltaX = (e.clientX - centerX) * strength;
      const deltaY = (e.clientY - centerY) * strength;
      
      gsap.to(element, {
        x: deltaX,
        y: deltaY,
        duration: 0.3,
        ease: "power2.out",
      });
    };

    const handleMouseLeave = () => {
      gsap.to(element, {
        x: 0,
        y: 0,
        duration: 0.8,
        ease: "elastic.out(1, 0.5)",
      });
    };

    element.addEventListener('mousemove', handleMouseMove);
    element.addEventListener('mouseleave', handleMouseLeave);

    return () => {
      element.removeEventListener('mousemove', handleMouseMove);
      element.removeEventListener('mouseleave', handleMouseLeave);
    };
  }, [strength]);

  return elementRef;
};

// Hook for hover animations
export const useHoverAnimation = (
  scale: number = 1.05,
  rotate: number = 0,
  duration: number = 0.3
) => {
  const elementRef = useRef<HTMLElement>(null);

  useEffect(() => {
    if (!elementRef.current) return;

    const element = elementRef.current;

    const handleMouseEnter = () => {
      gsap.to(element, {
        scale,
        rotation: rotate,
        duration,
        ease: "power2.out",
      });
    };

    const handleMouseLeave = () => {
      gsap.to(element, {
        scale: 1,
        rotation: 0,
        duration,
        ease: "power2.out",
      });
    };

    element.addEventListener('mouseenter', handleMouseEnter);
    element.addEventListener('mouseleave', handleMouseLeave);

    return () => {
      element.removeEventListener('mouseenter', handleMouseEnter);
      element.removeEventListener('mouseleave', handleMouseLeave);
    };
  }, [scale, rotate, duration]);

  return elementRef;
};

// Hook for staggered children animation
export const useStaggerAnimation = (
  selector: string = '> *',
  stagger: number = 0.1,
  animation: 'fadeUp' | 'scaleIn' | 'slideLeft' = 'fadeUp'
) => {
  const containerRef = useRef<HTMLElement>(null);

  useEffect(() => {
    if (!containerRef.current) return;

    const container = containerRef.current;
    const children = container.querySelectorAll(selector);

    if (children.length === 0) return;

    const animations = {
      fadeUp: {
        from: { opacity: 0, y: 30 },
        to: { opacity: 1, y: 0, ease: "power3.out" }
      },
      scaleIn: {
        from: { opacity: 0, scale: 0.8 },
        to: { opacity: 1, scale: 1, ease: "back.out(1.7)" }
      },
      slideLeft: {
        from: { opacity: 0, x: 50 },
        to: { opacity: 1, x: 0, ease: "power3.out" }
      }
    };

    const { from, to } = animations[animation];
    
    gsap.set(children, from);
    gsap.to(children, { ...to, duration: 0.6, stagger });

  }, [selector, stagger, animation]);

  return containerRef;
};

// Hook for typewriter effect
export const useTypewriter = (
  text: string,
  speed: number = 0.05,
  delay: number = 0
) => {
  const elementRef = useRef<HTMLElement>(null);

  useEffect(() => {
    if (!elementRef.current) return;

    const element = elementRef.current;
    element.textContent = '';

    const chars = text.split('');
    
    gsap.fromTo(chars, 
      { opacity: 0 },
      {
        opacity: 1,
        duration: speed,
        stagger: speed,
        delay,
        ease: "none",
        onStart: function(this: gsap.core.Tween) {
          const index = this.targets().indexOf(this.targets()[0]);
          element.textContent += chars[index];
        }
      }
    );

  }, [text, speed, delay]);

  return elementRef;
};

// Hook for parallax effect
export const useParallax = (
  speed: number = 0.5,
  direction: 'vertical' | 'horizontal' = 'vertical'
) => {
  const elementRef = useRef<HTMLElement>(null);

  useEffect(() => {
    if (!elementRef.current) return;

    const element = elementRef.current;

    ScrollTrigger.create({
      trigger: element,
      start: 'top bottom',
      end: 'bottom top',
      scrub: true,
      onUpdate: (self) => {
        const progress = self.progress;
        const distance = progress * speed * 100;
        
        if (direction === 'vertical') {
          gsap.set(element, { y: -distance });
        } else {
          gsap.set(element, { x: -distance });
        }
      },
    });

    return () => {
      ScrollTrigger.getAll().forEach(st => st.kill());
    };
  }, [speed, direction]);

  return elementRef;
};