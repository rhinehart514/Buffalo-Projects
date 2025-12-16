"use client";

/**
 * Design System v2 - Toast Component
 * "Effortless Premium" - Feedback that informs, not interrupts
 *
 * For notifications, alerts, and transient messages.
 * Smooth animations, auto-dismiss, and stackable.
 */

import { AnimatePresence, motion } from "framer-motion";
import {
  CheckCircle2,
  AlertCircle,
  AlertTriangle,
  Info,
  X,
} from "lucide-react";
import React, {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useState,
} from "react";
import { createPortal } from "react-dom";

import { cn } from "@/lib/utils";

// ━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━
// TYPES
// ━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━

export type ToastType = "success" | "error" | "warning" | "info" | "default";
export type ToastPosition =
  | "top-right"
  | "top-center"
  | "top-left"
  | "bottom-right"
  | "bottom-center"
  | "bottom-left";

export interface Toast {
  id: string;
  type: ToastType;
  title: string;
  description?: string;
  duration?: number;
  action?: {
    label: string;
    onClick: () => void;
  };
  dismissible?: boolean;
}

export interface ToastOptions {
  type?: ToastType;
  title: string;
  description?: string;
  duration?: number;
  action?: {
    label: string;
    onClick: () => void;
  };
  dismissible?: boolean;
}

// ━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━
// CONTEXT
// ━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━

interface ToastContextValue {
  toasts: Toast[];
  addToast: (options: ToastOptions) => string;
  removeToast: (id: string) => void;
  removeAllToasts: () => void;
}

const ToastContext = createContext<ToastContextValue | null>(null);

// ━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━
// TYPE STYLES
// ━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━

const typeStyles: Record<
  ToastType,
  { icon: React.ReactNode; className: string }
> = {
  success: {
    icon: <CheckCircle2 className="w-5 h-5" />,
    className: "text-[#10B981] border-l-[#10B981]",
  },
  error: {
    icon: <AlertCircle className="w-5 h-5" />,
    className: "text-[#EF4444] border-l-[#EF4444]",
  },
  warning: {
    icon: <AlertTriangle className="w-5 h-5" />,
    className: "text-[#F59E0B] border-l-[#F59E0B]",
  },
  info: {
    icon: <Info className="w-5 h-5" />,
    className: "text-[#0070F3] border-l-[#0070F3]",
  },
  default: {
    icon: null,
    className: "border-l-[rgba(255,255,255,0.1)]",
  },
};

const positionStyles: Record<ToastPosition, string> = {
  "top-right": "top-4 right-4 items-end",
  "top-center": "top-4 left-1/2 -translate-x-1/2 items-center",
  "top-left": "top-4 left-4 items-start",
  "bottom-right": "bottom-4 right-4 items-end",
  "bottom-center": "bottom-4 left-1/2 -translate-x-1/2 items-center",
  "bottom-left": "bottom-4 left-4 items-start",
};

// ━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━
// TOAST PROVIDER
// ━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━

export interface ToastProviderProps {
  children: React.ReactNode;
  position?: ToastPosition;
  maxToasts?: number;
  defaultDuration?: number;
}

export function ToastProvider({
  children,
  position = "bottom-right",
  maxToasts = 5,
  defaultDuration = 5000,
}: ToastProviderProps) {
  const [toasts, setToasts] = useState<Toast[]>([]);
  const [isMounted, setIsMounted] = useState(false);

  useEffect(() => {
    setIsMounted(true);
  }, []);

  const addToast = useCallback(
    (options: ToastOptions): string => {
      const id = `toast-${Date.now()}-${Math.random().toString(36).slice(2, 9)}`;
      const toast: Toast = {
        id,
        type: options.type || "default",
        title: options.title,
        description: options.description,
        duration: options.duration ?? defaultDuration,
        action: options.action,
        dismissible: options.dismissible ?? true,
      };

      setToasts((prev) => {
        const newToasts = [toast, ...prev];
        return newToasts.slice(0, maxToasts);
      });

      return id;
    },
    [defaultDuration, maxToasts],
  );

  const removeToast = useCallback((id: string) => {
    setToasts((prev) => prev.filter((t) => t.id !== id));
  }, []);

  const removeAllToasts = useCallback(() => {
    setToasts([]);
  }, []);

  const isTopPosition = position.startsWith("top");

  const toastContainer = (
    <div
      className={cn(
        "fixed z-[9999] flex flex-col gap-3 pointer-events-none",
        "w-full max-w-sm sm:max-w-md",
        positionStyles[position],
      )}
    >
      <AnimatePresence mode="popLayout">
        {toasts.map((toast) => (
          <ToastItem
            key={toast.id}
            toast={toast}
            onDismiss={() => removeToast(toast.id)}
            isTopPosition={isTopPosition}
          />
        ))}
      </AnimatePresence>
    </div>
  );

  return (
    <ToastContext.Provider
      value={{ toasts, addToast, removeToast, removeAllToasts }}
    >
      {children}
      {isMounted && createPortal(toastContainer, document.body)}
    </ToastContext.Provider>
  );
}

