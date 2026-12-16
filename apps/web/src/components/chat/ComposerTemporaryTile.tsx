// FILE: ComposerTemporaryTile.tsx
// Purpose: The workspace composer's mark for a temporary chat: an icon-only tile at the end of
//   the context row, which keeps the chat when clicked.
// Layer: Chat composer presentation
// Depends on: shared button and tooltip primitives.

import { TemporaryThreadIcon } from "~/lib/icons";
import { useTranslation } from "~/i18n";
import { Button } from "../ui/button";
import { Tooltip, TooltipPopup, TooltipTrigger } from "../ui/tooltip";
import { COMPOSER_TILE_ICON_CLASS_NAME } from "./composerTiles";

export function ComposerTemporaryTile(props: { onKeep: () => void }) {
  const { t } = useTranslation();

  return (
    <Tooltip>
      <TooltipTrigger
        render={
          <Button
            size="icon-sm"
            variant="tile"
            className={COMPOSER_TILE_ICON_CLASS_NAME}
            // An action, not a toggle: the name says the chat is not saved and what a click does.
            aria-label={t("chat:temporaryChat_tooltipKeep")}
            data-composer-temporary-tile=""
            onClick={props.onKeep}
          />
        }
      >
        <TemporaryThreadIcon
          aria-hidden="true"
          className="size-3.5 text-[var(--color-text-accent)] opacity-100"
        />
      </TooltipTrigger>
      <TooltipPopup side="top" sideOffset={6} variant="picker">
        {t("chat:temporaryChat_tooltipKeep")}
      </TooltipPopup>
    </Tooltip>
  );
}
