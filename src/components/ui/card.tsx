import { cva, type VariantProps } from 'class-variance-authority';
import { motion } from 'framer-motion';
import type { MotionStyle } from 'framer-motion';
import React from 'react';

import { cn } from '@/lib/utils';


const cardVariants = cva(
  'rounded-2xl border border-white/10 bg-white/[0.05] backdrop-blur-xl transition-all duration-300',
  {
    variants: {
      variant: {
        light: 'border-white/10 bg-white/[0.05] hover:border-white/20 hover:bg-white/[0.07]',
        default: 'border-white/10 bg-white/[0.05] shadow-sm hover:border-white/20',
        elevated: 'border-white/10 bg-white/[0.08] shadow-soft hover:border-white/30',
        interactive:
          'group cursor-pointer border-white/10 bg-white/[0.05] hover:border-white/30 hover:bg-white/[0.08]',
        minimal: 'border border-white/5 bg-transparent hover:border-white/10',
        ghost: 'border border-white/10 bg-white/[0.04]',
        feature: 'border-white/10 bg-primary/10 hover:border-white/20',
      },
      padding: {
        none: 'p-0',
        sm: 'p-4',
        default: 'p-6',
        lg: 'p-8',
      },
    },
    defaultVariants: {
      variant: 'default',
      padding: 'default',
    },
  }
);

// Separate div props that should not be passed to motion components
type BaseDivProps = Omit<React.HTMLAttributes<HTMLDivElement>,
  'onAnimationStart' | 'onAnimationEnd' | 'onAnimationIteration' |
  'onDrag' | 'onDragEnd' | 'onDragStart' | 'onDragEnter' | 'onDragExit' |
  'onDragLeave' | 'onDragOver' | 'onDrop'>;

export interface CardProps
  extends BaseDivProps,
    VariantProps<typeof cardVariants> {
  animate?: boolean;
  hover?: boolean;
}

const Card = React.forwardRef<HTMLDivElement, CardProps>(
  ({ className, variant, padding, animate = false, hover = true, children, ...props }, ref) => {
    const cardClassName = cn(cardVariants({ variant, padding, className }));

    if (animate) {
      return (
        <motion.div
          ref={ref}
          className={cardClassName}
          whileHover={hover ? { scale: 1.02, y: -2 } : {}}
          transition={{ type: "spring", stiffness: 300, damping: 30 }}
          onClick={props.onClick}
          onMouseEnter={props.onMouseEnter}
          onMouseLeave={props.onMouseLeave}
          onFocus={props.onFocus}
          onBlur={props.onBlur}
          id={props.id}
          style={props.style as unknown as MotionStyle}
          role={props.role}
          tabIndex={props.tabIndex}
        >
          {children}
        </motion.div>
      );
    }

    return (
      <div
        ref={ref}
        className={cardClassName}
        {...props}
      >
        {children}
      </div>
    );
  }
);

Card.displayName = 'Card';

// Sub-components for consistent card structure
const CardHeader = React.forwardRef<
  HTMLDivElement,
  React.HTMLAttributes<HTMLDivElement>
>(({ className, ...props }, ref) => (
  <div
    ref={ref}
    className={cn('flex flex-col space-y-1.5 pb-6', className)}
    {...props}
  />
));
CardHeader.displayName = 'CardHeader';

const CardTitle = React.forwardRef<
  HTMLParagraphElement,
  React.HTMLAttributes<HTMLHeadingElement>
>(({ className, ...props }, ref) => (
  <h3
    ref={ref}
    className={cn('font-display text-xl font-semibold text-foreground leading-none tracking-tight', className)}
    {...props}
  />
));
CardTitle.displayName = 'CardTitle';

const CardDescription = React.forwardRef<
  HTMLParagraphElement,
  React.HTMLAttributes<HTMLParagraphElement>
>(({ className, ...props }, ref) => (
  <p
    ref={ref}
    className={cn('text-sm text-[#a3a3a3]', className)}
    {...props}
  />
));
CardDescription.displayName = 'CardDescription';

const CardContent = React.forwardRef<
  HTMLDivElement,
  React.HTMLAttributes<HTMLDivElement>
>(({ className, ...props }, ref) => (
  <div ref={ref} className={cn('pt-0', className)} {...props} />
));
CardContent.displayName = 'CardContent';

const CardFooter = React.forwardRef<
  HTMLDivElement,
  React.HTMLAttributes<HTMLDivElement>
>(({ className, ...props }, ref) => (
  <div
    ref={ref}
    className={cn('flex items-center pt-6', className)}
    {...props}
  />
));
CardFooter.displayName = 'CardFooter';

// FeatureCard - A specialized card for showcasing features
const FeatureCard = React.forwardRef<HTMLDivElement, CardProps>(
  ({ className, children, ...props }, ref) => {
    return (
      <Card
        ref={ref}
        variant="feature"
        animate
        className={cn('h-full', className)}
        {...props}
      >
        {children}
      </Card>
    );
  }
);

FeatureCard.displayName = 'FeatureCard';

export { Card, CardHeader, CardFooter, CardTitle, CardDescription, CardContent, FeatureCard };
