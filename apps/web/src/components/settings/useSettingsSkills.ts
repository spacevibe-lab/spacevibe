// FILE: useSettingsSkills.ts
// Purpose: The skills catalog for Settings: every skill grouped by name and section, which
//          ones are turned off, and the switch that turns one on or off on every provider.
//          Shared by the Skills panel and the Skills group on the Agents page.
// Layer: Settings UI hook
// Exports: useSettingsSkills

import type { ServerSettings } from "@spacevibe/contracts";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { useMemo } from "react";

import { ensureNativeApi } from "~/nativeApi";
import {
  providerDiscoveryQueryKeys,
  skillsCatalogQueryOptions,
} from "~/lib/providerDiscoveryReactQuery";
import { serverQueryKeys, serverSettingsQueryOptions } from "~/lib/serverReactQuery";

import {
  buildSettingsSkillGroups,
  buildSettingsSkillSectionsFromGroups,
  settingsSkillNameKey,
} from "./skillsSettingsModel";

export function useSettingsSkills() {
  const queryClient = useQueryClient();
  const catalogQuery = useQuery(skillsCatalogQueryOptions());
  const serverSettingsQuery = useQuery(serverSettingsQueryOptions());

  const disabledSkillNames = new Set(
    (serverSettingsQuery.data?.skills.disabled ?? []).map((name) => settingsSkillNameKey(name)),
  );

  const catalogSkills = catalogQuery.data?.skills;
  const skillGroups = useMemo(() => buildSettingsSkillGroups(catalogSkills ?? []), [catalogSkills]);
  const skillSections = useMemo(
    () => buildSettingsSkillSectionsFromGroups(skillGroups),
    [skillGroups],
  );

  const setSkillEnabled = (skillName: string, enabled: boolean) => {
    // Read through the query cache (not the render closure) so rapid toggles
    // build on each other instead of clobbering the previous patch.
    const latestSettings = queryClient.getQueryData<ServerSettings>(serverQueryKeys.settings());
    const currentDisabled = latestSettings?.skills.disabled ?? [...disabledSkillNames];
    const key = settingsSkillNameKey(skillName);
    const next = new Set(currentDisabled.map((name) => settingsSkillNameKey(name)));
    if (enabled) {
      next.delete(key);
    } else {
      next.add(key);
    }
    const disabled = [...next].toSorted();
    if (latestSettings) {
      // Optimistic flip; a failed patch invalidates back to the server state.
      queryClient.setQueryData(serverQueryKeys.settings(), {
        ...latestSettings,
        skills: { disabled },
      });
    }
    void ensureNativeApi()
      .server.updateSettings({ skills: { disabled } })
      .then((nextSettings) => {
        queryClient.setQueryData(serverQueryKeys.settings(), nextSettings);
        // Composer skill pickers are served filtered by these toggles.
        void queryClient.invalidateQueries({ queryKey: providerDiscoveryQueryKeys.all });
      })
      .catch(() => {
        void queryClient.invalidateQueries({ queryKey: serverQueryKeys.settings() });
      });
  };

  const totalSkills = skillGroups.length;
  const enabledSkills = skillGroups.filter((group) => !disabledSkillNames.has(group.key)).length;
  const spacevibeSkillsDir = catalogQuery.data?.spacevibeSkillsDir;

  return {
    catalogQuery,
    disabledSkillNames,
    skillGroups,
    skillSections,
    setSkillEnabled,
    totalSkills,
    enabledSkills,
    spacevibeSkillsDir,
  };
}
