import type { Locator } from "@playwright/test";
import {
  readFingerprint,
  type ElementFingerprint,
} from "./fingerprint.js";
import {
  rankCandidates,
  selectCandidate,
  type HealingMode,
} from "./recovery.js";

export type { ElementFingerprint, SimilarityScore } from "./fingerprint.js";
export { scoreFingerprintSimilarity } from "./fingerprint.js";
export type { HealingMode } from "./recovery.js";

export interface ClickOptions {
  key: string;
  locator: Locator;
  /** Optional fingerprint to use if the locator no longer matches. */
  fingerprint?: ElementFingerprint;
  /** Legacy score threshold alias, retained for compatibility. */
  threshold?: number;
  /** Experimental selection policy. Defaults to the legacy gated behavior. */
  mode?: HealingMode;
  /** Minimum score for confidence-gated mode. */
  minimumScore?: number;
  /** Required margin over the runner-up for confidence-gated mode. */
  minimumMargin?: number;
}

const DEFAULT_THRESHOLD = 0.6;
const DEFAULT_MINIMUM_MARGIN = 0;
const fingerprints = new Map<string, ElementFingerprint>();

function formatNumber(value: number | null): string {
  return value === null ? "none" : value.toFixed(2);
}

function logModeDecision({
  key,
  mode,
  source,
  selectedIndex,
  selectedScore,
  bestScore,
  margin,
  ambiguous,
}: {
  key: string;
  mode: HealingMode;
  source: "direct" | "plain" | "recovery";
  selectedIndex: number | null;
  selectedScore: number | null;
  bestScore: number | null;
  margin: number | null;
  ambiguous: boolean;
}): void {
  console.info(
    `[reliable-heal] Mode decision: key=${key} mode=${mode} source=${source} selectedIndex=${selectedIndex ?? "none"} score=${formatNumber(selectedScore)} bestScore=${formatNumber(bestScore)} margin=${formatNumber(margin)} ambiguous=${ambiguous}`,
  );
}

export async function healingClick({
  key,
  locator,
  fingerprint,
  threshold,
  mode: requestedMode,
  minimumScore,
  minimumMargin = DEFAULT_MINIMUM_MARGIN,
}: ClickOptions): Promise<void> {
  console.info(`[reliable-heal] Running action: ${key}`);

  const mode = requestedMode ?? "confidence-gated";
  const scoreGate = minimumScore ?? threshold ?? DEFAULT_THRESHOLD;

  // Counting is deliberately outside a click error handler. A present element
  // that is disabled, covered, or otherwise unclickable must keep its Playwright error.
  if ((await locator.count()) > 0) {
    const observed = await readFingerprint(locator);
    fingerprints.set(key, fingerprint ?? observed);
    logModeDecision({
      key,
      mode,
      source: "direct",
      selectedIndex: null,
      selectedScore: null,
      bestScore: null,
      margin: null,
      ambiguous: false,
    });
    await locator.click();
    return;
  }

  const original = fingerprint ?? fingerprints.get(key);
  if (mode === "plain" || !original) {
    logModeDecision({
      key,
      mode,
      source: mode === "plain" ? "plain" : "direct",
      selectedIndex: null,
      selectedScore: null,
      bestScore: null,
      margin: null,
      ambiguous: false,
    });
    await locator.click();
    return;
  }

  const ranked = await rankCandidates(locator, original);
  const decision = selectCandidate(ranked, mode, scoreGate, minimumMargin);
  logModeDecision({
    key,
    mode,
    source: "recovery",
    selectedIndex: decision.candidate?.index ?? null,
    selectedScore: decision.selectedScore,
    bestScore: decision.bestScore,
    margin: decision.margin,
    ambiguous: decision.ambiguous,
  });

  if (!decision.candidate) {
    const legacyError =
      requestedMode === undefined && minimumScore === undefined && minimumMargin === DEFAULT_MINIMUM_MARGIN;
    throw new Error(
      legacyError
        ? `[reliable-heal] Could not recover action "${key}": no unique candidate met similarity threshold ${scoreGate}.`
        : `[reliable-heal] Could not recover action "${key}": no unique candidate met similarity threshold ${scoreGate} and margin ${minimumMargin}.`,
    );
  }

  console.info(
    `[reliable-heal] Recovered action: ${key} (score ${decision.candidate.score.score.toFixed(2)}; ${decision.candidate.score.reasons.join(", ")})`,
  );
  await decision.candidate.locator.click();
}
