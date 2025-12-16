"use client";

/**
 * Design System v2 - Dropdown Component
 * "Effortless Premium" - Options reveal gracefully
 *
 * For select menus, action menus, and contextual options.
 * Smooth animations, keyboard navigation, and proper positioning.
 */

import { AnimatePresence, motion } from "framer-motion";
import { Check, ChevronDown } from "lucide-react";
import React, {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useRef,
  useState,
} from "react";
import { createPortal } from "react-dom";

import { durationSeconds } from "../../tokens";

import { cn } from "@/lib/utils";

// ━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━
// TYPES
// ━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━

export interface DropdownOption<T = string> {
  value: T;
  label: string;
  description?: string;
  icon?: React.ReactNode;
  disabled?: boolean;
}

export interface DropdownProps<T = string> {
  /** Options to display */
  options: DropdownOption<T>[];
  /** Currently selected value */
  value?: T;
  /** Callback when selection changes */
  onChange?: (value: T) => void;
  /** Placeholder when no value selected */
  placeholder?: string;
  /** Disable the dropdown */
  disabled?: boolean;
  /** Size variant */
  size?: "sm" | "md" | "lg";
  /** Full width */
  fullWidth?: boolean;
  /** Show search input */
  searchable?: boolean;
  /** Custom trigger element */
  trigger?: React.ReactNode;
  /** Custom className for trigger */
  className?: string;
  /** Label for accessibility */
  "aria-label"?: string;
}

// ━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━
// CONTEXT
// ━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━

interface DropdownContextValue {
  isOpen: boolean;
  setIsOpen: (open: boolean) => void;
  activeIndex: number;
  setActiveIndex: (index: number) => void;
}

const DropdownContext = createContext<DropdownContextValue | null>(null);

// ━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━
// SIZE STYLES
// ━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━

const sizeStyles = {
  sm: {
    trigger: "h-8 px-3 text-sm gap-2",
    item: "px-3 py-1.5 text-sm",
    icon: "w-4 h-4",
  },
  md: {
    trigger: "h-10 px-4 text-sm gap-2",
    item: "px-4 py-2 text-sm",
    icon: "w-4 h-4",
  },
  lg: {
    trigger: "h-12 px-4 text-base gap-3",
    item: "px-4 py-3 text-base",
    icon: "w-5 h-5",
  },
};

// ━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━
// DROPDOWN COMPONENT
// ━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━

