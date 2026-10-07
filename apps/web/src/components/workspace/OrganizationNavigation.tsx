"use client";

import {
  createContext,
  useContext,
  useMemo,
  useState,
  type ReactNode,
} from "react";

export const ORGANIZATION_SECTIONS = [
  "Overview",
  "Briefs & offerings",
  "Projects",
  "Information",
  "Team",
] as const;
export type OrganizationSection = (typeof ORGANIZATION_SECTIONS)[number];
type OrganizationNavigation = {
  id: string;
  name: string;
  section: OrganizationSection;
  onSelect: (section: OrganizationSection) => void;
};
const Context = createContext<{
  navigation: OrganizationNavigation | null;
  setNavigation: (navigation: OrganizationNavigation | null) => void;
} | null>(null);

/** The organization owns section state; the shell supplies its navigation surface. */
export function OrganizationNavigationProvider({
  children,
}: {
  children: ReactNode;
}) {
  const [navigation, setNavigation] = useState<OrganizationNavigation | null>(
    null,
  );
  const value = useMemo(() => ({ navigation, setNavigation }), [navigation]);
  return <Context.Provider value={value}>{children}</Context.Provider>;
}
export function useOrganizationNavigation() {
  return useContext(Context);
}
