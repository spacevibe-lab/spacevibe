import type { Metadata } from "next";
import Link from "next/link";

import { SpacevibeLogo } from "@/components/spacevibe-logo";

export const metadata: Metadata = { title: "Page not found · SpaceVibe" };

export default function NotFound() {
  return (
    <main id="main" className="lost">
      <SpacevibeLogo />
      <h1>This page does not exist.</h1>
      <Link className="button" href="/">Go to the SpaceVibe page</Link>
    </main>
  );
}
