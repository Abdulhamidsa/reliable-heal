import type { Locator, Page } from "@playwright/test";

export type GroundTruth = {
  validReplacementExists: boolean;
  intendedTargetId: string | null;
};

type ScenarioMetadata = {
  id: string;
  label: string;
  locatorStrategy?: "id" | "role";
  groundTruth: GroundTruth;
};

export const experimentOutcomes = [
  "correct-repair",
  "incorrect-repair",
  "missed-repair",
  "correct-abstention",
  "unexpected-error",
] as const;

export type ExperimentOutcome = (typeof experimentOutcomes)[number];

export const mutationScenarioIds = [
  "text-only",
  "id-only",
  "combined-id-text",
  "dom-restructuring",
  "misleading-similar",
  "duplicate-similar-attributes",
  "incorrect-action-decoy",
  "missing-target",
  "accessibility-change",
  "combined-mutations",
];

export async function readScenario(page: Page, scenarioId: string): Promise<ScenarioMetadata> {
  return page.evaluate((id: string) => {
    const allScenarios = (globalThis as typeof globalThis & {
      RELIABLE_HEAL_SCENARIOS: Record<string, ScenarioMetadata>;
    }).RELIABLE_HEAL_SCENARIOS;
    const scenario = allScenarios[id];
    return {
      id: scenario.id,
      label: scenario.label,
      locatorStrategy: scenario.locatorStrategy || "role",
      groundTruth: scenario.groundTruth,
    };
  }, scenarioId);
}

export function originalCheckoutLocator(
  page: Page,
  strategy: ScenarioMetadata["locatorStrategy"],
): Locator {
  return strategy === "id"
    ? page.locator("#checkout-action")
    : page.getByRole("button", { name: "Checkout", exact: true });
}

export async function readSelection(page: Page) {
  const selectedTarget = await page.locator("body").getAttribute("data-selected-target");
  const selectedEffect = selectedTarget ? await page.locator("#status").textContent() : null;
  return { selectedTarget, selectedEffect };
}
