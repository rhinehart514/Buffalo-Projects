"use client";

// PublicNav now delegates to the shared public shell nav. The standalone
// implementation was retired when the (public) layout adopted the shared shell
// (PublicShellNav + PublicThemeProvider + PublicShellFooter): one nav with real
// IA that renders in both the light and dark token scopes. Kept as a thin
// re-export so any lingering import resolves to the canonical component.
//
// Note: PublicShellNav must be rendered inside a PublicThemeProvider (it reads
// the theme via context for the light/dark toggle).
export { PublicShellNav as PublicNav } from "@/components/public/PublicShellNav";
