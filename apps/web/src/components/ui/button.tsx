"use client";

import { mergeProps } from "@base-ui/react/merge-props";
import { useRender } from "@base-ui/react/use-render";
import { cva, type VariantProps } from "class-variance-authority";
import * as React from "react";

import { cn } from "~/lib/utils";

/** Slightly softer outline border for header chrome buttons in dark mode. */
const headerButtonDarkBorderClassName =
  "dark:border-[color:color-mix(in_srgb,var(--color-border)_80%,transparent)]";

// Variant taxonomy (visual treatment) × size axis × content (icon / text / icon+text).
//
//   filled      → default (primary) | tint | secondary | destructive | prominent | circle | send
//   outlined    → outline | primary-outline | secondary-outline | destructive-outline | chrome-outline
//   ghostly     → ghost | chrome | subtle | link
//
// Sizes pair text variants (chip/xs/sm/default/lg/xl) with their square
// icon-only counterparts (icon-chip/icon-xs/icon-sm/icon/icon-lg/icon-xl) at
// matching heights, so a text button and an icon-only button sit on the same
// baseline in a toolbar row. `chip`/`icon-chip` are for inline action pills
// inside queued-message rows, badges, etc.
//
// Visual style is intentionally flat — no drop shadows, no inset highlights, no
// pseudo-element edge glints. Buttons are solid color + border + hover-bg only.
// If you need depth, add a single new variant rather than reintroducing shadows
// piecewise; the flat look is the project default and what most surfaces expect.
//
// Adding a new variant? Mirror an existing one's border/focus treatment so the
// family stays visually coherent. Prefer adding a variant over passing a
// className override at the call site.
//
// The `shape` axis is orthogonal to variant × size: `capsule` turns any
// variant into a fully rounded pill (dialog footers detect the `rounded-full`
// class and skip their radius/sizing override for capsules).
//
// Control heights: two only. `default` (32px) is for main text buttons and `sm` (28px) for small
// ones; `icon-sm` is the 28px square (16px glyph) used by `IconButton`. A glyph beside a label is
// 14px in `sm` and 16px in `default`; the other sizes are opt-in for dense chrome or hero actions.
//
// Tiers: solid (`default`) for the one primary action of a region, `tint` (accent text on a low
// accent fill) for the second most important one, neutral (`outline`, `secondary`, `ghost`) for the rest.
//
// Radius scale (SpaceVibe Preset A tuned): every square or secondary button is a 10px
// squircle (`rounded-lg`), compact `xs`/`sm`/chip sizes drop to 8px (`rounded-md`), and only
// the primary text CTA (`variant="default"` at a text size) is a pill. Every label is 500 (DESIGN.md).
// The CTA pill uses `--radius-cta` rather than `rounded-full`, so dialog footers still give it
// their compact override; only an explicit `shape="capsule"` opts out of that.
const buttonVariants = cva(
  "[&_svg]:-mx-0.5 relative inline-flex shrink-0 cursor-pointer items-center justify-center gap-2 whitespace-nowrap rounded-lg border font-medium text-ui outline-none pointer-coarse:after:absolute pointer-coarse:after:size-full pointer-coarse:after:min-h-11 pointer-coarse:after:min-w-11 focus-visible:ring-2 focus-visible:ring-[color:var(--color-border-focus)] focus-visible:ring-offset-1 focus-visible:ring-offset-background disabled:pointer-events-none disabled:opacity-64 sm:text-ui [&_svg:not([class*='opacity-'])]:opacity-80 [&_svg:not([class*='size-'])]:size-4.5 sm:[&_svg:not([class*='size-'])]:size-4 [&_svg]:pointer-events-none [&_svg]:shrink-0",
  {
    defaultVariants: {
      shape: "default",
      size: "default",
      variant: "default",
    },
    variants: {
      shape: {
        capsule: "rounded-full",
        default: "",
      },
      size: {
        chip: "h-auto gap-1 rounded-md px-2 py-1 text-ui-sm sm:h-auto sm:text-ui-sm [&_svg:not([class*='size-'])]:size-3 sm:[&_svg:not([class*='size-'])]:size-3",
        default: "h-9 px-[calc(--spacing(3)-1px)] sm:h-8",
        icon: "size-9 sm:size-8",
        "icon-chip":
          "size-6 rounded-md sm:size-6 [&_svg:not([class*='size-'])]:size-3 sm:[&_svg:not([class*='size-'])]:size-3",
        "icon-lg": "size-10 sm:size-9",
        "icon-sm": "size-8 rounded-md sm:size-7",
        "icon-xl":
          "size-11 sm:size-10 [&_svg:not([class*='size-'])]:size-5 sm:[&_svg:not([class*='size-'])]:size-4.5",
        "icon-xs":
          "size-7 rounded-md sm:size-6 not-in-data-[slot=input-group]:[&_svg:not([class*='size-'])]:size-4 sm:not-in-data-[slot=input-group]:[&_svg:not([class*='size-'])]:size-3.5",
        lg: "h-10 px-[calc(--spacing(4)-1px)] sm:h-9",
        sm: "h-8 gap-2 rounded-md px-[calc(--spacing(3)-1px)] sm:h-7 [&_svg:not([class*='size-'])]:size-4 sm:[&_svg:not([class*='size-'])]:size-3.5",
        xl: "h-11 px-[calc(--spacing(4)-1px)] text-ui-lg sm:h-10 sm:text-ui-lg [&_svg:not([class*='size-'])]:size-5 sm:[&_svg:not([class*='size-'])]:size-4.5",
        xs: "h-7 gap-1 rounded-md px-[calc(--spacing(2)-1px)] text-ui-sm sm:h-6 sm:text-ui-xs [&_svg:not([class*='size-'])]:size-4 sm:[&_svg:not([class*='size-'])]:size-3.5",
      },
      variant: {
        chrome:
          "border-transparent bg-transparent text-muted-foreground focus-visible:ring-[color:var(--color-border-focus)] focus-visible:ring-offset-0 [:hover,[data-pressed]]:bg-[var(--color-background-elevated-secondary)] [:hover,[data-pressed]]:text-[var(--color-text-foreground)] data-pressed:bg-[var(--color-background-elevated-secondary)] data-pressed:text-[var(--color-text-foreground)]",
        "chrome-outline": `border-[color:var(--color-border)] bg-transparent text-[var(--color-text-foreground)] focus-visible:ring-[color:var(--color-border-focus)] [:hover,[data-pressed]]:bg-secondary ${headerButtonDarkBorderClassName} dark:[:hover,[data-pressed]]:bg-secondary [&_svg]:mx-0`,
        default:
          "border-transparent bg-primary text-primary-foreground [:hover,[data-pressed]]:bg-primary-hover",
        destructive:
          "border-destructive bg-destructive text-white [:hover,[data-pressed]]:bg-destructive/90",
        "destructive-outline":
          "border-[color:var(--color-border)] bg-[var(--color-background-elevated-primary-opaque)] text-destructive [:hover,[data-pressed]]:border-destructive/32 [:hover,[data-pressed]]:bg-destructive/4 [:hover,[data-pressed]]:text-destructive",
        ghost:
          "border-transparent bg-transparent text-muted-foreground focus-visible:ring-[color:var(--color-border-focus)] focus-visible:ring-offset-0 [:hover,[data-pressed]]:bg-[var(--color-background-button-secondary-hover)] [:hover,[data-pressed]]:text-[var(--color-text-foreground)] data-pressed:bg-[var(--color-background-button-secondary)] data-pressed:text-[var(--color-text-foreground)]",
        link: "border-transparent underline-offset-4 [:hover,[data-pressed]]:underline",
        outline:
          "border-[color:var(--color-border)] bg-transparent text-[var(--color-text-foreground)] focus-visible:ring-[color:var(--color-border-focus)] [:hover,[data-pressed]]:bg-[var(--color-background-elevated-secondary)] dark:[:hover,[data-pressed]]:bg-[var(--color-background-elevated-secondary)]",
        "primary-outline":
          "border-[color:var(--color-border)] bg-[var(--color-background-elevated-primary-opaque)] text-primary [:hover,[data-pressed]]:border-primary/32 [:hover,[data-pressed]]:bg-primary/4",
        prominent:
          "rounded-full border-transparent bg-[var(--color-text-foreground)] text-[var(--color-background-surface)] transition-[transform,opacity] duration-150 hover:scale-105 disabled:opacity-20 disabled:hover:scale-100",
        // Plain icon action in the composer (+, mic): no resting fill, a hover fill only.
        circle:
          "rounded-full border-transparent bg-transparent text-[var(--color-text-foreground)] transition-colors focus-visible:ring-[color:var(--color-border-focus)] focus-visible:ring-offset-0 [:hover,[data-pressed]]:bg-[var(--color-background-button-secondary-hover)]",
        // The composer's send (and its in-place stop): the accent fill, dimmed while disabled.
        send: "rounded-full border-transparent bg-[var(--primary)] text-[var(--primary-foreground)] transition-[transform,opacity] duration-150 hover:scale-105 disabled:opacity-20 disabled:hover:scale-100",
        // Workspace redesign composer (DESIGN.md section 9): a filled control on the field role,
        // with the open-item fill layered over it on hover and while its menu is open.
        tile: "border-transparent bg-[var(--color-background-control-opaque)] text-[var(--color-text-foreground)] transition-colors focus-visible:ring-[color:var(--color-border-focus)] focus-visible:ring-offset-0 [:hover,[data-pressed],[data-popup-open],[aria-expanded=true]]:[background-image:linear-gradient(var(--open-item),var(--open-item))]",
        // That composer's square send (and its in-place stop): the accent fill, the neutral
        // tile tone while disabled.
        "tile-send":
          "border-transparent bg-[var(--primary)] text-[var(--primary-foreground)] transition-colors focus-visible:ring-[color:var(--color-border-focus)] [:hover,[data-pressed]]:bg-primary-hover disabled:bg-[var(--color-background-control-opaque)] disabled:text-muted-foreground disabled:opacity-100 disabled:[background-image:linear-gradient(var(--open-item),var(--open-item))]",
        // Second tier: accent text on a low-opacity accent fill. Colours come from the
        // `--primary-tint*` tokens in index.css, which follow the user's accent.
        tint: "border-transparent bg-primary-tint text-primary-tint-foreground [:hover,[data-pressed]]:bg-primary-tint-hover",
        secondary:
          "border-transparent bg-secondary text-secondary-foreground [:active,[data-pressed]]:bg-secondary/80 [:hover,[data-pressed]]:bg-secondary/90",
        "secondary-outline":
          "border-[color:var(--color-border)] bg-[var(--color-background-elevated-primary-opaque)] text-[var(--color-text-foreground)] [:hover,[data-pressed]]:bg-secondary/12",
        subtle:
          "border-transparent bg-[var(--color-background-button-secondary)] text-[var(--color-text-foreground)] focus-visible:ring-[color:var(--color-border-focus)] focus-visible:ring-offset-0 [:hover,[data-pressed]]:bg-[var(--color-background-button-secondary-hover)]",
      },
    },
    compoundVariants: [
      {
        class:
          "!box-border !h-auto !min-h-7 gap-2 rounded-lg px-[calc(--spacing(3)-1px)] !py-1 text-ui sm:!h-auto sm:px-[calc(--spacing(3)-1px)] sm:text-ui-sm",
        size: "xs",
        variant: "chrome-outline",
      },
      {
        class: "!size-8 rounded-lg sm:!size-7",
        size: "icon-xs",
        variant: "chrome-outline",
      },
      // Primary CTA: a pill at every text size. Icon sizes keep the squircle.
      {
        class: "rounded-[var(--radius-cta)]",
        shape: "default",
        size: ["chip", "default", "lg", "sm", "xl", "xs"],
        variant: "default",
      },
      // Last, so a size's own radius (xs, icon-xs) never squares a capsule off.
      { class: "rounded-full", shape: "capsule" },
    ],
  },
);

