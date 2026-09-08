import type { Metadata } from "next";
import type { ReactNode } from "react";
import { getSiteUrl } from "../lib/site";
import "./globals.css";
export const metadata: Metadata = {
  metadataBase: new URL(getSiteUrl()),
  title: "More to work with. | Buffalo Projects",
  description:
    "Help people connect their projects to skills and local opportunities. Test Lightcast data in Buffalo Projects with your organization.",
  alternates: { canonical: "/early-access" },
  icons: { icon: "/early-access/favicon.svg" },
  openGraph: {
    type: "website",
    siteName: "Buffalo Projects",
    title: "More to work with.",
    description:
      "Lightcast data is coming to Buffalo Projects. We’re expanding early testing with local organizations.",
    url: "/early-access",
  },
  twitter: {
    card: "summary_large_image",
    title: "More to work with.",
    description: "Get an early look at what’s next for Buffalo Projects.",
  },
};
export default function Layout({ children }: { children: ReactNode }) {
  return (
    <html lang="en">
      <body>
        <a className="skip" href="#main">
          Skip to content
        </a>
        <main id="main">{children}</main>
      </body>
    </html>
  );
}
