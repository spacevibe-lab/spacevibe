// Steps for capture.mjs: walks today's first-run onboarding on a fresh instance.
// The tour drops the import step when no project is found, so the walk follows what is
// on screen instead of a fixed list, and names each shot after its step.
export const ready = "Skip intro";

const STEP_BY_TITLE = [
  [/^Meet /, "welcome"],
  [/^Bring your agents/, "agents"],
  [/^Bring your work/, "import"],
  [/^Run them all/, "tasks"],
  [/^You're all set/, "ready"],
];

export default async ({ page, shot, click }) => {
  for (let i = 0; i < 8; i += 1) {
    await page.waitForTimeout(i === 1 ? 7000 : 2500);
    const title = (await page.locator("[role=dialog] h2:visible").first().innerText()).replace(
      /\s+/g,
      " ",
    );
    const step = STEP_BY_TITLE.find(([re]) => re.test(title))?.[1] ?? `step-${i + 1}`;
    await shot(step, 0);
    if (step === "ready") return;
    if (step === "import" && (await page.getByRole("button", { name: /^Not now/ }).count()))
      await click(/^Not now/);
    else await click(/^(Get started|Continue)/);
  }
};
