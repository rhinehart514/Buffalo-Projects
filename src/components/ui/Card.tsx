import React from 'react';
import { cva, type VariantProps } from 'class-variance-authority';
import { cn } from '../../utils/cn';
import { motion } from 'framer-motion';

const cardVariants = cva(
  // Base card styles - Official Buffalo Projects card system
  'rounded-xl transition-all duration-300',
  {
    variants: {
      variant: {
        // Default - Dark card
        default: 'bg-[#111111] border border-[#262626] hover:border-[#404040]',

        // Elevated - More prominent dark
        elevated: 'bg-[#1a1a1a] border border-[#262626] hover:border-[#404040]',

        // Interactive - For clickable cards
        interactive: 'bg-[#111111] border border-[#262626] hover:bg-[#1a1a1a] hover:border-[#404040] cursor-pointer transition-all duration-200',

        // Minimal - Very subtle
        minimal: 'bg-[#0a0a0a] border border-[#262626] hover:border-[#404040]',

        // Ghost - No background
        ghost: 'bg-transparent border-0',

        // Feature - Slightly highlighted
        feature: 'bg-[#111111] border border-[#404040] hover:border-[#525252]',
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
          style={props.style}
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
    className={cn('text-xl font-semibold text-white leading-none tracking-tight', className)}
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