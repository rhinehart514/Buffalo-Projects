const INSTALL_ICON_ASSETS = {
  192: { src: "/icons/icon-192.png", sizes: "192x192", type: "image/png" },
  512: { src: "/icons/icon-512.png", sizes: "512x512", type: "image/png" },
  1024: { src: "/icons/icon-1024.png", sizes: "1024x1024", type: "image/png" },
} as const;

export function installIcon(
  size: keyof typeof INSTALL_ICON_ASSETS,
  purpose: "any" | "maskable",
) {
  return { ...INSTALL_ICON_ASSETS[size], purpose };
}