export function Dropdown<T = string>({
  options,
  value,
  onChange,
  placeholder = "Select...",
  disabled = false,
  size = "md",
  fullWidth = false,
  searchable = false,
  trigger,
  className,
  "aria-label": ariaLabel,
}: DropdownProps<T>) {
  const [isOpen, setIsOpen] = useState(false);
  const [activeIndex, setActiveIndex] = useState(-1);
  const [searchQuery, setSearchQuery] = useState("");
  const [coords, setCoords] = useState({ top: 0, left: 0, width: 0 });
  const [isMounted, setIsMounted] = useState(false);

  const triggerRef = useRef<HTMLButtonElement>(null);
  const listRef = useRef<HTMLDivElement>(null);
  const searchRef = useRef<HTMLInputElement>(null);

  // Handle SSR
  useEffect(() => {
    setIsMounted(true);
  }, []);

  // Get selected option
  const selectedOption = useMemo(
    () => options.find((opt) => opt.value === value),
    [options, value],
  );

  // Filter options based on search
  const filteredOptions = useMemo(() => {
    if (!searchQuery) {
      return options;
    }
    const query = searchQuery.toLowerCase();
    return options.filter(
      (opt) =>
        opt.label.toLowerCase().includes(query) ||
        opt.description?.toLowerCase().includes(query),
    );
  }, [options, searchQuery]);

  // Update position when opening
  const updatePosition = useCallback(() => {
    if (triggerRef.current) {
      const rect = triggerRef.current.getBoundingClientRect();
      setCoords({
        top: rect.bottom + 4 + window.scrollY,
        left: rect.left + window.scrollX,
        width: rect.width,
      });
    }
  }, []);

  // Handle open/close
  const handleOpen = useCallback(() => {
    if (disabled) {
      return;
    }
    updatePosition();
    setIsOpen(true);
    setActiveIndex(-1);
    setSearchQuery("");
  }, [disabled, updatePosition]);

  const handleClose = useCallback(() => {
    setIsOpen(false);
    setActiveIndex(-1);
    setSearchQuery("");
  }, []);

  // Handle selection
  const handleSelect = useCallback(
    (option: DropdownOption<T>) => {
      if (option.disabled) {
        return;
      }
      onChange?.(option.value);
      handleClose();
    },
    [onChange, handleClose],
  );

  // Keyboard navigation
  const handleKeyDown = useCallback(
    (e: React.KeyboardEvent) => {
      if (!isOpen) {
        if (e.key === "Enter" || e.key === " " || e.key === "ArrowDown") {
          e.preventDefault();
          handleOpen();
        }
        return;
      }

      switch (e.key) {
        case "Escape":
          e.preventDefault();
          handleClose();
          triggerRef.current?.focus();
          break;
        case "ArrowDown":
          e.preventDefault();
          setActiveIndex((prev) => {
            const next = prev + 1;
            return next >= filteredOptions.length ? 0 : next;
          });
          break;
        case "ArrowUp":
          e.preventDefault();
          setActiveIndex((prev) => {
            const next = prev - 1;
            return next < 0 ? filteredOptions.length - 1 : next;
          });
          break;
        case "Enter":
        case " ":
          e.preventDefault();
          if (activeIndex >= 0 && filteredOptions[activeIndex]) {
            handleSelect(filteredOptions[activeIndex]);
          }
          break;
        case "Tab":
          handleClose();
          break;
      }
    },
    [
      isOpen,
      handleOpen,
      handleClose,
      handleSelect,
      activeIndex,
      filteredOptions,
    ],
  );

  // Click outside to close
  useEffect(() => {
    if (!isOpen) {
      return;
    }

    const handleClickOutside = (e: MouseEvent) => {
      if (
        triggerRef.current &&
        !triggerRef.current.contains(e.target as Node) &&
        listRef.current &&
        !listRef.current.contains(e.target as Node)
      ) {
        handleClose();
      }
    };

    document.addEventListener("mousedown", handleClickOutside);
    return () => document.removeEventListener("mousedown", handleClickOutside);
  }, [isOpen, handleClose]);

  // Focus search when opened
  useEffect(() => {
    if (isOpen && searchable && searchRef.current) {
      searchRef.current.focus();
    }
  }, [isOpen, searchable]);

  // Update position on scroll/resize
  useEffect(() => {
    if (!isOpen) {
      return;
    }

    window.addEventListener("scroll", updatePosition, true);
    window.addEventListener("resize", updatePosition);
    return () => {
      window.removeEventListener("scroll", updatePosition, true);
      window.removeEventListener("resize", updatePosition);
    };
  }, [isOpen, updatePosition]);

  const styles = sizeStyles[size];

  const contextValue = useMemo(
    () => ({ isOpen, setIsOpen, activeIndex, setActiveIndex }),
    [isOpen, activeIndex],
  );

  const dropdownContent = (
    <AnimatePresence>
      {isOpen && (
        <motion.div
          ref={listRef}
          className={cn(
            "fixed z-[9999]",
            "bg-[#0A0A0A]",
            "border border-[rgba(255,255,255,0.1)]",
            "rounded-lg",
            "shadow-xl shadow-black/50",
            "overflow-hidden",
            "min-w-[180px]",
          )}
          style={{
            top: coords.top,
            left: coords.left,
            width: fullWidth ? coords.width : "auto",
            minWidth: Math.max(180, coords.width),
          }}
          initial={{ opacity: 0, y: -8, scale: 0.96 }}
          animate={{ opacity: 1, y: 0, scale: 1 }}
          exit={{ opacity: 0, y: -8, scale: 0.96 }}
          transition={{ duration: durationSeconds.fast, ease: "easeOut" }}
          role="listbox"
          aria-label={ariaLabel}
        >
          {/* Search Input */}
          {searchable && (
            <div className="p-2 border-b border-[rgba(255,255,255,0.06)]">
              <input
                ref={searchRef}
                type="text"
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                onKeyDown={handleKeyDown}
                placeholder="Search..."
                className={cn(
                  "w-full px-3 py-2",
                  "bg-[rgba(255,255,255,0.03)]",
                  "border border-[rgba(255,255,255,0.06)]",
                  "rounded-md",
                  "text-sm text-white",
                  "placeholder:text-[#525252]",
                  "focus:outline-none focus:border-[#0070F3]",
                )}
              />
            </div>
          )}

          {/* Options List */}
          <div className="max-h-[300px] overflow-y-auto py-1">
            {filteredOptions.length === 0 ? (
              <div className="px-4 py-3 text-sm text-[#525252] text-center">
                No options found
              </div>
            ) : (
              filteredOptions.map((option, index) => (
                <motion.button
                  key={String(option.value)}
                  type="button"
                  role="option"
                  aria-selected={option.value === value}
                  disabled={option.disabled}
                  onClick={() => handleSelect(option)}
                  onMouseEnter={() => setActiveIndex(index)}
                  className={cn(
                    "w-full flex items-center gap-3",
                    styles.item,
                    "text-left",
                    "transition-colors duration-100",
                    option.disabled
                      ? "opacity-50 cursor-not-allowed"
                      : "cursor-pointer",
                    activeIndex === index && "bg-[rgba(255,255,255,0.06)]",
                    option.value === value
                      ? "text-white"
                      : "text-[#A3A3A3] hover:text-white",
                  )}
                  whileTap={option.disabled ? undefined : { scale: 0.98 }}
                >
                  {/* Icon */}
                  {option.icon && (
                    <span className={cn(styles.icon, "flex-shrink-0")}>
                      {option.icon}
                    </span>
                  )}

                  {/* Label & Description */}
                  <div className="flex-1 min-w-0">
                    <div className="truncate">{option.label}</div>
                    {option.description && (
                      <div className="text-xs text-[#525252] truncate">
                        {option.description}
                      </div>
                    )}
                  </div>

                  {/* Check mark for selected */}
                  {option.value === value && (
                    <Check
                      className={cn(
                        styles.icon,
                        "text-[#0070F3] flex-shrink-0",
                      )}
                    />
                  )}
                </motion.button>
              ))
            )}
          </div>
        </motion.div>
      )}
    </AnimatePresence>
  );

  return (
    <DropdownContext.Provider value={contextValue}>
      <div className={cn("relative", fullWidth && "w-full")}>
        {/* Trigger */}
        {trigger ? (
          <div onClick={handleOpen}>{trigger}</div>
        ) : (
          <button
            ref={triggerRef}
            type="button"
            onClick={isOpen ? handleClose : handleOpen}
            onKeyDown={handleKeyDown}
            disabled={disabled}
            aria-expanded={isOpen}
            aria-haspopup="listbox"
            aria-label={ariaLabel}
            className={cn(
              "flex items-center justify-between",
              "bg-[#0A0A0A]",
              "border border-[rgba(255,255,255,0.1)]",
              "rounded-lg",
              "text-left",
              "transition-all duration-150",
              styles.trigger,
              fullWidth && "w-full",
              disabled
                ? "opacity-50 cursor-not-allowed"
                : "hover:border-[rgba(255,255,255,0.2)] focus:border-[#0070F3] focus:outline-none",
              isOpen && "border-[#0070F3]",
              className,
            )}
          >
            {/* Selected Value or Placeholder */}
            <span
              className={cn(
                "truncate",
                selectedOption ? "text-white" : "text-[#525252]",
              )}
            >
              {selectedOption ? (
                <span className="flex items-center gap-2">
                  {selectedOption.icon}
                  {selectedOption.label}
                </span>
              ) : (
                placeholder
              )}
            </span>

            {/* Chevron */}
            <ChevronDown
              className={cn(
                styles.icon,
                "text-[#525252] flex-shrink-0",
                "transition-transform duration-200",
                isOpen && "rotate-180",
              )}
            />
          </button>
        )}

        {/* Dropdown Portal */}
        {isMounted && createPortal(dropdownContent, document.body)}
      </div>
    </DropdownContext.Provider>
  );
}

