"use client";

/**
 * Design System v2 - Tabs Component
 * "Effortless Premium" - Navigation that guides, not confuses
 *
 * For organizing content into switchable panels.
 * Smooth indicator animations and keyboard navigation.
 */

import { motion } from "framer-motion";
import React, {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useRef,
  useState,
} from "react";

import { durationSeconds } from "../../tokens";

import { cn } from "@/lib/utils";

// ━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━
// TYPES
// ━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━

export interface Tab {
  id: string;
  label: string;
  icon?: React.ReactNode;
  badge?: string | number;
  disabled?: boolean;
}

export type TabsVariant = "underline" | "pills" | "segment";
export type TabsSize = "sm" | "md" | "lg";

export interface TabsProps {
  /** Tab definitions */
  tabs: Tab[];
  /** Active tab ID */
  activeTab: string;
  /** Callback when tab changes */
  onChange: (tabId: string) => void;
  /** Visual variant */
  variant?: TabsVariant;
  /** Size */
  size?: TabsSize;
  /** Full width tabs */
  fullWidth?: boolean;
  /** Custom className */
  className?: string;
  /** Children (TabPanel components) */
  children?: React.ReactNode;
}

// ━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━
// CONTEXT
// ━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━

interface TabsContextValue {
  activeTab: string;
  variant: TabsVariant;
}

const TabsContext = createContext<TabsContextValue | null>(null);

// ━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━
// SIZE STYLES
// ━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━

const sizeStyles: Record<
  TabsSize,
  { tab: string; icon: string; badge: string }
> = {
  sm: {
    tab: "px-3 py-1.5 text-xs gap-1.5",
    icon: "w-3.5 h-3.5",
    badge: "px-1.5 py-0.5 text-[10px]",
  },
  md: {
    tab: "px-4 py-2 text-sm gap-2",
    icon: "w-4 h-4",
    badge: "px-2 py-0.5 text-xs",
  },
  lg: {
    tab: "px-5 py-2.5 text-base gap-2",
    icon: "w-5 h-5",
    badge: "px-2 py-1 text-xs",
  },
};

// ━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━
// TABS COMPONENT
// ━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━

export function Tabs({
  tabs,
  activeTab,
  onChange,
  variant = "underline",
  size = "md",
  fullWidth = false,
  className,
  children,
}: TabsProps) {
  const [indicatorStyle, setIndicatorStyle] = useState({ left: 0, width: 0 });
  const tabRefs = useRef<Map<string, HTMLButtonElement>>(new Map());
  const containerRef = useRef<HTMLDivElement>(null);

  const styles = sizeStyles[size];

  // Update indicator position
  const updateIndicator = useCallback(() => {
    const activeElement = tabRefs.current.get(activeTab);
    const container = containerRef.current;

    if (activeElement && container) {
      const containerRect = container.getBoundingClientRect();
      const tabRect = activeElement.getBoundingClientRect();

      setIndicatorStyle({
        left: tabRect.left - containerRect.left,
        width: tabRect.width,
      });
    }
  }, [activeTab]);

  useEffect(() => {
    updateIndicator();
    window.addEventListener("resize", updateIndicator);
    return () => window.removeEventListener("resize", updateIndicator);
  }, [updateIndicator, activeTab]);

  // Keyboard navigation
  const handleKeyDown = useCallback(
    (e: React.KeyboardEvent, currentIndex: number) => {
      const enabledTabs = tabs.filter((t) => !t.disabled);
      const currentEnabledIndex = enabledTabs.findIndex(
        (t) => t.id === tabs[currentIndex]?.id,
      );

      let nextIndex = currentEnabledIndex;

      switch (e.key) {
        case "ArrowLeft":
          e.preventDefault();
          nextIndex =
            currentEnabledIndex > 0
              ? currentEnabledIndex - 1
              : enabledTabs.length - 1;
          break;
        case "ArrowRight":
          e.preventDefault();
          nextIndex =
            currentEnabledIndex < enabledTabs.length - 1
              ? currentEnabledIndex + 1
              : 0;
          break;
        case "Home":
          e.preventDefault();
          nextIndex = 0;
          break;
        case "End":
          e.preventDefault();
          nextIndex = enabledTabs.length - 1;
          break;
        default:
          return;
      }

      const nextTab = enabledTabs[nextIndex];
      if (nextTab) {
        onChange(nextTab.id);
        tabRefs.current.get(nextTab.id)?.focus();
      }
    },
    [tabs, onChange],
  );

  const contextValue = useMemo(
    () => ({ activeTab, variant }),
    [activeTab, variant],
  );

  return (
    <TabsContext.Provider value={contextValue}>
      <div className={cn("space-y-4", className)}>
        {/* Tab List */}
        <div
          ref={containerRef}
          role="tablist"
          className={cn(
            "relative flex",
            fullWidth && "w-full",
            // Variant-specific container styles
            variant === "underline" &&
              "border-b border-[rgba(255,255,255,0.06)]",
            variant === "pills" && "gap-1",
            variant === "segment" && [
              "p-1 rounded-lg",
              "bg-[rgba(255,255,255,0.03)]",
              "border border-[rgba(255,255,255,0.06)]",
            ],
          )}
        >
          {tabs.map((tab, index) => {
            const isActive = tab.id === activeTab;

            return (
              <button
                key={tab.id}
                ref={(el) => {
                  if (el) {
                    tabRefs.current.set(tab.id, el);
                  }
                }}
                role="tab"
                type="button"
                aria-selected={isActive}
                aria-controls={`panel-${tab.id}`}
                tabIndex={isActive ? 0 : -1}
                disabled={tab.disabled}
                onClick={() => onChange(tab.id)}
                onKeyDown={(e) => handleKeyDown(e, index)}
                className={cn(
                  "relative flex items-center justify-center",
                  "font-medium",
                  "transition-colors duration-150",
                  "focus:outline-none focus-visible:ring-2 focus-visible:ring-[#0070F3] focus-visible:ring-offset-2 focus-visible:ring-offset-[#0A0A0A]",
                  styles.tab,
                  fullWidth && "flex-1",
                  tab.disabled && "opacity-50 cursor-not-allowed",
                  // Variant-specific tab styles
                  variant === "underline" && [
                    isActive
                      ? "text-white"
                      : "text-[#525252] hover:text-[#A3A3A3]",
                    "pb-3 -mb-px",
                  ],
                  variant === "pills" && [
                    "rounded-md",
                    isActive
                      ? "bg-[#0070F3] text-white"
                      : "text-[#525252] hover:text-white hover:bg-[rgba(255,255,255,0.06)]",
                  ],
                  variant === "segment" && [
                    "rounded-md",
                    isActive
                      ? "text-white"
                      : "text-[#525252] hover:text-[#A3A3A3]",
                  ],
                )}
              >
                {/* Icon */}
                {tab.icon && (
                  <span className={cn(styles.icon, "flex-shrink-0")}>
                    {tab.icon}
                  </span>
                )}

                {/* Label */}
                <span>{tab.label}</span>

                {/* Badge */}
                {tab.badge !== undefined && (
                  <span
                    className={cn(
                      "rounded-full",
                      "bg-[rgba(255,255,255,0.1)]",
                      "text-[#A3A3A3]",
                      styles.badge,
                    )}
                  >
                    {tab.badge}
                  </span>
                )}
              </button>
            );
          })}

          {/* Animated Indicator */}
          {variant === "underline" && (
            <motion.div
              className="absolute bottom-0 h-0.5 bg-[#0070F3] rounded-full"
              animate={{
                left: indicatorStyle.left,
                width: indicatorStyle.width,
              }}
              transition={{
                type: "spring",
                stiffness: 500,
                damping: 35,
              }}
            />
          )}

          {variant === "segment" && (
            <motion.div
              className="absolute inset-y-1 bg-[rgba(255,255,255,0.06)] rounded-md"
              animate={{
                left: indicatorStyle.left,
                width: indicatorStyle.width,
              }}
              transition={{
                type: "spring",
                stiffness: 500,
                damping: 35,
              }}
              style={{ zIndex: 0 }}
            />
          )}
        </div>

        {/* Tab Panels */}
        {children}
      </div>
    </TabsContext.Provider>
  );
}

