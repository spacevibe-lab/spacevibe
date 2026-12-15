// FILE: DiffTruncationWarning.tsx
// Purpose: Shared warning for repository diff surfaces backed by size-bounded patch reads.
// Layer: Web diff presentation

import type { HTMLAttributes } from "react";

import { TriangleAlertIcon } from "~/lib/icons";
import { cn } from "~/lib/utils";
import { Alert, AlertDescription, AlertTitle } from "./ui/alert";
import { useTranslation } from "~/i18n";

export const DEFAULT_DIFF_TRUNCATION_MESSAGE =
  "SpaceVibe stopped reading at the diff size limit. Some files or changes may be missing.";

export function DiffTruncationWarning({
  variant = "default",
  className,
  children = DEFAULT_DIFF_TRUNCATION_MESSAGE,
  ...props
}: HTMLAttributes<HTMLDivElement> & { variant?: "default" | "workspace" }) {
  const { t } = useTranslation();

  if (variant === "workspace") {
    return (
      <Alert
        {...props}
        variant="warning"
        size="sm"
        className={cn(
          "shrink-0 rounded-xl border-transparent [&>svg]:size-3.5 bg-[color-mix(in_srgb,var(--warning)_8%,var(--card))] px-3 py-2",
          className,
        )}
      >
        <TriangleAlertIcon aria-hidden="true" />
        <AlertTitle>{t("common:partialDiff")}</AlertTitle>
        <AlertDescription>{children}</AlertDescription>
      </Alert>
    );
  }

  return (
    <Alert {...props} variant="warning" size="sm" className={cn("shrink-0", className)}>
      <TriangleAlertIcon aria-hidden="true" />
      <AlertTitle>{t("common:partialDiff")}</AlertTitle>
      <AlertDescription>{children}</AlertDescription>
    </Alert>
  );
}
