// A provider's real mark, from the glyph set the app itself uses. Every
// surface on this page is dark, so OpenCode uses the reversed mark the app
// shows in dark mode; the Claude mark is orange and the rest follow the text
// colour, as in apps/web/src/components/ProviderIcon.tsx.

import {
  OpenCodeReversedIcon,
  PROVIDER_GLYPHS,
  type ProviderGlyphKey,
} from "../../../apps/web/src/components/providerIconGlyphs";

export type ProviderMarkKey = ProviderGlyphKey;

export function ProviderMark({
  provider,
  className,
}: {
  provider: ProviderMarkKey;
  className?: string;
}) {
  const Glyph = provider === "opencode" ? OpenCodeReversedIcon : PROVIDER_GLYPHS[provider];
  return <Glyph aria-hidden="true" {...(className === undefined ? {} : { className })} />;
}
