// FILE: InAppConfirmDialog.tsx
// Purpose: The in-app confirm: names its action with a verb button, shows the item it acts on and
// opens a destructive confirm with focus on Cancel so Enter alone never confirms.
// Layer: Web overlay
// Depends on: the alert dialog frame, ProviderIcon and the `ConfirmRequest` contract.

import type { ConfirmItem, ConfirmRequest } from "@spacevibe/contracts";
import { Fragment, useRef, useState } from "react";

import { ProviderIcon } from "~/components/ProviderIcon";
import {
  AlertDialog,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogPopup,
  AlertDialogTitle,
} from "~/components/ui/alert-dialog";
import { Button } from "~/components/ui/button";
import { DEFAULT_CONFIRM_CANCEL_LABEL, splitPathAfterSlashes } from "~/lib/confirmRequest";
import { observeNativeSurfaceOverlay } from "~/lib/nativeSurfaceOcclusion";

function ConfirmItemBlock({ item }: { item: ConfirmItem }) {
  const branch = item.branch?.trim();
  return (
    <div
      data-slot="confirm-item"
      className="flex min-w-0 flex-col gap-0.5 rounded-md bg-background px-3 py-2"
    >
      {item.kind === "thread" ? (
        <div className="flex min-w-0 items-start gap-2">
          {item.provider ? (
            <ProviderIcon provider={item.provider} className="mt-[5px] size-3 shrink-0" />
          ) : null}
          <span className="min-w-0 text-ui font-medium leading-snug break-words text-foreground">
            {item.title}
          </span>
        </div>
      ) : (
        <span className="min-w-0 font-mono text-ui-sm leading-snug break-words text-foreground">
          {splitPathAfterSlashes(item.path).map((part, index) => (
            <Fragment key={`${index}:${part}`}>
              {part}
              <wbr />
            </Fragment>
          ))}
        </span>
      )}
      {branch ? (
        <span className="min-w-0 text-ui-xs leading-snug break-words text-muted-foreground">
          {branch}
        </span>
      ) : null}
    </div>
  );
}

export function InAppConfirmDialog({
  request,
  onAnswer,
  onClosed,
}: {
  request: ConfirmRequest;
  onAnswer: (confirmed: boolean) => void;
  /** After the exit transition, so the host can unmount. */
  onClosed: () => void;
}) {
  const [open, setOpen] = useState(true);
  const answeredRef = useRef(false);
  const cancelRef = useRef<HTMLButtonElement>(null);
  const confirmRef = useRef<HTMLButtonElement>(null);
  const destructive = request.destructive === true;

  const answer = (confirmed: boolean) => {
    if (answeredRef.current) return;
    answeredRef.current = true;
    onAnswer(confirmed);
    setOpen(false);
  };

  return (
    <AlertDialog
      open={open}
      onOpenChange={(next) => {
        if (!next) answer(false);
      }}
      onOpenChangeComplete={(next) => {
        if (!next) onClosed();
      }}
    >
      <AlertDialogPopup
        ref={observeNativeSurfaceOverlay}
        className="max-w-[420px]"
        bottomStickOnMobile={false}
        initialFocus={destructive ? cancelRef : confirmRef}
      >
        <AlertDialogHeader>
          <AlertDialogTitle>{request.title}</AlertDialogTitle>
        </AlertDialogHeader>
        {request.item ? (
          <div className="px-4 pb-2">
            <ConfirmItemBlock item={request.item} />
          </div>
        ) : null}
        {request.body ? (
          <div className="px-4 pb-2">
            <AlertDialogDescription className="whitespace-pre-line">
              {request.body}
            </AlertDialogDescription>
          </div>
        ) : null}
        <AlertDialogFooter>
          <Button ref={cancelRef} variant="outline" onClick={() => answer(false)}>
            {request.cancelLabel ?? DEFAULT_CONFIRM_CANCEL_LABEL}
          </Button>
          <Button
            ref={confirmRef}
            variant={destructive ? "destructive" : "default"}
            className={destructive ? "text-destructive-foreground" : undefined}
            onClick={() => answer(true)}
          >
            {request.confirmLabel}
          </Button>
        </AlertDialogFooter>
      </AlertDialogPopup>
    </AlertDialog>
  );
}
