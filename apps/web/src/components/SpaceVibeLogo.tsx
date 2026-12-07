// FILE: SpaceVibeLogo.tsx
// Purpose: Render the SpaceVibe mark as an inline SVG that follows theme foreground color.
// Layer: Web UI primitive.

import type { SVGProps } from "react";
import { cn } from "~/lib/utils";

export const SPACEVIBE_LOGO_PATHS = [
  "M 36 146 C 36 126 50 112 70 112 L 132 112 C 146 112 158 120 164 133 L 242 296 L 242 442 C 242 458 223 467 210 456 C 191 440 173 412 158 381 L 40 160 C 37 155 36 150 36 146 Z",
  "M 476 146 C 476 126 462 112 442 112 L 380 112 C 366 112 354 120 348 133 L 270 296 L 270 442 C 270 458 289 467 302 456 C 321 440 339 412 354 381 L 472 160 C 475 155 476 150 476 146 Z",
  "M 256 54 C 262 96 280 114 322 120 C 280 126 262 144 256 186 C 250 144 232 126 190 120 C 232 114 250 96 256 54 Z",
] as const;

export function SpaceVibeLogo({ className, ...props }: SVGProps<SVGSVGElement>) {
  const ariaLabel = props["aria-label"];

  return (
    <svg
      viewBox="0 0 512 512"
      fill="none"
      xmlns="http://www.w3.org/2000/svg"
      aria-hidden={ariaLabel ? undefined : true}
      {...props}
      className={cn("shrink-0 text-foreground", className)}
    >
      {SPACEVIBE_LOGO_PATHS.map((path) => (
        <path key={path} d={path} fill="currentColor" />
      ))}
    </svg>
  );
}
