import type { Locator } from "@playwright/test";
import {
  scoreFingerprintSimilarity,
  type ElementFingerprint,
  type SimilarityScore,
} from "./fingerprint.js";

const interactiveSelector =
  "button, a, input, select, textarea, [role], [tabindex]";

export type HealingMode = "plain" | "similarity-only" | "confidence-gated";

export interface RankedCandidate {
  locator: Locator;
  index: number;
  score: SimilarityScore;
}

export interface CandidateSelection {
  candidate?: RankedCandidate;
  bestScore: number | null;
  selectedScore: number | null;
  margin: number | null;
  ambiguous: boolean;
  reason: "selected" | "no-candidates" | "score-gate" | "margin-gate";
}

export async function rankCandidates(
  locator: Locator,
  original: ElementFingerprint,
): Promise<RankedCandidate[]> {
  const candidates = locator.page().locator(interactiveSelector);
  const candidateFingerprints = await candidates.evaluateAll((elements) =>
    elements.map((element) => {
      const htmlElement = element as HTMLElement;
      const tagName = element.tagName.toLowerCase();
      const role = element.getAttribute("role") ??
        (tagName === "button" ? "button" : tagName === "a" ? "link" : undefined);
      const text = (element.textContent ?? "").trim().replace(/\s+/g, " ");
      const accessibleName =
        element.getAttribute("aria-label") ??
        element.getAttribute("alt") ??
        element.getAttribute("placeholder") ??
        element.getAttribute("value") ??
        text;

      return {
        tagName,
        role,
        accessibleName,
        text,
        id: element.id || undefined,
        testId: element.getAttribute("data-testid") ?? undefined,
        name: htmlElement.getAttribute("name") ?? undefined,
      };
    }),
  );

  return candidateFingerprints
    .map((candidate, index) => ({
      locator: candidates.nth(index),
      index,
      score: scoreFingerprintSimilarity(original, candidate),
    }))
    // DOM order is the deterministic tie-breaker. Ground-truth attributes are
    // deliberately not read here or included in the fingerprint.
    .sort((left, right) => right.score.score - left.score.score || left.index - right.index);
}

export function selectCandidate(
  ranked: RankedCandidate[],
  mode: HealingMode,
  minimumScore: number,
  minimumMargin: number,
): CandidateSelection {
  const best = ranked[0];
  const second = ranked[1];
  const bestScore = best?.score.score ?? null;
  const margin = best
    ? second
      ? best.score.score - second.score.score
      : best.score.score
    : null;
  const ambiguous = Boolean(best && second && best.score.score === second.score.score);

  if (!best) {
    return {
      bestScore: null,
      selectedScore: null,
      margin: null,
      ambiguous: false,
      reason: "no-candidates",
    };
  }

  if (mode === "similarity-only") {
    return {
      candidate: best,
      bestScore,
      selectedScore: bestScore,
      margin,
      ambiguous,
      reason: "selected",
    };
  }

  if (best.score.score < minimumScore) {
    return {
      bestScore,
      selectedScore: null,
      margin,
      ambiguous,
      reason: "score-gate",
    };
  }

  // A zero default preserves the original strict tie rejection. Positive
  // margins use the same strict comparison: a candidate must exceed the gate.
  if (second && margin !== null && margin <= minimumMargin) {
    return {
      bestScore,
      selectedScore: null,
      margin,
      ambiguous,
      reason: "margin-gate",
    };
  }

  return {
    candidate: best,
    bestScore,
    selectedScore: bestScore,
    margin,
    ambiguous,
    reason: "selected",
  };
}

// Retain the previous internal helper for callers that used the source module
// directly; it now delegates to the shared ranker and legacy gated policy.
export async function recoverCandidate(
  locator: Locator,
  original: ElementFingerprint,
  threshold: number,
  minimumMargin = 0,
): Promise<{ locator: Locator; score: SimilarityScore } | undefined> {
  const ranked = await rankCandidates(locator, original);
  const selection = selectCandidate(ranked, "confidence-gated", threshold, minimumMargin);
  return selection.candidate
    ? { locator: selection.candidate.locator, score: selection.candidate.score }
    : undefined;
}
