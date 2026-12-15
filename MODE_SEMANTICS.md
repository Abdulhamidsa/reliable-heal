# Experimental healing modes

`healingClick` keeps its existing `{ key, locator }` API. The default mode is
`confidence-gated`, preserving the original behavior: the best candidate must
meet the legacy `0.6` score threshold and ties are rejected.

The optional `mode` setting controls only candidate selection policy:

- `plain`: performs the normal Playwright click and never discovers or selects a
  recovery candidate.
- `similarity-only`: selects the highest-scoring candidate without a score or
  confidence gate. DOM order is the deterministic tie-breaker. Ties are logged
  with `ambiguous=true`, so an incorrect repair is visible rather than hidden.
- `confidence-gated`: requires `minimumScore` and a margin strictly greater
  than `minimumMargin` over the runner-up. The default `minimumMargin: 0`
  preserves the previous strict tie rejection.

`threshold` remains supported as the legacy alias for `minimumScore`.

Candidate discovery and fingerprint scoring are shared across the recovery
modes. `data-ground-truth-id` is evaluation-only metadata and is not read by
candidate generation or scoring. No behavioral validation was added to the
healing algorithm.

Mode comparison results are written separately to:

```text
test-results/mutation-modes/plain.json
test-results/mutation-modes/similarity-only.json
test-results/mutation-modes/confidence-gated.json
```

The original default mutation baseline remains at
`test-results/mutation-summary.json`.
