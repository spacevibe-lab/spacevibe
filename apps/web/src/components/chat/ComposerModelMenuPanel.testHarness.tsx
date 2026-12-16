// Shared harness for the workspace model menu browser suites.
import {
  type ModelSlug,
  type ProviderKind,
  type ProviderModelOptions,
  type ServerProviderStatus,
  ThreadId,
} from "@spacevibe/contracts";
import { page } from "vitest/browser";
import { afterEach, beforeEach, vi } from "vitest";
import { render } from "vitest-browser-react";

import {
  COMPOSER_DRAFT_STORAGE_KEY,
  useComposerDraftStore,
  useComposerThreadDraft,
  useEffectiveComposerModelState,
} from "../../composerDraftStore";
import { setFeatureFlagEnabled } from "../../featureFlags";
import { STARRED_MODELS_STORAGE_KEY, type StarredModel } from "../../lib/starredModels";
import { type ProviderModelOption } from "../../providerModelOptions";
import { ComposerModelPicker } from "./ComposerModelPicker";
import { type ProviderModelPickerInstance } from "./ProviderModelPicker";

type PickerProps = React.ComponentProps<typeof ComposerModelPicker>;

export const THREAD_ID = ThreadId.makeUnsafe("thread-composer-model-menu");
export const GPT_5_5 = "gpt-5.5" as ModelSlug;
export const GPT_5_4 = "gpt-5.4" as ModelSlug;
export const SONNET = "claude-sonnet-4-6" as ModelSlug;
export const OPUS_4_8 = "claude-opus-4-8" as ModelSlug;

export const EMPTY_BY_PROVIDER: Record<ProviderKind, never[]> = {
  claudeAgent: [],
  codex: [],
  cursor: [],
  devin: [],
  antigravity: [],
  grok: [],
  droid: [],
  omp: [],
  opencode: [],
  pi: [],
};

export const MODEL_OPTIONS_BY_PROVIDER: Record<ProviderKind, ReadonlyArray<ProviderModelOption>> = {
  ...EMPTY_BY_PROVIDER,
  codex: [
    { slug: GPT_5_5, name: "GPT-5.5" },
    { slug: GPT_5_4, name: "GPT-5.4" },
    { slug: "gpt-5.3-codex", name: "GPT-5.3 Codex" },
    { slug: "gpt-5.2", name: "GPT-5.2" },
  ],
  claudeAgent: [
    { slug: OPUS_4_8, name: "Claude Opus 4.8" },
    { slug: SONNET, name: "Claude Sonnet 4.6" },
  ],
};

export function readyProvider(provider: ProviderKind): ServerProviderStatus {
  return {
    provider,
    instanceId: provider,
    driver: provider,
    status: "ready",
    available: true,
    authStatus: "authenticated",
    checkedAt: "2026-04-10T10:00:00.000Z",
  };
}

export const CODEX_ACCOUNTS: ReadonlyArray<ProviderModelPickerInstance> = [
  { instanceId: "codex", provider: "codex", label: "Codex", enabled: true, isDefault: true },
  { instanceId: "codex_work", provider: "codex", label: "Work", enabled: true, isDefault: false },
];
export const WORK_ACCOUNT_STATUS: ServerProviderStatus = {
  ...readyProvider("codex"),
  instanceId: "codex_work",
  displayName: "Work",
};

type HarnessProps = Partial<
  Pick<
    PickerProps,
    | "providers"
    | "providerInstances"
    | "selectedProviderInstanceId"
    | "modelOptionsByProviderInstance"
    | "lockedProvider"
    | "modelOptionsByProvider"
    | "runtimeModelsByProviderInstance"
    | "runtimeModel"
    | "runtimeAgents"
    | "onProviderModelChange"
    | "onRefreshModels"
    | "loadingModelProviders"
    | "discoveryErrorsByProvider"
    | "fastModeNotice"
  >
> & {
  provider?: ProviderKind;
  model?: ModelSlug;
};

function Harness({ provider: providerProp, model: modelProp, ...props }: HarnessProps) {
  const provider = providerProp ?? "codex";
  const prompt = useComposerThreadDraft(THREAD_ID).prompt;
  const setPrompt = useComposerDraftStore((store) => store.setPrompt);
  const { modelOptions, selectedModel } = useEffectiveComposerModelState({
    threadId: THREAD_ID,
    selectedProvider: provider,
    threadModelSelection: null,
    projectModelSelection: null,
    customModelsByProvider: EMPTY_BY_PROVIDER,
  });
  return (
    // Room above the trigger: the menu opens upwards, as it does from the composer.
    <div style={{ paddingTop: 640 }}>
      <ComposerModelPicker
        provider={provider}
        model={modelProp ?? ((selectedModel ?? GPT_5_5) as ModelSlug)}
        lockedProvider={null}
        effortControl="slider"
        providers={[readyProvider("codex"), readyProvider("claudeAgent")]}
        modelOptionsByProvider={MODEL_OPTIONS_BY_PROVIDER}
        onProviderModelChange={vi.fn()}
        threadId={THREAD_ID}
        modelOptions={modelOptions?.[provider]}
        prompt={prompt}
        onPromptChange={(next) => setPrompt(THREAD_ID, next)}
        {...props}
      />
    </div>
  );
}

export async function mountMenu(
  harnessProps: HarnessProps = {},
  options?: ProviderModelOptions[ProviderKind],
  starred?: ReadonlyArray<StarredModel>,
) {
  if (starred) {
    localStorage.setItem(STARRED_MODELS_STORAGE_KEY, JSON.stringify(starred));
  }
  useComposerDraftStore.getState().setModelSelection(THREAD_ID, {
    provider: harnessProps.provider ?? "codex",
    model: harnessProps.model ?? GPT_5_5,
    ...(options ? { options } : {}),
  } as never);
  const screen = await render(<Harness {...harnessProps} />);
  await page.getByRole("button", { name: "Change model and reasoning" }).click();
  return screen;
}

export function stickyOptions(provider: ProviderKind): Record<string, unknown> {
  return (useComposerDraftStore.getState().stickyModelSelectionByProvider[provider]?.options ??
    {}) as Record<string, unknown>;
}

export function tile(name: RegExp) {
  return page.getByRole("menuitem", { name });
}

export function railTab(name: string) {
  return page.getByRole("tab", { name, exact: true });
}

export function segment(name: string) {
  return page.getByRole("radio", { name, exact: true });
}

export function menuRoot(): HTMLElement | null {
  return document.querySelector<HTMLElement>("[data-model-menu]");
}

export function wheelOver(element: Element, deltaY: number): boolean {
  const event = new WheelEvent("wheel", { bubbles: true, cancelable: true, deltaY });
  element.dispatchEvent(event);
  return event.defaultPrevented;
}

export function installModelMenuTestLifecycle() {
  beforeEach(async () => {
    setFeatureFlagEnabled("workspace-model-menu", true);
    await page.viewport(1024, 900);
  });

  afterEach(async () => {
    setFeatureFlagEnabled("workspace-model-menu", false);
    localStorage.removeItem("spacevibe:feature-flags");
    document.body.innerHTML = "";
    localStorage.removeItem(COMPOSER_DRAFT_STORAGE_KEY);
    localStorage.removeItem(STARRED_MODELS_STORAGE_KEY);
    useComposerDraftStore.setState(useComposerDraftStore.getInitialState(), true);
    vi.restoreAllMocks();
    await page.viewport(414, 896);
  });
}
