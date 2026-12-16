// FILE: ModelCatalogRefresh.tsx
// Purpose: Silently check the visible catalog; expose a retry only after failure.
// Layer: Chat picker UI

import { type ReactNode, useCallback, useEffect, useEffectEvent, useRef, useState } from "react";
import type { ProviderInstanceId, ProviderKind } from "@spacevibe/contracts";
import type { ProviderModelCatalog } from "../../hooks/useProviderModelCatalog";
import { RefreshCwIcon } from "~/lib/icons";
import { Button } from "../ui/button";
import { useTranslation } from "~/i18n";
import { settleAfter } from "~/lib/settle";

export function ModelCatalogRefresh(props: {
  provider: ProviderKind;
  instanceId: ProviderInstanceId;
  onRefresh: ProviderModelCatalog["refreshModels"];
  silent?: boolean;
  /** The model menu's tile header: a failure takes the header's right slot, and this shows
   *  there while there is none. */
  header?: { fallback: ReactNode };
}) {
  const { t } = useTranslation();

  const { provider, instanceId, onRefresh } = props;
  const [pending, setPending] = useState(false);
  const [failed, setFailed] = useState(false);
  const requestId = useRef(0);
  const inFlight = useRef(false);
  const refresh = useCallback(
    async (mode: "if-stale" | "now") => {
      if (inFlight.current) return;
      inFlight.current = true;
      const currentRequest = ++requestId.current;
      setPending(true);
      await settleAfter(
        async () => {
          try {
            await onRefresh(provider, instanceId, mode);
            if (requestId.current === currentRequest) setFailed(false);
          } catch {
            if (requestId.current === currentRequest) setFailed(true);
          }
        },
        () => {
          if (requestId.current === currentRequest) {
            inFlight.current = false;
            setPending(false);
          }
        },
      );
    },
    [provider, instanceId, onRefresh],
  );

  const checkOnMount = useEffectEvent(() => void refresh("if-stale"));
  useEffect(() => {
    checkOnMount();
    return () => {
      requestId.current += 1;
      inFlight.current = false;
    };
  }, [provider, instanceId]);

  if (props.header) {
    if (!failed) return props.header.fallback;
    return (
      <div className="flex min-w-0 items-center gap-1">
        <span
          role="status"
          className="min-w-0 truncate text-ui-sm text-[var(--color-text-foreground-secondary)]"
        >
          {pending ? t("chat:checkingForModels") : t("chat:couldnTUpdateModels")}
        </span>
        <Button
          type="button"
          variant="ghost"
          size="xs"
          className="shrink-0 rounded-md text-ui-sm sm:text-ui-sm"
          disabled={pending}
          onClick={() => void refresh("now")}
        >
          {t("common:common_retry")}
        </Button>
      </div>
    );
  }

  if (!failed || props.silent) return null;

  return (
    <div className="flex items-center justify-end gap-2 border-t border-border px-2 py-1">
      <span role="status" className="mr-auto text-ui-xs text-muted-foreground">
        {pending ? t("chat:checkingForModels") : t("chat:couldnTUpdateModels")}
      </span>
      <Button
        type="button"
        variant="ghost"
        size="xs"
        disabled={pending}
        onClick={() => void refresh("now")}
      >
        <RefreshCwIcon
          aria-hidden="true"
          className={pending ? "size-3 motion-safe:animate-spin" : "size-3"}
        />
        {t("common:common_retry")}
      </Button>
    </div>
  );
}
