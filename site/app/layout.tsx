import type { Metadata, Viewport } from "next";
import type { ReactNode } from "react";

import { SITE } from "@/components/content";

import "./globals.css";

const image = { url: "/og.jpg", width: 1200, height: 630, alt: "The spacevibe logo and the words: SpaceVibe. Your agents’ setup, in one app. Beside them, the SpaceVibe window." };

export const metadata: Metadata = {
  metadataBase: new URL(SITE.url),
  title: SITE.title,
  description: SITE.description,
  alternates: { canonical: "/" },
  openGraph: { title: SITE.title, description: SITE.description, url: SITE.url, siteName: "SpaceVibe", type: "website", images: [image] },
  twitter: { card: "summary_large_image", title: SITE.title, description: SITE.description, images: [image.url] },
  icons: { icon: { url: "/favicon.svg", type: "image/svg+xml" }, apple: "/apple-touch-icon.png" },
};

/** The browser chrome takes the page's ground, `--ground` in globals.css. */
export const viewport: Viewport = {
  themeColor: [
    { media: "(prefers-color-scheme: light)", color: "#ffffff" },
    { media: "(prefers-color-scheme: dark)", color: "#131315" },
  ],
};

export default function RootLayout({ children }: { children: ReactNode }) {
  return (
    <html lang="en">
      <body>
        <a className="skip" href="#main">Skip to content</a>
        {children}
      </body>
    </html>
  );
}
