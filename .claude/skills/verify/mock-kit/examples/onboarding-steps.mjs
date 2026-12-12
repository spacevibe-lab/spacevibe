// Steps for capture.mjs: walks the three-step first-run onboarding (agents → import → open a
// project) on a fresh instance. The import step only shows when Claude Code or Codex can be
// scanned, so the walk follows what is on screen and names each shot after its step.
// ONBOARDING_IMPORT=skip presses Not now instead of importing, for the empty project step.
export const ready = "Skip intro";

const STEP_BY_TITLE = [
  [/^(Your agents on this|Pick the agents|Looking for agents|No agents)/, "agents"],
  [/^(Continue where|Looking for your recent)/, "import"],
  [/^Start in a project/, "ready"],
];

export default async ({ page, shot, click }) => {
  const skipImport = process.env.ONBOARDING_IMPORT === "skip";
  for (let i = 0; i < 6; i += 1) {
    // Let agent detection and the project scan settle before each shot.
    await page.waitForTimeout(i === 0 ? 8000 : 4000);
    const title = (await page.locator("[role=dialog] h2:visible").first().innerText()).replace(
      /\s+/g,
      " ",
    );
    const step = STEP_BY_TITLE.find(([re]) => re.test(title))?.[1] ?? `step-${i + 1}`;
    await shot(step, 0);
    if (step === "ready") return;
    if (step === "import") {
      const importButton = page.getByRole("button", { name: /^Import \d+ project/ });
      if (!skipImport && (await importButton.count()) && (await importButton.isEnabled()))
        await importButton.click();
      else await click(/^Not now/);
    } else await click(/^Continue/);
  }
};
