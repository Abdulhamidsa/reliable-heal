import type { Locator } from "@playwright/test";

export interface ElementFingerprint {
  tagName: string;
  role?: string;
  accessibleName?: string;
  text?: string;
  id?: string;
  testId?: string;
  name?: string;
}

export interface SimilarityScore {
  score: number;
  reasons: string[];
}

function normalize(value?: string): string {
  return value?.trim().toLowerCase().replace(/\s+/g, " ") ?? "";
}

export function scoreFingerprintSimilarity(
  original: ElementFingerprint,
  candidate: ElementFingerprint,
): SimilarityScore {
  let score = 0;
  const reasons: string[] = [];

  if (normalize(original.tagName) === normalize(candidate.tagName)) {
    score += 0.2;
    reasons.push("tag matches");
  }
  if (original.role && normalize(original.role) === normalize(candidate.role)) {
    score += 0.2;
    reasons.push("role matches");
  }
  if (original.accessibleName && normalize(original.accessibleName) === normalize(candidate.accessibleName)) {
    score += 0.3;
    reasons.push("accessible name matches");
  } else if (
    original.accessibleName &&
    normalize(candidate.accessibleName).includes(normalize(original.accessibleName))
  ) {
    score += 0.15;
    reasons.push("accessible name partially matches");
  }
  if (original.id && normalize(original.id) === normalize(candidate.id)) {
    score += 0.2;
    reasons.push("id matches");
  }
  if (original.testId && normalize(original.testId) === normalize(candidate.testId)) {
    score += 0.2;
    reasons.push("test id matches");
  }
  if (original.name && normalize(original.name) === normalize(candidate.name)) {
    score += 0.1;
    reasons.push("name attribute matches");
  }

  return { score: Math.min(score, 1), reasons };
}

export function fingerprintElement(element: Element): ElementFingerprint {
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
}

export async function readFingerprint(locator: Locator): Promise<ElementFingerprint> {
  return locator.first().evaluate(fingerprintElement);
}
