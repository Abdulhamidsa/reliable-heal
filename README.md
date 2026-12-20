# Reliable Heal

Reliable Heal is a TypeScript and Playwright research prototype developed for a
15 ECTS MSc Computer Science Advanced Project at Roskilde University. It uses
ten controlled changes to a checkout page to study how similarity and ambiguity
affect the trade-off between recovering a click and clicking the wrong target.

## Run the project

Use Node.js 20 or later, npm and Chromium. From the repository root, install
the locked dependencies and the browser used by Playwright.

```sh
npm ci
npx playwright install chromium
```

Run `npm run demo` and open [the original cart](http://127.0.0.1:4173/).
Try the [changed ID](http://127.0.0.1:4173/?scenario=id-only) and
[incorrect action](http://127.0.0.1:4173/?scenario=incorrect-action-decoy)
to compare two similar-looking controls with different effects.

To check the source, build the package and run all tests, use the commands below.
Playwright starts the demo server automatically and can reuse a running local
server outside CI.

```sh
npm run typecheck
npm run build
npm test
```

## How recovery works

When the locator matches, `healingClick({ key, locator })` stores a fingerprint
under the action key and clicks the original locator. Playwright errors for
present targets, including disabled buttons, propagate to the caller.

Recovery requires zero matches and a supplied or stored fingerprint. The
algorithm ranks interactive elements by weighted similarity, capped at 1.00.
DOM order breaks equal scores. Without a fingerprint, the original click runs.

| Research policy | Mode | Behaviour when the locator has no matches |
| --- | --- | --- |
| Original locator | `plain` | Try the original click without recovery. |
| Argmax | `similarity-only` | Select the highest-ranked candidate, including ties. |
| Combined (default) | `confidence-gated` | Require a score of at least 0.60 and a lead strictly greater than 0 by default. A sole candidate only needs to pass the score gate. |

Threshold Only and Margin Only are evaluated analytically. The three runtime
modes and configurable gates are described in [MODE_SEMANTICS.md](MODE_SEMANTICS.md).

## Project structure and results

- `src/index.ts` handles clicks, fingerprint storage and decision logs.
- `src/fingerprint.ts` reads element properties and computes similarity.
- `src/recovery.ts` discovers, ranks and selects candidates.
- `demo-app/` contains the cart, controlled changes and local server.
- `tests/` contains integration and demo tests, both experiments and their shared helpers.

The default experiment writes `test-results/mutation-summary.json`. The mode
comparison writes `plain.json`, `similarity-only.json` and `confidence-gated.json`
under `test-results/mutation-modes/`. Copy results elsewhere before another
Playwright run if you need to keep them.

## Limitations

Stored fingerprints last only for the current process. The experiments use a
controlled cart in Chromium. A high score and a clear lead can still identify
the wrong action. The tests record the selected target and visible effect
independently. The algorithm has no access to ground truth for scoring and
does not verify the effect of a click.
