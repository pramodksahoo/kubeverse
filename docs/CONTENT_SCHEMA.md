# Content authoring and scenario contracts

Use JSON or safe YAML compiled to typed static bundles; schema validates at build and worker init. Stable IDs immutable across revisions. Catalog includes world, district, difficulty, summary, duration, profile, prerequisites (recommended, not locked), release status, scenario version, references and assets. Lazy-load only selected mission. No executable callbacks in content. Content changes bump version and require compatibility migration or explicit restart.

Scenario example in `examples/pod-lifecycle.json`; proposed JSON Schema in `examples/scenario.schema.json` covers starter contract. Expand schema with domain-specific typed resource/operation fields before production; schema validation alone cannot prove semantic correctness. Define supported resources, fixture images and virtual chart registry per profile. Initial state can be data fixtures; scripted events are typed scenario operations not arbitrary code. Lesson step contains explanation, goal, optional suggested command, target entities, event trigger, prediction prompt and hints. Steps progress when predicate or learner acknowledgment met, not hardcoded successful output. UI highlights only event evidence. Mission validates outcomes with declarative rules (resourceExists, fieldEquals, readyReplicas, requestSucceeded, appSyncStatus, appHealth, releaseRevision, noUnexpectedMutation). Reject unknown rules. Objective weight sum normalized; avoid arbitrary JSONPath evaluation; typed path traversal with safe keys and depth.

## Author workflow
1. Choose technical profile and official docs; write learning objective and misconception.
2. Build starting fixtures with stable resource identities and deterministic seed.
3. Write 5–10 concise steps, prediction and practice; use original explanations and accessible visual equivalents.
4. Define outcome rubric and hints (progressive, not auto answer).
5. Write golden command/action trace, alternate valid solution, failing/partial trace, expected state/events.
6. Validate schema, references, cross-links, IDs, supported commands, resources, licensed assets and output limits; run native conformance where applicable.
7. Run scenario replay, screenshot check, accessibility test; mark playable only once passing. Review subject accuracy and attribution.

## Versioned profiles
Select pinned Kubernetes, Argo CD, Helm and CLI versions at implementation time; record exact native versions in fixture metadata. Do not claim latest or full parity. Each lesson explicitly lists simplifications and real docs links. Keep visual metaphor notes distinct from technical behavior. Certification alignment map pinned to official curriculum commit/date.

## Authoring against the current engine

Use `src/content/living-cluster.json` and `src/content/scale-out.json` as working examples. Register the typed rule identifiers and schema in `src/content/scenario.ts`. Implement new predicates as pure functions in `src/sim/world.ts`. A lab that needs a running initial cluster builds it through the same command and tick functions in `startFrame`. Its mission mode must be registered for worker init, reset, seek and session restoration. Wire the validated mission to the atlas and hash router after adding the solution tests.

Run `npm run validate:content`, `npm test`, then build and run the browser suite. Include the incomplete state, CLI and alternate YAML solutions, replay from the initial frame, and refresh in an independent mission session. The larger schema in examples remains a design fixture.
