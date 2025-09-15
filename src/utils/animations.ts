import { gsap } from 'gsap';

export const animations = {
  // Hero section entrance animations
  heroEntrance: (titleRef: HTMLElement, subtitleRef: HTMLElement) => {
    const tl = gsap.timeline();
    
    tl.fromTo(titleRef, 
      { 
        scale: 0, 
        opacity: 0,
        rotationX: -90,
      },
      { 
        scale: 1, 
        opacity: 1,
        rotationX: 0,
        duration: 1.2,
        ease: "elastic.out(1, 0.8)",
      }
    )
    .fromTo(subtitleRef,
      {
        y: 50,
        opacity: 0,
      },
      {
        y: 0,
        opacity: 1,
        duration: 0.8,
        ease: "power2.out",
      },
      "-=0.6"
    );

    return tl;
  },

  // Staggered card entrance
  cardStagger: (cardRefs: HTMLElement[], delay: number = 0.1) => {
    return gsap.fromTo(cardRefs,
      {
        y: 100,
        opacity: 0,
        scale: 0.8,
        rotationX: -15,
      },
      {
        y: 0,
        opacity: 1,
        scale: 1,
        rotationX: 0,
        duration: 0.8,
        stagger: delay,
        ease: "back.out(1.7)",
      }
    );
  },

  // Feature items entrance
  featureReveal: (items: HTMLElement[]) => {
    return gsap.fromTo(items,
      {
        x: -50,
        opacity: 0,
      },
      {
        x: 0,
        opacity: 1,
        duration: 0.6,
        stagger: 0.2,
        ease: "power2.out",
      }
    );
  },

  // Button hover effects
  buttonHover: (buttonRef: HTMLElement) => {
    const tl = gsap.timeline({ paused: true });
    
    tl.to(buttonRef, {
      scale: 1.05,
      boxShadow: "0 10px 25px rgba(0,0,0,0.2)",
      duration: 0.3,
      ease: "power2.out",
    });

    return tl;
  },

  // Input focus glow effect
  inputFocusGlow: (inputRef: HTMLElement) => {
    const tl = gsap.timeline({ paused: true });
    
    tl.to(inputRef, {
      boxShadow: "0 0 20px rgba(59, 130, 246, 0.5)",
      scale: 1.02,
      duration: 0.3,
      ease: "power2.out",
    });

    return tl;
  },

  // Typewriter effect
  typeWriter: (textRef: HTMLElement, text: string, speed: number = 0.05) => {
    textRef.textContent = '';
    const chars = text.split('');
    
    return gsap.fromTo(chars, 
      { opacity: 0 },
      {
        opacity: 1,
        duration: speed,
        stagger: speed,
        ease: "none",
        onStart: function(this: gsap.core.Tween) {
          const char = chars[this.targets().indexOf(this.targets()[0])];
          textRef.textContent += char;
        }
      }
    );
  },

  // Magnetic button effect
  magneticButton: (buttonRef: HTMLElement) => {
    const handleMouseMove = (e: MouseEvent) => {
      const rect = buttonRef.getBoundingClientRect();
      const centerX = rect.left + rect.width / 2;
      const centerY = rect.top + rect.height / 2;
      
      const deltaX = (e.clientX - centerX) * 0.15;
      const deltaY = (e.clientY - centerY) * 0.15;
      
      gsap.to(buttonRef, {
        x: deltaX,
        y: deltaY,
        duration: 0.3,
        ease: "power2.out",
      });
    };

    const handleMouseLeave = () => {
      gsap.to(buttonRef, {
        x: 0,
        y: 0,
        duration: 0.5,
        ease: "elastic.out(1, 0.3)",
      });
    };

    buttonRef.addEventListener('mousemove', handleMouseMove);
    buttonRef.addEventListener('mouseleave', handleMouseLeave);

    return () => {
      buttonRef.removeEventListener('mousemove', handleMouseMove);
      buttonRef.removeEventListener('mouseleave', handleMouseLeave);
    };
  },

  // Page transition entrance
  pageEntrance: (containerRef: HTMLElement) => {
    const tl = gsap.timeline();
    
    tl.fromTo(containerRef,
      {
        opacity: 0,
        y: 30,
      },
      {
        opacity: 1,
        y: 0,
        duration: 0.6,
        ease: "power2.out",
      }
    );

    return tl;
  },

  // Loading shimmer effect
  shimmerEffect: (elements: HTMLElement[]) => {
    const tl = gsap.timeline({ repeat: -1 });
    
    elements.forEach(el => {
      const shimmer = document.createElement('div');
      shimmer.className = 'absolute inset-0 bg-gradient-to-r from-transparent via-white/20 to-transparent -translate-x-full';
      el.style.position = 'relative';
      el.style.overflow = 'hidden';
      el.appendChild(shimmer);
      
      tl.to(shimmer, {
        x: '200%',
        duration: 1.5,
        ease: "power2.inOut",
      }, 0);
    });

    return tl;
  },

  // Success ripple effect
  successRipple: (containerRef: HTMLElement, x: number, y: number) => {
    const ripple = document.createElement('div');
    ripple.className = 'absolute rounded-full bg-green-400/30 pointer-events-none';
    ripple.style.left = `${x}px`;
    ripple.style.top = `${y}px`;
    ripple.style.width = '0px';
    ripple.style.height = '0px';
    ripple.style.transform = 'translate(-50%, -50%)';
    
    containerRef.appendChild(ripple);
    
    return gsap.to(ripple, {
      width: '300px',
      height: '300px',
      opacity: 0,
      duration: 0.6,
      ease: "power2.out",
      onComplete: () => {
        containerRef.removeChild(ripple);
      }
    });
  }
};

// Hook for easy React integration
export const useGSAPAnimations = () => {
  return animations;
};