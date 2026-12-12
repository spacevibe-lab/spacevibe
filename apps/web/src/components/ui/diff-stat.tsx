// FILE: diff-stat.tsx
// Purpose: Single source of truth for the "+insertions −deletions" pair rendered
//          wherever the app surfaces diff size (git dialogs, environment panel,
//          branch selector, chat header).
// Layer: UI primitive

import type { ReactNode } from "react";
import { useTranslation } from "~/i18n";
import { cn } from "~/lib/utils";
import { formatShortCount } from "~/lib/formatShortCount";

export function DiffStat({
  insertions,
  deletions,
  separator,
  className,
  short = false,
}: {
  insertions: number;
  deletions: number;
  /** Rendered between the two counts — e.g. a "/" in dense file rows. */
  separator?: ReactNode;
  className?: string;
  /** Shorten counts of 1,000 or more ("1.2k") so a fixed-width badge keeps its width. */
  short?: boolean;
}) {
  const { formatLocale } = useTranslation();
  const format = (value: number) =>
    short ? formatShortCount(value, formatLocale) : value.toLocaleString(formatLocale);
  return (
    <span
      className={cn("inline-flex items-center gap-1 tabular-nums", className)}
      data-slot="diff-stat"
    >
      <span className="text-success">+{format(insertions)}</span>
      {separator}
      <span className="text-destructive">−{format(deletions)}</span>
    </span>
  );
}
