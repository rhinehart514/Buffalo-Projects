import React from 'react';
import { cva, type VariantProps } from 'class-variance-authority';
import { cn } from '../../utils/cn';
import { motion } from 'framer-motion';

const buttonVariants = cva(
  // Base styles - Official Buffalo Projects button system
  'inline-flex items-center justify-center gap-2 whitespace-nowrap font-medium transition-all duration-300 focus-visible:outline-none focus-visible:ring-4 disabled:pointer-events-none disabled:opacity-50 relative overflow-hidden',
  {
    variants: {
      variant: {
        // Primary - Vercel blue
        primary: 'bg-[#0070f3] text-white hover:bg-[#0061d5] focus-visible:ring-[#0070f3]/20 shadow-sm',

        // Secondary - Dark theme
        secondary: 'bg-[#262626] border border-[#404040] text-white hover:bg-[#404040] hover:border-[#525252] focus-visible:ring-[#404040]/20',

        // Outline - Clean outline
        outline: 'bg-transparent border border-[#404040] text-[#a3a3a3] hover:bg-[#262626] hover:border-[#525252] hover:text-white focus-visible:ring-[#404040]/20',

        // Ghost - Minimal dark
        ghost: 'bg-transparent text-[#a3a3a3] hover:bg-[#262626] hover:text-white focus-visible:ring-[#262626]/20',

        // Success - Clean green
        success: 'bg-[#00d924] text-black hover:bg-[#00c21a] focus-visible:ring-[#00d924]/20 shadow-sm',

        // Destructive - Clean red
        destructive: 'bg-[#ee0a24] text-white hover:bg-[#d4091f] focus-visible:ring-[#ee0a24]/20 shadow-sm',

        // Hero CTA - White landing page button
        hero: 'bg-white text-black hover:bg-zinc-50 focus-visible:ring-white/30 shadow-2xl shadow-white/20 hover:shadow-white/30 font-semibold rounded-2xl',

        // Simple primary variant
        default: 'bg-[#111111] border border-[#262626] text-white hover:bg-[#1a1a1a] hover:border-[#404040] focus-visible:ring-[#262626]/20',
      },
      size: {
        sm: 'h-11 px-3 text-xs rounded-lg min-h-[44px]',
        default: 'h-11 px-4 py-2 text-sm rounded-lg min-h-[44px]',
        lg: 'h-12 px-6 text-base rounded-xl min-h-[44px]',
        xl: 'h-14 px-8 text-lg rounded-xl min-h-[44px]',
        hero: 'h-16 px-12 py-5 text-lg rounded-2xl min-h-[44px] min-w-[250px]',
        icon: 'h-11 w-11 rounded-lg min-h-[44px] min-w-[44px]',
      },
    },
    defaultVariants: {
      variant: 'primary',
      size: 'default',
    },
  }
);

// Separate button props that should not be passed to motion components
type BaseButtonProps = Omit<React.ButtonHTMLAttributes<HTMLButtonElement>,
  'onAnimationStart' | 'onAnimationEnd' | 'onAnimationIteration' |
  'onDrag' | 'onDragEnd' | 'onDragStart' | 'onDragEnter' | 'onDragExit' |
  'onDragLeave' | 'onDragOver' | 'onDrop'>;

export interface ButtonProps
  extends BaseButtonProps,
    VariantProps<typeof buttonVariants> {
  loading?: boolean;
  leftIcon?: React.ReactNode;
  rightIcon?: React.ReactNode;
  animate?: boolean;
}

const Button = React.forwardRef<HTMLButtonElement, ButtonProps>(
  ({ className, variant, size, loading, leftIcon, rightIcon, children, disabled, animate = true, ...props }, ref) => {
    const buttonClassName = cn(buttonVariants({ variant, size, className }));

    const buttonContent = (
      <>
        {/* Loading spinner */}
        {loading && (
          <motion.div
            className="absolute inset-0 flex items-center justify-center bg-inherit"
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            transition={{ duration: 0.15 }}
          >
            <motion.div
              className="h-4 w-4 border-2 border-current border-t-transparent rounded-full"
              animate={{ rotate: 360 }}
              transition={{ duration: 1, repeat: Infinity, ease: "linear" }}
            />
          </motion.div>
        )}

        {/* Content */}
        <motion.div
          className={`flex items-center gap-2 ${loading ? 'opacity-0' : 'opacity-100'}`}
          transition={{ duration: 0.15 }}
        >
          {leftIcon && !loading && leftIcon}
          {children}
          {rightIcon && !loading && rightIcon}
        </motion.div>

        {/* Premium hover effect for primary variant */}
        {variant === 'primary' && animate && (
          <motion.div
            className="absolute inset-0 bg-gradient-to-r from-white/10 via-white/20 to-white/10 opacity-0"
            whileHover={{ opacity: 1 }}
            transition={{ duration: 0.3 }}
          />
        )}
      </>
    );

    if (animate) {
      return (
        <motion.button
          className={buttonClassName}
          ref={ref}
          disabled={disabled || loading}
          whileTap={{ scale: disabled || loading ? 1 : 0.98 }}
          whileHover={{ scale: disabled || loading ? 1 : 1.02 }}
          transition={{ type: "spring", stiffness: 400, damping: 25 }}
          type={props.type}
          onClick={props.onClick}
          onFocus={props.onFocus}
          onBlur={props.onBlur}
          id={props.id}
          name={props.name}
          value={props.value}
          form={props.form}
          formAction={props.formAction}
          formEncType={props.formEncType}
          formMethod={props.formMethod}
          formNoValidate={props.formNoValidate}
          formTarget={props.formTarget}
          style={props.style}
        >
          {buttonContent}
        </motion.button>
      );
    }

    return (
      <button
        className={buttonClassName}
        ref={ref}
        disabled={disabled || loading}
        {...props}
      >
        {buttonContent}
      </button>
    );
  }
);

Button.displayName = 'Button';

// Icon Button variant for minimal actions
export const IconButton = React.forwardRef<HTMLButtonElement, {
  icon: React.ReactNode;
  variant?: VariantProps<typeof buttonVariants>['variant'];
  size?: 'sm' | 'default' | 'lg';
  animate?: boolean;
} & BaseButtonProps>(({
  icon,
  variant = 'ghost',
  size = 'default',
  animate = true,
  className,
  ...props
}, ref) => {
  return (
    <Button
      ref={ref}
      variant={variant}
      size="icon"
      animate={animate}
      className={cn(
        size === 'sm' && 'h-11 w-11 min-h-[44px] min-w-[44px]',
        size === 'lg' && 'h-12 w-12 min-h-[44px] min-w-[44px]',
        className
      )}
      {...props}
    >
      {icon}
    </Button>
  );
});

IconButton.displayName = 'IconButton';

export { Button, buttonVariants };