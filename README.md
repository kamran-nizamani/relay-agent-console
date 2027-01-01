# Relay Console

An original, local-first agent operations dashboard inspired by the dark glass styling and motion in [Soidesmax’s Agentix reel](https://www.instagram.com/reel/Dgc4RotyfXU/). No original template code, artwork, or audio is included.

Overview, agent wall, searchable runs, approval queue, budgets, board, and local workspace assistant. Four accents, responsive layouts, keyboard controls, and reduced-motion support. Approvals, budget, and accent persist in browser storage. Built-in run data is fictional; the activity curve is illustrative. Imported records are user-provided and are not verified telemetry. The assistant summarizes the current local run data and does not call an LLM. Review buttons do not execute or dispatch any actions.

## Run

Requires Python 3 for the static server and Node.js 20+ for the tests.

```sh
python3 -m http.server 8080
# Open http://localhost:8080
node --test engine.test.mjs
```

## Import a run log

In **Runs**, pick a sanitized JSON file and select **Import locally**. This replaces the data in the current tab without uploading or persisting the file. Reset sample restores the fixtures. Imported review decisions are temporary. Never include prompts, secrets, or personal data in run titles.

```json
[{"id":"r-101","agent":"atlas","title":"Summarize sources","tokens":800,"cents":4,"status":"Complete"}]
```

Allowed agents: atlas, mira, quinn, nova. Allowed statuses: Pending, Approved, Rejected, Complete. Use unique IDs and integer token and cent counts. Limit: 500 runs and 256 KB. Unknown fields are rejected.

If imports overlap, the latest selection wins; resetting the sample data cancels any pending import. If an import finishes outside Runs, it is staged in memory. The visible controls still refer to the currently displayed data; a notice asks you to return to Runs to apply the new log. This prevents an approval on an old visible run from affecting a different imported run with the same ID. The Chat orb settles after one cycle and honors reduced motion.

Run `node --test` (also run by GitHub Actions) to include the import interaction regression tests. The
interaction tests drive the actual application handlers with controlled file
reads and minimal DOM doubles, so race outcomes do not depend on timing.
They do not replace a real browser accessibility or layout check.
