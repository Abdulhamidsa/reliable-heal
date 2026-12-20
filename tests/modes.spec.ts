import { mkdir, writeFile } from "node:fs/promises";
import { dirname, resolve } from "node:path";
import { test, expect } from "@playwright/test";
import { healingClick, type HealingMode } from "../src/index.js";
import {
  experimentOutcomes,
  mutationScenarioIds,
  originalCheckoutLocator,
  readScenario,
  readSelection,
  type ExperimentOutcome,
  type GroundTruth,
} from "./helpers/experiment.js";

type ModeDecision = {
  source: "direct" | "plain" | "recovery";
  selectedIndex: string;
  score: number | null;
  bestScore: number | null;
  margin: number | null;
  ambiguous: boolean;
};

type ModeRecord = {
  mode: HealingMode;
  scenarioId: string;
  expectedTarget: string | null;
  validReplacementExists: boolean;
  selectedTarget: string | null;
  selectedEffect: string | null;
  score: number | null;
  bestScore: number | null;
  margin: number | null;
  ambiguous: boolean;
  runtimeMs: number;
  outcome: ExperimentOutcome;
  error?: string;
};

function parseNumber(value: string | undefined): number | null {
  return !value || value === "none" ? null : Number(value);
}

function captureDecision(key: string): {
  getDecision: () => ModeDecision | null;
  restore: () => void;
} {
  const originalInfo = console.info;
  let decision: ModeDecision | null = null;
  const prefix = `[reliable-heal] Mode decision: key=${key} `;
  console.info = (...args: unknown[]) => {
    const message = args.join(" ");
    if (message.startsWith(prefix)) {
      const fields = Object.fromEntries(
        message.slice(prefix.length).split(" ").map((field) => field.split("=")),
      );
      decision = {
        source: fields.source as ModeDecision["source"],
        selectedIndex: fields.selectedIndex,
        score: parseNumber(fields.score),
        bestScore: parseNumber(fields.bestScore),
        margin: parseNumber(fields.margin),
        ambiguous: fields.ambiguous === "true",
      };
    }
    originalInfo(...args);
  };
  return {
    getDecision: () => decision,
    restore: () => {
      console.info = originalInfo;
    },
  };
}

function classifyOutcome(
  mode: HealingMode,
  groundTruth: GroundTruth,
  selectedTarget: string | null,
  error: string | undefined,
): ExperimentOutcome {
  const expectedNoSelectionError =
    !error ||
    error.includes("Could not recover action") ||
    mode === "plain";
  if (error && !expectedNoSelectionError) {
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

async function writeModeResults(mode: HealingMode, records: ModeRecord[]): Promise<void> {
  const outputPath = resolve(process.cwd(), "test-results", "mutation-modes", `${mode}.json`);
  await mkdir(dirname(outputPath), { recursive: true });
  await writeFile(outputPath, `${JSON.stringify({ mode, records }, null, 2)}\n`, "utf8");
  console.log(`MODE_SUMMARY ${outputPath}`);
}

for (const mode of ["plain", "similarity-only", "confidence-gated"] as const) {
  test(`compares all mutations in ${mode} mode`, async ({ page }) => {
    page.setDefaultTimeout(500);
    const records: ModeRecord[] = [];

    for (const scenarioId of mutationScenarioIds) {
      const key = `mode-${mode}-${scenarioId}`;
      await page.goto("/?scenario=original");
      const scenario = await readScenario(page, scenarioId);
      const originalCheckout = originalCheckoutLocator(page, scenario.locatorStrategy);
      await healingClick({ key, locator: originalCheckout, mode });
      await expect(page.locator("#status")).toHaveText("Checkout opened.");

      await page.goto(`/?scenario=${scenarioId}`);
      const captured = captureDecision(key);
      let error: string | undefined;
      const startedAt = performance.now();
      try {
        await healingClick({ key, locator: originalCheckout, mode });
      } catch (caught) {
        error = caught instanceof Error ? caught.message : String(caught);
      } finally {
        const runtimeMs = Number((performance.now() - startedAt).toFixed(3));
        captured.restore();

        const { selectedTarget, selectedEffect } = await readSelection(page);
        const decision = captured.getDecision();
        const record: ModeRecord = {
          mode,
          scenarioId: scenario.id,
          expectedTarget: scenario.groundTruth.intendedTargetId,
          validReplacementExists: scenario.groundTruth.validReplacementExists,
          selectedTarget,
          selectedEffect,
          score: decision?.score ?? null,
          bestScore: decision?.bestScore ?? null,
          margin: decision?.margin ?? null,
          ambiguous: decision?.ambiguous ?? false,
          runtimeMs,
          outcome: classifyOutcome(mode, scenario.groundTruth, selectedTarget, error),
          ...(error ? { error } : {}),
        };
        records.push(record);
      }
    }

    await writeModeResults(mode, records);

    for (const record of records) {
      expect(experimentOutcomes).toContain(record.outcome);
      if (record.outcome === "correct-repair" || record.outcome === "incorrect-repair") {
        if (mode !== "plain") {
          expect(record.score).not.toBeNull();
        }
      }
    }

    const incorrectDecoy = records.find((record) => record.scenarioId === "incorrect-action-decoy");
    expect(incorrectDecoy).toBeDefined();
    if (mode === "similarity-only") {
      expect(incorrectDecoy?.outcome).toBe("incorrect-repair");
      expect(incorrectDecoy?.score).not.toBeNull();

      const ambiguous = records.find((record) => record.scenarioId === "duplicate-similar-attributes");
      expect(ambiguous?.ambiguous).toBe(true);
      expect(ambiguous?.selectedTarget).not.toBeNull();
    }
  });
}

test("confidence-gated honors configurable score and margin gates", async ({ page }) => {
  page.setDefaultTimeout(500);
  const key = "custom-confidence-gates";
  await page.goto("/?scenario=original");
  const checkout = page.getByRole("button", { name: "Checkout", exact: true });
  await healingClick({ key, locator: checkout, mode: "confidence-gated" });

  await page.goto("/?scenario=dom-restructuring");
  await expect(
    healingClick({
      key,
      locator: checkout,
      mode: "confidence-gated",
      minimumScore: 0.61,
    }),
  ).rejects.toThrow("no unique candidate met similarity threshold 0.61");

  await page.goto("/?scenario=original");
  await healingClick({ key, locator: checkout, mode: "confidence-gated" });
  await page.goto("/?scenario=misleading-similar");
  await expect(
    healingClick({
      key,
      locator: checkout,
      mode: "confidence-gated",
      minimumMargin: 0.3,
    }),
  ).rejects.toThrow("margin 0.3");
});