// ━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━
// TOAST ITEM
// ━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━

interface ToastItemProps {
  toast: Toast;
  onDismiss: () => void;
  isTopPosition: boolean;
}

function ToastItem({ toast, onDismiss, isTopPosition }: ToastItemProps) {
  const { type, title, description, duration, action, dismissible } = toast;
  const typeStyle = typeStyles[type];

  // Auto-dismiss
  useEffect(() => {
    if (duration && duration > 0) {
      const timer = setTimeout(onDismiss, duration);
      return () => clearTimeout(timer);
    }
    return undefined;
  }, [duration, onDismiss]);

  return (
    <motion.div
      layout
      initial={{ opacity: 0, y: isTopPosition ? -20 : 20, scale: 0.95 }}
      animate={{ opacity: 1, y: 0, scale: 1 }}
      exit={{ opacity: 0, scale: 0.95, transition: { duration: 0.15 } }}
      transition={{
        type: "spring",
        stiffness: 500,
        damping: 35,
      }}
      className={cn(
        "pointer-events-auto",
        "w-full",
        "bg-[#0A0A0A]",
        "border border-[rgba(255,255,255,0.1)]",
        "border-l-4",
        "rounded-lg",
        "shadow-xl shadow-black/50",
        "overflow-hidden",
        typeStyle.className,
      )}
    >
      <div className="flex items-start gap-3 p-4">
        {/* Icon */}
        {typeStyle.icon && (
          <span className="flex-shrink-0 mt-0.5">{typeStyle.icon}</span>
        )}

        {/* Content */}
        <div className="flex-1 min-w-0">
          <p className="font-medium text-white text-sm">{title}</p>
          {description && (
            <p className="mt-1 text-sm text-[#A3A3A3]">{description}</p>
          )}
          {action && (
            <button
              onClick={() => {
                action.onClick();
                onDismiss();
              }}
              className={cn(
                "mt-2 text-sm font-medium",
                "text-[#0070F3] hover:text-[#0070F3]/80",
                "transition-colors duration-150",
              )}
            >
              {action.label}
            </button>
          )}
        </div>

        {/* Dismiss Button */}
        {dismissible && (
          <button
            onClick={onDismiss}
            className={cn(
              "flex-shrink-0",
              "p-1 rounded-md",
              "text-[#525252] hover:text-[#A3A3A3]",
              "hover:bg-[rgba(255,255,255,0.06)]",
              "transition-colors duration-150",
            )}
          >
            <X className="w-4 h-4" />
          </button>
        )}
      </div>

      {/* Progress Bar (optional - for duration indication) */}
      {duration && duration > 0 && (
        <motion.div
          className="h-1 bg-[rgba(255,255,255,0.1)]"
          initial={{ scaleX: 1, transformOrigin: "left" }}
          animate={{ scaleX: 0 }}
          transition={{ duration: duration / 1000, ease: "linear" }}
        />
      )}
    </motion.div>
  );
}

// ━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━
// HOOK
// ━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━

export function useToast() {
  const context = useContext(ToastContext);

  if (!context) {
    throw new Error("useToast must be used within a ToastProvider");
  }

  const { addToast, removeToast, removeAllToasts, toasts } = context;

  return {
    toasts,
    toast: (options: ToastOptions) => addToast(options),
    success: (title: string, options?: Omit<ToastOptions, "title" | "type">) =>
      addToast({ ...options, title, type: "success" }),
    error: (title: string, options?: Omit<ToastOptions, "title" | "type">) =>
      addToast({ ...options, title, type: "error" }),
    warning: (title: string, options?: Omit<ToastOptions, "title" | "type">) =>
      addToast({ ...options, title, type: "warning" }),
    info: (title: string, options?: Omit<ToastOptions, "title" | "type">) =>
      addToast({ ...options, title, type: "info" }),
    dismiss: removeToast,
    dismissAll: removeAllToasts,
  };
}

// ━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━
// STANDALONE TOAST FUNCTION (for use outside Provider)
// ━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━

// Global toast state for standalone usage
let globalAddToast: ((options: ToastOptions) => string) | null = null;

export function setGlobalToastHandler(
  handler: (options: ToastOptions) => string,
) {
  globalAddToast = handler;
}

export const toast = {
  show: (options: ToastOptions) => {
    if (globalAddToast) {
      return globalAddToast(options);
    }
    console.warn(
      "Toast provider not initialized. Wrap your app in ToastProvider.",
    );
    return "";
  },
  success: (title: string, options?: Omit<ToastOptions, "title" | "type">) =>
    toast.show({ ...options, title, type: "success" }),
  error: (title: string, options?: Omit<ToastOptions, "title" | "type">) =>
    toast.show({ ...options, title, type: "error" }),
  warning: (title: string, options?: Omit<ToastOptions, "title" | "type">) =>
    toast.show({ ...options, title, type: "warning" }),
  info: (title: string, options?: Omit<ToastOptions, "title" | "type">) =>
    toast.show({ ...options, title, type: "info" }),
};
