import type { Metadata, Viewport } from "next";
import type { ReactNode } from "react";
import { Archivo } from "next/font/google";

import { SITE } from "@/components/content";

import "./globals.css";

// One family for the whole page: its width axis gives the wide, plate-like headlines.
const archivo = Archivo({ variable: "--font-archivo", subsets: ["latin"], axes: ["wdth"], display: "swap" });

const image = { url: "/og.jpg", width: 1200, height: 630, alt: "A winch lifting the Winch app window, beside the words: Winch pulls your agents’ setup into view." };

export const metadata: Metadata = {
  metadataBase: new URL(SITE.url),
  title: SITE.title,
  description: SITE.description,
  alternates: { canonical: "/" },
  openGraph: { title: SITE.title, description: SITE.description, url: SITE.url, siteName: "Winch", type: "website", images: [image] },
  twitter: { card: "summary_large_image", title: SITE.title, description: SITE.description, images: [image.url] },
  icons: { icon: "/icon.svg" },
};

/** The browser chrome takes the hero's ground, `--yellow` in globals.css. */
export const viewport: Viewport = { themeColor: "#ffc91f" };

export default function RootLayout({ children }: { children: ReactNode }) {
  return (
    <html lang="en" className={archivo.variable}>
      <body>
        <a className="skip" href="#main">Skip to content</a>
        {children}
      </body>
    </html>
  );
}
