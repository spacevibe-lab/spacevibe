// FILE: SpaceVibeLogo.tsx
// Purpose: Render the SpaceVibe mark as an inline SVG that follows theme foreground color.
// Layer: Web UI primitive.

import type { SVGProps } from "react";
import { cn } from "~/lib/utils";

// The ribbon (one band crossing over itself) and the four-point star, as filled paths on a 512 grid.
export const SPACEVIBE_LOGO_PATHS = [
  "M220.1 352.3Q229 362.7 235.1 370.3Q241.2 377.9 246.1 384.6Q228 410.6 228 422Q228 430.9 234.5 435.9Q242.4 442 256 442Q269.6 442 277.5 435.9Q284 430.9 284 422Q284 405.8 247.6 360.3Q223.5 330.2 157.2 258.9Q96.7 193.8 70.7 162.9Q68.1 159.8 66.9 156Q65.7 152.2 66.1 148.3Q66.4 144.3 68.3 140.8Q70.1 137.2 73.1 134.7Q76.2 132.1 80 130.9Q83.8 129.7 87.7 130.1Q91.7 130.4 95.2 132.3Q98.8 134.1 101.3 137.1Q126.7 167.3 186.5 231.6Q253.8 304 278.9 335.4Q299.5 361.2 310.2 380.1Q324 404.3 324 422Q324 450.6 301.9 467.6Q283.2 482 256 482Q228.8 482 210.1 467.6Q188 450.6 188 422Q188 404.3 201.8 380.1Q208.8 367.7 220.1 352.3ZM441.3 162.9Q415.3 193.8 354.8 258.9Q316.8 299.7 292.7 327Q292 326.2 291.4 325.4Q281.9 313.6 266.7 296.1Q290.3 269.5 325.5 231.6Q385.3 167.3 410.7 137.1Q413.2 134.1 416.8 132.3Q420.3 130.4 424.3 130.1Q428.2 129.7 432 130.9Q435.8 132.1 438.9 134.7Q441.9 137.2 443.7 140.8Q445.6 144.3 445.9 148.3Q446.3 152.2 445.1 156Q443.9 159.8 441.3 162.9Z",
  "M256 34C262.8 94.2 283.4 119.5 332 128C283.4 136.5 262.8 161.8 256 222C249.2 161.8 228.6 136.5 180 128C228.6 119.5 249.2 94.2 256 34Z",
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
