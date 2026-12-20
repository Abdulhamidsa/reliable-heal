import { mkdir, readFile, writeFile } from "node:fs/promises";
import { dirname, resolve } from "node:path";
import { test, expect } from "@playwright/test";
import {
  healingClick,
  scoreFingerprintSimilarity,
  type ElementFingerprint,
} from "../src/index.js";
import {
  experimentOutcomes,
  mutationScenarioIds,
  originalCheckoutLocator,
  readScenario,
  readSelection,
  type ExperimentOutcome,
  type GroundTruth,
} from "./helpers/experiment.js";

type EvaluationRecord = {
  scenarioId: string;
  expectedTarget: string | null;
  validReplacementExists: boolean;
  selectedTarget: string | null;
  selectedEffect: string | null;
  selectionSource: "recovery" | "direct-locator" | "none";
  score: number | null;
  outcome: ExperimentOutcome;
  error?: string;
};

const evaluationRecords: EvaluationRecord[] = [];

function captureRecoveryScore(key: string): {
  getScore: () => number | null;
  restore: () => void;
} {
  const originalInfo = console.info;
  let score: number | null = null;
  console.info = (...args: unknown[]) => {
    const message = args.join(" ");
    const match = message.match(new RegExp(`Recovered action: ${key} \\(score ([0-9.]+)`));
    if (match) {
      score = Number(match[1]);
    }
    originalInfo(...args);
  };
  return {
    getScore: () => score,
    restore: () => {
      console.info = originalInfo;
    },
  };
}

function classifyOutcome(
  groundTruth: GroundTruth,
  selectedTarget: string | null,
  error: string | undefined,
): ExperimentOutcome {
  const isIntentionalAbstention = !error || error.includes("Could not recover action");
  if (error && !isIntentionalAbstention) {
    return "unexpected-error";
  }
  if (selectedTarget && selectedTarget === groundTruth.intendedTargetId) {
    return "correct-repair";
  }
  if (selectedTarget) {
    return "incorrect-repair";
  }
  return groundTruth.validReplacementExists ? "missed-repair" : "correct-abstention";
}

test.afterAll(async () => {
  const outputPath = resolve(process.cwd(), "test-results", "mutation-summary.json");
  await mkdir(dirname(outputPath), { recursive: true });
  await writeFile(outputPath, `${JSON.stringify(evaluationRecords, null, 2)}\n`, "utf8");
  console.log(`MUTATION_SUMMARY ${outputPath}`);
});

test.describe("controlled mutation evaluation", () => {
  for (const scenarioId of mutationScenarioIds) {
    test(`evaluates ${scenarioId}`, async ({ page }) => {
      const key = `mutation-${scenarioId}`;
      await page.goto("/?scenario=original");
      const scenario = await readScenario(page, scenarioId);
      const originalCheckout = originalCheckoutLocator(page, scenario.locatorStrategy);
      await healingClick({ key, locator: originalCheckout });
      await expect(page.locator("#status")).toHaveText("Checkout opened.");

      await page.goto(`/?scenario=${scenarioId}`);
      const observableEffects = await page.locator("[data-ground-truth-id]").evaluateAll((elements) =>
        elements.map((element) => element.getAttribute("data-observable-effect")),
      );
      expect(new Set(observableEffects).size).toBe(observableEffects.length);

      const captured = captureRecoveryScore(key);
      let error: string | undefined;
      try {
        await healingClick({ key, locator: originalCheckout });
      } catch (caught) {
        error = caught instanceof Error ? caught.message : String(caught);
      } finally {
        captured.restore();
      }

      // Capture selection from the page's independent action instrumentation,
      // before making any assertion about the evaluation classification.
      const { selectedTarget, selectedEffect } = await readSelection(page);
      const score = captured.getScore();
      const selectionSource = selectedTarget
        ? score === null ? "direct-locator" : "recovery"
        : "none";
      const outcome = classifyOutcome(scenario.groundTruth, selectedTarget, error);

      const record: EvaluationRecord = {
        scenarioId: scenario.id,
        expectedTarget: scenario.groundTruth.intendedTargetId,
        validReplacementExists: scenario.groundTruth.validReplacementExists,
        selectedTarget,
        selectedEffect,
        selectionSource,
        score,
        outcome,
        ...(error ? { error } : {}),
      };
      evaluationRecords.push(record);

      // A recovery log is the only source of a score. Direct clicks therefore
      // remain explicitly scoreless rather than receiving an inferred value.
      if (selectionSource === "recovery") {
        expect(score).not.toBeNull();
      }
      expect(experimentOutcomes).toContain(outcome);
    });
  }
});

test("evaluation ground truth is not a similarity feature", async ({ page }) => {
  const sharedFeatures: ElementFingerprint = {
    tagName: "button",
    role: "button",
    accessibleName: "Checkout",
    text: "Checkout",
    id: "checkout-action",
    testId: "checkout-control",
  };
  const withGroundTruthOnly = {
    ...sharedFeatures,
    "data-ground-truth-id": "checkout-decoy",
  } as ElementFingerprint;
  expect(scoreFingerprintSimilarity(sharedFeatures, withGroundTruthOnly)).toEqual(
    scoreFingerprintSimilarity(sharedFeatures, sharedFeatures),
  );

  const recoverySource = await readFile(resolve(process.cwd(), "src/recovery.ts"), "utf8");
  expect(recoverySource).not.toContain("data-ground-truth-id");
  const fingerprintSource = await readFile(resolve(process.cwd(), "src/fingerprint.ts"), "utf8");
  expect(fingerprintSource).not.toContain("data-ground-truth-id");

  await page.goto("/?scenario=duplicate-similar-attributes");
  const groundTruthValues = await page.locator("[data-ground-truth-id]").evaluateAll((elements) =>
    elements.map((element) => element.getAttribute("data-ground-truth-id")),
  );
  expect(groundTruthValues).toEqual([
    "checkout-intended",
    "checkout-duplicate-decoy",
  ]);
});
