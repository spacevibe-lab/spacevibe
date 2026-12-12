// FILE: OnboardingScreen.tsx
// Purpose: One onboarding step: a single column with the title and its line of copy, the
//          step's content, and one footer that never moves between steps (Back on the left,
//          the primary action at the bottom right). Enter triggers the primary action unless
//          focus is on a control.
// Layer: Web UI layout component

import { useEffect, useEffectEvent, type ReactNode } from "react";

import { Button } from "~/components/ui/button";
import { DialogDescription, DialogTitle } from "~/components/ui/dialog";
import { Spinner } from "~/components/ui/spinner";
import { Tooltip, TooltipPopup, TooltipTrigger } from "~/components/ui/tooltip";

export interface OnboardingAction {
  readonly label: string;
  readonly onClick: () => void;
  readonly disabled?: boolean;
  readonly busy?: boolean;
  /** Tooltip shown while the action is disabled, saying why. */
  readonly disabledReason?: string;
}

/** The card every step's content sits in: card fill, 1px ring, card radius. */
export const ONBOARDING_CARD_CLASS_NAME =
  "flex min-h-0 flex-col overflow-hidden rounded-[var(--radius-card)] bg-card p-1 ring-1 ring-border";

const INTERACTIVE_TARGET =
  "input, textarea, select, button, a, [contenteditable=''], [contenteditable='true'], [role='switch'], [role='checkbox'], [role='textbox'], .xterm";

function usePrimaryOnEnter(action: OnboardingAction | undefined) {
  const readAction = useEffectEvent(() => action);
  useEffect(() => {
    const onKeyDown = (event: KeyboardEvent) => {
      const current = readAction();
      if (!current || current.disabled || current.busy) return;
      if (event.key !== "Enter" || event.defaultPrevented || event.isComposing) return;
      if (event.metaKey || event.ctrlKey || event.altKey || event.shiftKey) return;
      if (event.target instanceof Element && event.target.closest(INTERACTIVE_TARGET)) return;
      event.preventDefault();
      current.onClick();
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, []);
}

/**
 * A disabled button cannot take pointer events, so the reason tooltip hangs off a wrapper
 * that stays hoverable. Enabled buttons render bare.
 */
export function WithDisabledReason(props: {
  readonly reason: string | undefined;
  readonly disabled: boolean;
  readonly children: ReactNode;
}) {
  if (!props.disabled || !props.reason) return props.children;
  return (
    <Tooltip>
      <TooltipTrigger render={<span className="inline-flex" tabIndex={0} />}>
        {props.children}
      </TooltipTrigger>
      <TooltipPopup>
        <p>{props.reason}</p>
      </TooltipPopup>
    </Tooltip>
  );
}

export function OnboardingScreen(props: {
  readonly kicker?: string;
  readonly title: string;
  readonly description: ReactNode;
  readonly back: OnboardingAction;
  readonly primary: OnboardingAction;
  /** Secondary actions just left of the primary ("Not now", "Explore first"). */
  readonly extra?: ReactNode;
  /** A quiet action for the whole step, right of Back ("Re-detect"). */
  readonly leading?: ReactNode;
  readonly children?: ReactNode;
}) {
  usePrimaryOnEnter(props.primary);
  const { back, primary } = props;
  const primaryDisabled = Boolean(primary.disabled || primary.busy);
  return (
    <div className="flex min-h-0 flex-1 justify-center px-4 pt-2 sm:px-6 sm:pt-4">
      <div className="flex min-h-0 w-full max-w-160 flex-col gap-4 xl:max-w-180">
        <div className="flex shrink-0 flex-col gap-2">
          {props.kicker ? (
            <span className="text-ui font-medium text-muted-foreground">{props.kicker}</span>
          ) : null}
          <DialogTitle className="font-display text-[22px] leading-tight font-normal text-foreground">
            {props.title}
          </DialogTitle>
          <DialogDescription className="max-w-[60ch] text-ui text-muted-foreground">
            {props.description}
          </DialogDescription>
        </div>
        {props.children}
        <div className="mt-auto flex shrink-0 items-center gap-2 pt-3 pb-4 sm:pt-4 sm:pb-6">
          <WithDisabledReason reason={back.disabledReason} disabled={Boolean(back.disabled)}>
            <Button variant="outline" disabled={back.disabled} onClick={back.onClick}>
              {back.label}
            </Button>
          </WithDisabledReason>
          {props.leading}
          <span className="flex-1" />
          {props.extra}
          <WithDisabledReason reason={primary.disabledReason} disabled={primaryDisabled}>
            <Button
              shape="capsule"
              className="min-w-42 gap-2 px-4"
              disabled={primaryDisabled}
              onClick={primary.onClick}
            >
              {primary.busy ? <Spinner className="size-3.5" aria-hidden /> : null}
              {primary.label}
              <span aria-hidden className="text-ui-sm opacity-60">
                ↵
              </span>
            </Button>
          </WithDisabledReason>
        </div>
      </div>
    </div>
  );
}