// ━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━
// TAB PANEL
// ━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━

export interface TabPanelProps {
  /** Tab ID this panel belongs to */
  tabId: string;
  /** Panel content */
  children: React.ReactNode;
  /** Keep mounted when inactive */
  keepMounted?: boolean;
  /** Custom className */
  className?: string;
}

export function TabPanel({
  tabId,
  children,
  keepMounted = false,
  className,
}: TabPanelProps) {
  const context = useContext(TabsContext);

  if (!context) {
    throw new Error("TabPanel must be used within a Tabs component");
  }

  const { activeTab } = context;
  const isActive = activeTab === tabId;

  if (!isActive && !keepMounted) {
    return null;
  }

  return (
    <motion.div
      role="tabpanel"
      id={`panel-${tabId}`}
      aria-labelledby={tabId}
      hidden={!isActive}
      initial={false}
      animate={{
        opacity: isActive ? 1 : 0,
        y: isActive ? 0 : 8,
      }}
      transition={{ duration: durationSeconds.fast }}
      className={cn(!isActive && "hidden", className)}
    >
      {children}
    </motion.div>
  );
}

// ━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━
// SIMPLE TABS - Convenience component for basic use
// ━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━

export interface SimpleTabsProps {
  /** Tab items with content */
  items: Array<{
    id: string;
    label: string;
    icon?: React.ReactNode;
    content: React.ReactNode;
    disabled?: boolean;
  }>;
  /** Default active tab (defaults to first tab) */
  defaultTab?: string;
  /** Controlled active tab */
  activeTab?: string;
  /** Callback when tab changes */
  onChange?: (tabId: string) => void;
  /** Visual variant */
  variant?: TabsVariant;
  /** Size */
  size?: TabsSize;
  /** Full width */
  fullWidth?: boolean;
  /** Custom className */
  className?: string;
}

export function SimpleTabs({
  items,
  defaultTab,
  activeTab: controlledActiveTab,
  onChange,
  variant,
  size,
  fullWidth,
  className,
}: SimpleTabsProps) {
  const [internalActiveTab, setInternalActiveTab] = useState(
    defaultTab || items[0]?.id || "",
  );

  const activeTab = controlledActiveTab ?? internalActiveTab;

  const handleChange = useCallback(
    (tabId: string) => {
      setInternalActiveTab(tabId);
      onChange?.(tabId);
    },
    [onChange],
  );

  const tabs = items.map((item) => ({
    id: item.id,
    label: item.label,
    icon: item.icon,
    disabled: item.disabled,
  }));

  return (
    <Tabs
      tabs={tabs}
      activeTab={activeTab}
      onChange={handleChange}
      variant={variant}
      size={size}
      fullWidth={fullWidth}
      className={className}
    >
      {items.map((item) => (
        <TabPanel key={item.id} tabId={item.id}>
          {item.content}
        </TabPanel>
      ))}
    </Tabs>
  );
}

// Hook to get tab context
export function useTabs() {
  const context = useContext(TabsContext);
  if (!context) {
    throw new Error("useTabs must be used within a Tabs component");
  }
  return context;
}
