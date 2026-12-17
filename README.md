# Relay Console

An original, local-first agent operations dashboard inspired by the dark glass styling and motion in [Soidesmax’s Agentix reel](https://www.instagram.com/reel/Dgc4RotyfXU/). No original template code, artwork, or audio is included.

Overview, agent wall, searchable runs, approval queue, budgets, board, and local workspace assistant. Four accents, responsive layouts, keyboard controls, and reduced-motion support. Approvals, budget, and accent persist in browser storage. All run data is fictional; the activity curve is illustrative. The assistant reads sample data and does not call an LLM. Review buttons do not execute or dispatch any actions.

## Run

Requires Python 3 for the static server and Node.js 20+ for the tests.

```sh
python3 -m http.server 8080
# Open http://localhost:8080
node --test engine.test.mjs
```

## Next milestone

Import a validated, sanitized run-event JSON file locally, with clear errors for malformed or duplicate records. Do not add execution, credentials, or external telemetry.