// ━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━
// SIMPLE SELECT - Convenience wrapper for basic use cases
// ━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━

export interface SelectProps {
  options: Array<{ value: string; label: string }>;
  value?: string;
  onChange?: (value: string) => void;
  placeholder?: string;
  disabled?: boolean;
  size?: "sm" | "md" | "lg";
  fullWidth?: boolean;
  className?: string;
}

export function Select({
  options,
  value,
  onChange,
  placeholder,
  disabled,
  size,
  fullWidth,
  className,
}: SelectProps) {
  return (
    <Dropdown
      options={options}
      value={value}
      onChange={onChange}
      placeholder={placeholder}
      disabled={disabled}
      size={size}
      fullWidth={fullWidth}
      className={className}
    />
  );
}

// ━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━
// ACTION MENU - For dropdown menus with actions
// ━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━

export interface MenuAction {
  id: string;
  label: string;
  icon?: React.ReactNode;
  onClick: () => void;
  disabled?: boolean;
  destructive?: boolean;
}

export interface ActionMenuProps {
  actions: MenuAction[];
  trigger: React.ReactNode;
  align?: "start" | "end";
  className?: string;
}

export function ActionMenu({ actions, trigger, className }: ActionMenuProps) {
  const [isOpen, setIsOpen] = useState(false);
  const [coords, setCoords] = useState({ top: 0, left: 0 });
  const [isMounted, setIsMounted] = useState(false);
  const triggerRef = useRef<HTMLDivElement>(null);
  const menuRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    setIsMounted(true);
  }, []);

  const updatePosition = useCallback(() => {
    if (triggerRef.current) {
      const rect = triggerRef.current.getBoundingClientRect();
      setCoords({
        top: rect.bottom + 4 + window.scrollY,
        left: rect.left + window.scrollX,
      });
    }
  }, []);

  const handleOpen = useCallback(() => {
    updatePosition();
    setIsOpen(true);
  }, [updatePosition]);

  const handleClose = useCallback(() => {
    setIsOpen(false);
  }, []);

  // Click outside
  useEffect(() => {
    if (!isOpen) {
      return;
    }

    const handleClickOutside = (e: MouseEvent) => {
      if (
        triggerRef.current &&
        !triggerRef.current.contains(e.target as Node) &&
        menuRef.current &&
        !menuRef.current.contains(e.target as Node)
      ) {
        handleClose();
      }
    };

    document.addEventListener("mousedown", handleClickOutside);
    return () => document.removeEventListener("mousedown", handleClickOutside);
  }, [isOpen, handleClose]);

  const menuContent = (
    <AnimatePresence>
      {isOpen && (
        <motion.div
          ref={menuRef}
          className={cn(
            "fixed z-[9999]",
            "bg-[#0A0A0A]",
            "border border-[rgba(255,255,255,0.1)]",
            "rounded-lg",
            "shadow-xl shadow-black/50",
            "overflow-hidden",
            "min-w-[160px]",
            "py-1",
          )}
          style={{
            top: coords.top,
            left: coords.left,
          }}
          initial={{ opacity: 0, y: -8, scale: 0.96 }}
          animate={{ opacity: 1, y: 0, scale: 1 }}
          exit={{ opacity: 0, y: -8, scale: 0.96 }}
          transition={{ duration: durationSeconds.fast, ease: "easeOut" }}
        >
          {actions.map((action) => (
            <button
              key={action.id}
              type="button"
              onClick={() => {
                action.onClick();
                handleClose();
              }}
              disabled={action.disabled}
              className={cn(
                "w-full flex items-center gap-3 px-4 py-2",
                "text-sm text-left",
                "transition-colors duration-100",
                action.disabled
                  ? "opacity-50 cursor-not-allowed text-[#525252]"
                  : action.destructive
                    ? "text-[#EF4444] hover:bg-[rgba(239,68,68,0.1)]"
                    : "text-[#A3A3A3] hover:text-white hover:bg-[rgba(255,255,255,0.06)]",
              )}
            >
              {action.icon && <span className="w-4 h-4">{action.icon}</span>}
              {action.label}
            </button>
          ))}
        </motion.div>
      )}
    </AnimatePresence>
  );

  return (
    <>
      <div
        ref={triggerRef}
        onClick={isOpen ? handleClose : handleOpen}
        className={cn("inline-block cursor-pointer", className)}
      >
        {trigger}
      </div>
      {isMounted && createPortal(menuContent, document.body)}
    </>
  );
}

// Hook to use dropdown context
export function useDropdown() {
  const context = useContext(DropdownContext);
  if (!context) {
    throw new Error("useDropdown must be used within a Dropdown component");
  }
  return context;
}
