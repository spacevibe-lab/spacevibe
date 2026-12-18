import { CircleCheckIcon, CircleDashedIcon, CircleIcon } from "~/lib/icons";
import { LiveStatusSpinner } from "../ui/spinner";
import { cn } from "~/lib/utils";
import { useTranslation } from "~/i18n";

type TaskProgressStep = {
  id: string;
  text: string;
  status: "pending" | "inProgress" | "completed";
};

/** `dock` is the composer dock's task list (DESIGN.md "Task rows"): status is the glyph
 *  alone, with no step numbers or strikethrough, and the running row on the open-item fill. */
export function TaskProgressSteps({
  steps,
  className,
  textClassName,
  variant: variantProp,
}: {
  steps: readonly TaskProgressStep[];
  className?: string;
  textClassName?: string;
  variant?: "list" | "dock";
}) {
  const { t } = useTranslation();
  const dock = (variantProp ?? "list") === "dock";

  return (
    <ol className={cn("space-y-0", className)}>
      {steps.map((step, index) => (
        <li
          key={step.id}
          data-task-status={step.status}
          className={cn(
            "flex items-start gap-2 py-1",
            dock && "rounded-md px-2",
            dock && step.status === "inProgress" && "bg-open-item",
          )}
          aria-label={t("common:symbol8", { value0: step.text, value1: step.status })}
        >
          <div
            className={cn(
              "flex h-5 shrink-0 items-center gap-1.5 text-ui leading-5",
              step.status === "completed"
                ? "text-[var(--color-text-foreground-tertiary)]"
                : step.status === "inProgress"
                  ? "text-muted-foreground"
                  : "text-[var(--color-text-foreground-tertiary)]",
            )}
          >
            <span className="flex size-3.5 items-center justify-center" aria-hidden>
              {step.status === "completed" ? (
                <CircleCheckIcon className="size-3.5" />
              ) : step.status === "inProgress" ? (
                <LiveStatusSpinner className="size-3.5" />
              ) : dock ? (
                <CircleIcon className="size-3.5" />
              ) : (
                <CircleDashedIcon className="size-3.5" />
              )}
            </span>
            {dock ? null : (
              <span className="tabular-nums" aria-hidden>
                {index + 1}.
              </span>
            )}
          </div>
          <p
            className={cn(
              "min-w-0 flex-1 text-ui leading-5 text-foreground",
              textClassName,
              step.status === "completed" && "text-[var(--color-text-foreground-tertiary)]",
              step.status === "completed" && !dock && "line-through",
              dock && step.status === "inProgress" && "font-medium",
            )}
          >
            {step.text}
          </p>
        </li>
      ))}
    </ol>
  );
}
