# Content authoring and scenario contracts

Use JSON or safe YAML compiled to typed static bundles; schema validates at build and worker init. Stable IDs immutable across revisions. Catalog includes world, district, difficulty, summary, duration, profile, prerequisites (recommended, not locked), release status, scenario version, references and assets. Lazy-load only selected mission. No executable callbacks in content. Content changes bump version and require compatibility migration or explicit restart.

The executable contract is the strict Zod schema in `src/content/schema.ts`. The files in `examples/` are the historical proposal and are not loaded. Schema validation alone cannot prove semantic correctness, so every mission also needs a walkthrough test. Define supported resources, fixture images and virtual chart registry per profile. Initial state can be data fixtures; scripted events are typed scenario operations not arbitrary code. Lesson step contains explanation, goal, optional suggested command, target entities, event trigger, prediction prompt and hints. Steps progress when predicate or learner acknowledgment met, not hardcoded successful output. UI highlights only event evidence. Missions validate outcomes with declarative rules (see below). Unknown rules are rejected. Objective weight sum normalized; avoid arbitrary JSONPath evaluation; typed path traversal with safe keys and depth.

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

Missions are typed objects in `src/content/missions.ts`, validated by `mission` in `src/content/schema.ts` (`strictObject`, so unknown keys fail). Each mission declares:

- `id`, `version` (`2.0.0`), `world` (`kubernetes` | `gitops` | `helm` | `integrated`), title, summary, narrative, difficulty, duration, concepts and official `references`.
- `fixture`: nodes (cpu/memory), namespaces, workspace `files`, Git `repo` files, Argo CD `apps` and `cwd`.
- `setup`: up to 12 virtual commands plus a tick count, run deterministically to build the starting world.
- `faults`: offered fault buttons (`disconnect`, `readiness`, `repo-down`, `capacity`).
- `steps` (1–10): title, instruction, optional suggested `command` and `alternatives`, a `rule`, and an optional `prediction` (multiple choice with explanation).
- `debrief`.

Steps are sequential gates evaluated by the worker against model state and the event/read journal, never against output text. Rule types (`src/sim/rules.ts`): `all`, `read`, `deploymentDesired`, `deploymentReady`, `deploymentFailing`, `serviceExists`, `absent`, `request`, `fault`, `nodeNotReady`, `appStatus`, `gitCommitted`, `gitPushed`, `gitRemoved`, `rendered`, `release`, `noRelease`.

To add a mission: write it in `missions.ts`, add a complete walkthrough script to `walkthroughs` in `tests/unit/missions.test.ts` (the suite fails if one is missing), then run `npm run validate:content`, `npm test`, `npm run build` and `npm run test:e2e`. `tests/content/catalog.test.ts` checks unique IDs, known worlds, deterministic start, that suggested commands are supported, and valid fault kinds.
