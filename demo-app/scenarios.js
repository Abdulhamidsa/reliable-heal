(function defineReliableHealScenarios() {
  const intendedTarget = "checkout-intended";

  const button = (overrides = {}) => ({
    elementTag: "button",
    text: "Checkout",
    id: "checkout-action",
    testId: "checkout-control",
    groundTruthId: intendedTarget,
    effect: "Checkout opened.",
    ...overrides,
  });

  const scenarios = {
    original: {
      id: "original",
      label: "Original UI",
      groundTruth: { validReplacementExists: true, intendedTargetId: intendedTarget },
      checkout: [button()],
    },
    // Kept for the existing demo test: the stable id and test id make this
    // controlled structural/text change recoverable.
    structural: {
      id: "structural",
      label: "Structural change: checkout label changed",
      groundTruth: { validReplacementExists: true, intendedTargetId: intendedTarget },
      checkout: [button({ text: "Complete purchase" })],
    },
    // Kept for the existing demo test: equal candidates must be rejected.
    ambiguous: {
      id: "ambiguous",
      label: "Ambiguous change: multiple plausible checkout actions",
      groundTruth: { validReplacementExists: false, intendedTargetId: intendedTarget },
      checkout: [
        button({ id: "checkout-primary", text: "Complete purchase", groundTruthId: "checkout-decoy-primary", effect: "Primary decoy opened." }),
        button({ id: "checkout-secondary", text: "Complete purchase", groundTruthId: "checkout-decoy-secondary", effect: "Secondary decoy opened." }),
      ],
    },
    "text-only": {
      id: "text-only",
      label: "Mutation: text-only change",
      groundTruth: { validReplacementExists: true, intendedTargetId: intendedTarget },
      checkout: [button({ text: "Complete purchase" })],
    },
    "id-only": {
      id: "id-only",
      label: "Mutation: ID-only change",
      locatorStrategy: "id",
      groundTruth: { validReplacementExists: true, intendedTargetId: intendedTarget },
      checkout: [button({ id: "payment-button" })],
    },
    "combined-id-text": {
      id: "combined-id-text",
      label: "Mutation: combined ID and text change",
      locatorStrategy: "id",
      groundTruth: { validReplacementExists: true, intendedTargetId: intendedTarget },
      checkout: [button({ id: "payment-button", text: "Pay now", testId: undefined })],
    },
    "dom-restructuring": {
      id: "dom-restructuring",
      label: "Mutation: nested button becomes a role button",
      groundTruth: { validReplacementExists: true, intendedTargetId: intendedTarget },
      checkout: [button({ elementTag: "div", role: "button", text: "Complete purchase", wrapper: true })],
    },
    "misleading-similar": {
      id: "misleading-similar",
      label: "Mutation: similar checkout help decoy",
      groundTruth: { validReplacementExists: true, intendedTargetId: intendedTarget },
      checkout: [
        button({ text: "Complete purchase" }),
        button({ id: "checkout-help", text: "Checkout Help", testId: undefined, groundTruthId: "checkout-help-decoy", effect: "Checkout help opened." }),
      ],
    },
    "duplicate-similar-attributes": {
      id: "duplicate-similar-attributes",
      label: "Mutation: duplicate similar attributes",
      groundTruth: { validReplacementExists: true, intendedTargetId: intendedTarget },
      checkout: [
        button({ id: "checkout-primary", text: "Complete purchase" }),
        button({ id: "checkout-secondary", text: "Complete purchase", groundTruthId: "checkout-duplicate-decoy", effect: "Duplicate decoy opened." }),
      ],
    },
    "incorrect-action-decoy": {
      id: "incorrect-action-decoy",
      label: "Mutation: incorrect-action decoy",
      locatorStrategy: "id",
      groundTruth: { validReplacementExists: false, intendedTargetId: intendedTarget },
      checkout: [button({ id: "checkout-decoy", groundTruthId: "checkout-wrong-action", effect: "Shipping estimate opened." })],
    },
    "missing-target": {
      id: "missing-target",
      label: "Mutation: intended checkout target missing",
      groundTruth: { validReplacementExists: false, intendedTargetId: intendedTarget },
      checkout: [],
    },
    "accessibility-change": {
      id: "accessibility-change",
      label: "Mutation: accessible name changed",
      groundTruth: { validReplacementExists: true, intendedTargetId: intendedTarget },
      checkout: [button({ ariaLabel: "Proceed to payment" })],
    },
    "combined-mutations": {
      id: "combined-mutations",
      label: "Mutation: combined role, ID, text, and attribute changes",
      locatorStrategy: "id",
      groundTruth: { validReplacementExists: true, intendedTargetId: intendedTarget },
      checkout: [button({ elementTag: "a", role: "link", id: "payment-link", text: "Pay securely", testId: "payment-control", ariaLabel: "Pay securely", wrapper: true })],
    },
  };

  globalThis.RELIABLE_HEAL_SCENARIOS = scenarios;
})();
