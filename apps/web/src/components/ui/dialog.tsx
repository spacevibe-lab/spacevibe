"use client";

import { Dialog as DialogPrimitive } from "@base-ui/react/dialog";
import { cn } from "~/lib/utils";
import { Button } from "~/components/ui/button";
import { ScrollArea } from "~/components/ui/scroll-area";
import { useTranslation } from "~/i18n";

const DialogCreateHandle = DialogPrimitive.createHandle;

const Dialog = DialogPrimitive.Root;

const DialogPortal = DialogPrimitive.Portal;

function DialogTrigger(props: DialogPrimitive.Trigger.Props) {
  return <DialogPrimitive.Trigger data-slot="dialog-trigger" {...props} />;
}

function DialogClose(props: DialogPrimitive.Close.Props) {
  return <DialogPrimitive.Close data-slot="dialog-close" {...props} />;
}

function DialogBackdrop({ className, ...props }: DialogPrimitive.Backdrop.Props) {
  return (
    <DialogPrimitive.Backdrop
      className={cn(
        "fixed inset-0 z-50 bg-black/60 transition-all duration-200 data-ending-style:opacity-0 data-starting-style:opacity-0",
        className,
      )}
      data-slot="dialog-backdrop"
      {...props}
    />
  );
}

/**
 * The stage: dialogs centre in the main column (the area right of the sidebar), whose rect
 * `lib/mainColumnStage.ts` publishes as `--main-column-left` / `--main-column-width`. Without a
 * column (onboarding, no sidebar) the variables are unset and the stage is the window. The scrim
 * stays full-window. While the messages island shows, the stage ends at its top edge
 * (`--message-island-top`, published by the same module) so the dialog centres in the space above.
 */
const dialogStageViewportClassName =
  "fixed top-0 bottom-[calc(100%-var(--message-island-top,100%))] left-[var(--main-column-left,0px)] z-50 grid w-[var(--main-column-width,100%)] grid-rows-[1fr_auto_1fr] justify-items-center p-4";

function DialogViewport({ className, ...props }: DialogPrimitive.Viewport.Props) {
  return (
    <DialogPrimitive.Viewport
      className={cn(dialogStageViewportClassName, className)}
      data-slot="dialog-viewport"
      {...props}
    />
  );
}

/**
 * Single dialog surface: the opaque popover fill, a `--radius-dialog` shell with a 1px border and
 * `--shadow-dialog`. No glass or blur: keep this surface opaque. */
const dialogPopupClassName =
  "-translate-y-[calc(1.25rem*var(--nested-dialogs))] relative row-start-2 flex max-h-full min-h-0 w-full min-w-0 max-w-lg scale-[calc(1-0.1*var(--nested-dialogs))] flex-col rounded-[var(--radius-dialog)] border border-[color:var(--color-border)] bg-popover text-[var(--color-text-foreground)] shadow-[shadow:var(--shadow-dialog)] opacity-[calc(1-0.1*var(--nested-dialogs))] transition-[scale,opacity,translate] duration-200 ease-in-out will-change-transform data-nested:data-ending-style:translate-y-8 data-nested:data-starting-style:translate-y-8 data-nested-dialog-open:origin-top data-ending-style:scale-98 data-starting-style:scale-98 data-ending-style:opacity-0 data-starting-style:opacity-0";

// Footer buttons are 32px tall with 12px side padding (the Button `default` padding), as wide as
// their label. Icon-only and capsule-shaped buttons keep their own geometry.
const dialogFooterButtonClassName =
  "[&_[data-slot=button]:not([class*='size-9']):not([class*='size-8']):not([class*='size-7']):not([class*='rounded-full'])]:!h-8 [&_[data-slot=button]:not([class*='size-9']):not([class*='size-8']):not([class*='size-7']):not([class*='rounded-full'])]:!rounded-md";

/** Shared label style for form fields inside dialogs (SpaceEditorDialog, AddProviderAccountDialog). */
const dialogFieldLabelClassName = "text-ui-sm font-medium text-muted-foreground";

const dialogPanelFieldClassName =
  "[&_[data-slot=textarea-control]]:min-h-24 [&_[data-slot=textarea-control]_[data-slot=textarea]]:px-3 [&_[data-slot=textarea-control]_[data-slot=textarea]]:py-2";

/** Edge-to-edge surface for full-window flows (the first-run onboarding). */
const dialogFullScreenPopupClassName =
  "row-start-1 h-full max-h-none w-full max-w-none rounded-none border-0 shadow-none dark:shadow-none";

