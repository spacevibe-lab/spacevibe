import type { Metadata } from "next";
import Link from "next/link";

import { WinchMark } from "@/components/winch-mark";

export const metadata: Metadata = { title: "Page not found · Winch" };

export default function NotFound() {
  return (
    <main id="main" className="lost">
      <WinchMark />
      <h1>This page does not exist.</h1>
      <Link className="button" href="/">Go to the Winch page</Link>
    </main>
  );
}
