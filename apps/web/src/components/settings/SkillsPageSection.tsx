// FILE: SkillsPageSection.tsx
// Purpose: The Skills group on the Agents page (behind the `settings-pages` switch): the
//          read-only SpaceVibe skills folder, the first skills with their switches, and the
//          rest folded behind "Show all N skills". Same catalog and switches as the Skills
//          panel.
// Layer: Settings UI
// Exports: SkillsPageSection

import { useState } from "react";

import { useTranslation } from "~/i18n";
import { cn } from "~/lib/utils";
import {
  SETTINGS_CARD_ROW_CLASS_NAME,
  SETTINGS_INSET_RADIUS_CLASS_NAME,
} from "~/settingsPanelStyles";
import { ELEVATED_HOVER_SURFACE_RAISED_TEXT_CLASS_NAME } from "~/surfaceStyles";

import { DisclosureChevron } from "../ui/DisclosureChevron";
import { DisclosureRegion } from "../ui/DisclosureRegion";
import { Switch } from "../ui/switch";
import { SettingsRow, SettingsSection } from "./SettingsPanelPrimitives";
import type { SettingsSkillGroup } from "./skillsSettingsModel";
import { useSettingsSkills } from "./useSettingsSkills";

/** Skills shown before "Show all": enough to see the switches without a long list. */
const SKILLS_SHOWN_FOLDED = 3;

export function SkillsPageSection() {
  const { t } = useTranslation();
  const { catalogQuery, disabledSkillNames, skillSections, setSkillEnabled, spacevibeSkillsDir } =
    useSettingsSkills();
  const [showAll, setShowAll] = useState(false);

  const groups = skillSections.flatMap((section) => section.groups);
  const shown = groups.slice(0, SKILLS_SHOWN_FOLDED);
  const folded = groups.slice(SKILLS_SHOWN_FOLDED);

  const renderSkill = (group: SettingsSkillGroup) => (
    <SettingsRow
      key={group.key}
      title={<span title={group.description || undefined}>{group.displayName}</span>}
      description={
        <span className="block truncate">
          {group.sources.map((source) => source.originInfo.label).join(" · ")}
        </span>
      }
      control={
        <Switch
          checked={!disabledSkillNames.has(group.key)}
          onCheckedChange={(checked) => setSkillEnabled(group.primarySkill.name, Boolean(checked))}
          aria-label={t("settings:enableTheSkill", { value0: group.displayName })}
        />
      }
    />
  );

  return (
    <SettingsSection title="common:plugin_skillsSection" divided={false}>
      <SettingsRow
        id="setting-spacevibe-skills-folder"
        title="settings:skills_spacevibeSkillsFolder"
        description="settings:agents_skillsFolderHint"
        status={
          catalogQuery.isLoading ? (
            t("settings:skills_scanning")
          ) : spacevibeSkillsDir ? (
            <code className="font-mono break-all text-ui-sm text-muted-foreground">
              {spacevibeSkillsDir}
            </code>
          ) : null
        }
      />
      {catalogQuery.isError ? (
        <SettingsRow
          id="setting-skill-discovery-failed"
          title="settings:skills_discoveryFailed"
          description="settings:spacevibeCouldNotScanTheSkillFoldersRetryAfter"
        />
      ) : null}
      {!catalogQuery.isLoading && !catalogQuery.isError && groups.length === 0 ? (
        <SettingsRow
          id="setting-no-skills-found"
          title="common:plugin_noSkillsFound"
          description="settings:addASkillFolderContainingASKILLMdTo"
        />
      ) : null}
      {shown.map(renderSkill)}
      {folded.length > 0 ? (
        <>
          <DisclosureRegion open={showAll}>
            <div>{folded.map(renderSkill)}</div>
          </DisclosureRegion>
          <div className={cn(SETTINGS_CARD_ROW_CLASS_NAME, "py-1.5")}>
            <button
              type="button"
              aria-expanded={showAll}
              className={cn(
                "-mx-2 flex h-7 items-center gap-1.5 px-2 text-ui text-muted-foreground",
                SETTINGS_INSET_RADIUS_CLASS_NAME,
                ELEVATED_HOVER_SURFACE_RAISED_TEXT_CLASS_NAME,
              )}
              onClick={() => setShowAll((open) => !open)}
            >
              <DisclosureChevron open={showAll} className="size-4 shrink-0" />
              {showAll
                ? t("settings:agents_showFewerSkills")
                : t("settings:agents_showAllSkills", { total: groups.length })}
            </button>
          </div>
        </>
      ) : null}
    </SettingsSection>
  );
}