function DialogPopup({
  className,
  children,
  bottomStickOnMobile: bottomStickOnMobileProp,
  fullScreen = false,
  ...props
}: DialogPrimitive.Popup.Props & {
  bottomStickOnMobile?: boolean;
  /** Fill the whole window instead of floating a centered card. */
  fullScreen?: boolean;
}) {
  const bottomStickOnMobile = !fullScreen && (bottomStickOnMobileProp ?? true);
  return (
    <DialogPortal>
      <DialogBackdrop />
      <DialogViewport
        className={cn(
          fullScreen && "left-0 w-full grid-rows-1 p-0",
          bottomStickOnMobile && "max-sm:grid-rows-[1fr_auto] max-sm:p-0 max-sm:pt-12",
        )}
      >
        <DialogPrimitive.Popup
          className={cn(
            dialogPopupClassName,
            fullScreen && dialogFullScreenPopupClassName,
            bottomStickOnMobile &&
              "max-sm:max-w-none max-sm:rounded-none max-sm:border-x-0 max-sm:border-t max-sm:border-b-0 max-sm:opacity-[calc(1-min(var(--nested-dialogs),1))] max-sm:data-ending-style:translate-y-4 max-sm:data-starting-style:translate-y-4",
            className,
          )}
          data-slot="dialog-popup"
          {...props}
        >
          {children}
        </DialogPrimitive.Popup>
      </DialogViewport>
    </DialogPortal>
  );
}

function DialogHeader({ className, ...props }: React.ComponentProps<"div">) {
  return (
    <div
      className={cn(
        "flex flex-col gap-2 px-4 pt-4 pb-2 in-[[data-slot=dialog-popup]:has([data-slot=dialog-panel])]:pb-1",
        className,
      )}
      data-slot="dialog-header"
      {...props}
    />
  );
}

function DialogFooter({
  className,
  variant: variantProp,
  ...props
}: React.ComponentProps<"div"> & {
  variant?: "default" | "bare";
}) {
  const variant = variantProp ?? "default";
  return (
    <div
      className={cn(
        "flex flex-col-reverse gap-3 sm:flex-row sm:justify-end",
        dialogFooterButtonClassName,
        variant === "default" &&
          "px-4 py-3 in-[[data-slot=dialog-panel]]:px-0 in-[[data-slot=dialog-panel]]:pb-0",
        variant === "bare" &&
          "px-4 pt-3 pb-4 in-[[data-slot=dialog-panel]]:px-0 in-[[data-slot=dialog-panel]]:pb-0",
        className,
      )}
      data-slot="dialog-footer"
      {...props}
    />
  );
}

/** Footer for a dialog with no other action: one secondary Close (Esc closes too). */
function DialogCloseFooter({ variant }: { variant?: "default" | "bare" }) {
  const { t } = useTranslation();
  return (
    <DialogFooter {...(variant ? { variant } : {})}>
      <DialogClose render={<Button variant="outline" />}>{t("common:app_close")}</DialogClose>
    </DialogFooter>
  );
}

function DialogTitle({ className, ...props }: DialogPrimitive.Title.Props) {
  return (
    <DialogPrimitive.Title
      className={cn("font-display font-medium text-ui-xl leading-6", className)}
      data-slot="dialog-title"
      {...props}
    />
  );
}

function DialogDescription({ className, ...props }: DialogPrimitive.Description.Props) {
  return (
    <DialogPrimitive.Description
      className={cn("text-muted-foreground text-ui leading-snug", className)}
      data-slot="dialog-description"
      {...props}
    />
  );
}

function DialogPanel({
  className,
  scrollFade,
  ...props
}: React.ComponentProps<"div"> & { scrollFade?: boolean }) {
  // The body scrolls inside the popup with its scrollbar always visible; no edge fade by default.
  return (
    <ScrollArea
      className="**:data-[slot=scroll-area-scrollbar]:opacity-100"
      scrollFade={scrollFade ?? false}
      scrollbarGutter
    >
      <div
        className={cn(
          "px-4 pb-4 pt-1 in-[[data-slot=dialog-popup]:has([data-slot=dialog-header])]:pt-0 in-[[data-slot=dialog-popup]:has(>[data-slot=dialog-footer])]:pb-3",
          dialogPanelFieldClassName,
          className,
        )}
        data-slot="dialog-panel"
        {...props}
      />
    </ScrollArea>
  );
}

export {
  dialogFieldLabelClassName,
  dialogFooterButtonClassName,
  dialogStageViewportClassName,
  DialogCreateHandle,
  Dialog,
  DialogTrigger,
  DialogPortal,
  DialogClose,
  DialogBackdrop,
  DialogPopup,
  DialogHeader,
  DialogFooter,
  DialogCloseFooter,
  DialogTitle,
  DialogDescription,
  DialogPanel,
  DialogViewport,
};
