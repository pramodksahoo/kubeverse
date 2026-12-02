# AGENTS.md — KubeVerse engineering contract

## Mission
Build a genuinely playable, accurate DevOps learning universe. The simulation is the product, not decoration around a course. A learner must be able to predict, operate, observe, diagnose and recover infrastructure. Use original visual worlds and content; do not clone Kubernetes Visual's screens.

## Non-negotiable constraints
- Existing repo `pramodksahoo/kubeverse`, observed branch `master`; inspect actual branch and status before changes. Preserve MIT LICENSE and existing files. Never modify the blog repo, force-push, rename branches, deploy without authorization, or discard unrelated edits.
- Static Vite output to GitHub Pages at `/kubeverse/`; no backend, API server, real cluster, database server, account, login, cookies for auth, payment, runtime AI API, remote CDN dependency or user tracking. Node/Go/containers are allowed in development/CI only.
- Anonymous tab-lifetime session, no idle timeout, refresh and navigation recovery. Use namespaced sessionStorage; no persistent progress in localStorage or IndexedDB by default. Handle restore/duplicate-tab/storage limits honestly.
- A single deterministic simulation worker owns world state. UI and terminal are projections; every mutation uses typed commands. Never fake terminal success or animate a different state from command output.
- Actual technology semantics matter more than artistic metaphors. Clearly distinguish control/data plane, readiness/liveness, Git desired/live, Helm render/release. Unsupported commands/features must explicitly fail or be labeled unavailable.
- No real shell, eval, arbitrary code, real curl/network calls, credential handling, unbounded workers or arbitrary remote chart imports. All terminal operations virtual.
- Use reduced motion, keyboard controls, text alternatives, 2.5D fallback. All core missions must work without WebGL. No mandatory lesson locks or manipulative gamification.
- Original or licensed assets only; preserve attribution and MIT license; do not relicense existing material casually.

## Read and implement
Read README.md, CODEX_MASTER_PROMPT.md, docs/PRD.md, ARCHITECTURE.md, UX_DESIGN.md, SIMULATION_ENGINE.md, CLI_SPEC.md, CURRICULUM.md, CONTENT_SCHEMA.md, ASSESSMENTS.md, SESSION_SECURITY.md, ROADMAP.md, TEST_STRATEGY.md, DEPLOYMENT.md, REFERENCE_AND_LICENSES.md. Examples are contracts to adapt, not application source.

## Working method
1. Inspect repository and tools; identify existing changes. Create/update `docs/IMPLEMENTATION_STATUS.md` with phase, completed/remaining work, ADRs and actual test output summaries.
2. Pin compatible stable versions and lockfile, supported Node LTS, package manager and CI actions. Verify against official docs at implementation time. Avoid unnecessary libraries.
3. Implement vertical slices, not disconnected mock screens. Keep each slice runnable. Use strict TypeScript, pure reducers and serializable messages, explicit errors, dependency boundaries, and meaningful tests.
4. Run lint, typecheck, unit tests, content validation, production build, browser E2E; fix failures or record exact blockers. Check static project-base path, refresh, storage failure, visual fallback, keyboard, mobile layout, and actual interactions.
5. Inspect screenshots at desktop/mobile and revise. No inert buttons, placeholder routes, invented test results, claimed completion without evidence, or disabled core features presented as working.
6. At each phase checkpoint document demonstrated behavior, coverage limits, commands run and next tasks. Continue if feasible; if blocked, deliver working subset and explain. Do not overpromise complete CLI or 130 lessons.

## Definition of done
Build is static and works at `/kubeverse/`; no runtime APIs or secrets; user can enter a world, complete a real simulated task by alternate valid commands, see consistent world/terminal/inspector, inject fault and recover, replay state, reload and resume, take scored practice assessment; tests pass for supported behavior; docs accurately list limitations. Report changes and verification; user controls final push and Pages settings.