interface ButtonProps extends useRender.ComponentProps<"button"> {
  variant?: VariantProps<typeof buttonVariants>["variant"];
  size?: VariantProps<typeof buttonVariants>["size"];
  shape?: VariantProps<typeof buttonVariants>["shape"];
}

// `ref` rides along in `...props` instead of going through `forwardRef`: React 19 passes it as a
// plain prop, and `mergeProps` forwards it to the rendered element either way. Pulling it out into
// a local made React Compiler read the whole component as a ref access during render and skip it —
// which costs every button on screen its auto-memoization.
function Button({ className, variant, size, shape, render, ...props }: ButtonProps) {
  const typeValue: React.ButtonHTMLAttributes<HTMLButtonElement>["type"] = render
    ? undefined
    : "button";

  const defaultProps = {
    className: cn(buttonVariants({ className, shape, size, variant })),
    "data-shape": shape === "capsule" ? "capsule" : undefined,
    "data-slot": "button",
    type: typeValue,
  };

  return useRender({
    defaultTagName: "button",
    props: mergeProps<"button">(defaultProps, props),
    render,
  });
}

/** Dialog footers and inline error actions share this sizing override. */
const dialogActionButtonClassName = "!h-auto !min-h-8 !rounded-md !px-3 !py-1 sm:!min-h-7";

export { Button, buttonVariants, dialogActionButtonClassName, headerButtonDarkBorderClassName };
