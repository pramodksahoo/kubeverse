# Copilot instructions: KubeVerse

KubeVerse is a static, client-only DevOps learning simulator built with React 19, Vite 8 and strict TypeScript, using npm and Node 24 (`.nvmrc`). It is published to GitHub Pages at `/kubeverse/` (the `base` in `vite.config.ts`). Learners explore three connected worlds, Kubernetes City, GitOps Railway and Helm Factory, all running on one deterministic simulation. The simulation is the product. A learner must be able to predict, operate, observe, diagnose and recover infrastructure.

Read `docs/PRODUCT_BRIEF.md` (scope), `docs/PRD.md` and the other specs in `docs/` before larger changes. Record each phase, its decisions and the *actual* command output in `docs/IMPLEMENTATION_STATUS.md`. `examples/` and `templates/` are historical contracts, not app source.

## Commands

```
npm ci
npm run dev                  # Vite dev server
npm run lint                 # eslint src tests
npm run typecheck            # tsc --noEmit
npm test                     # vitest run tests/unit (engine + mission walkthroughs)
npm run validate:content     # vitest run tests/content (catalog/schema checks)
npm run build                # build before e2e; Playwright serves `vite preview` on :4173
npm run test:e2e             # Playwright: chromium, firefox, webkit, iPhone 13 (reduced motion)
```

Single tests:
- `npx vitest run tests/unit/engine.test.ts -t "replays"`
- `npx playwright test tests/e2e/mission.spec.ts --project=chromium -g "living cluster"`
- Set `KUBEVERSE_SCREENSHOTS=tests/e2e/screenshots` to make the e2e tests write chromium and mobile screenshots.

CI (`.github/workflows/pages.yml`) runs lint, typecheck, test, validate:content, build and e2e. A passing push to `master` deploys to https://pramodksahoo.github.io/kubeverse/ (pull requests only run checks), so don't push to master without the owner's authorization.

## Architecture

- **The engine is pure and deterministic.** It lives in `src/sim/`:
  - `model.ts` holds the World types.
  - `k8s.ts` holds the controllers, scheduler, node lifecycle, endpoints and requests.
  - `git.ts` and `vfs.ts` model the virtual Git repo and filesystem.
  - `helm.ts` is a safe Go-template subset with value provenance.
  - `argocd.ts` handles compare, sync waves, self-heal and prune.
  - `cli.ts` is the virtual terminal.
  - `rules.ts` evaluates objectives.
  - `kernel.ts` provides `apply`, `replay`, `whatIf`, `stateHash` and fault injection.
- **One Web Worker owns world state** (`src/sim/worker.ts`). Every mutation is a zod-validated `Op`: `command`, `step`, `save` or `fault`. Requests carry `{protocol: 2, session, epoch, id}`, and the worker rejects stale or foreign messages. The UI and terminal are projections only.
- **Journal and replay.** State is `ops.reduce(apply, startFrame(mission))`. Seek, reset, reload and what-if all rebuild from the journal, which is bounded at 2000 ops and 500 KB. Never fake terminal output or animate a state the model doesn't hold.
- **Session.** `src/session.ts` keeps an anonymous, tab-lifetime store in `sessionStorage` under `kubeverse:v2:session`. Nothing goes to localStorage or IndexedDB. A corrupt record is protected until the user resets. Blocked or oversized storage shows a visible warning.
- **Content.** Missions live in `src/content/missions.ts`. Strict zod schemas in `schema.ts` parse them through `catalog.ts`, and fixtures are in `fixtures.ts`. Objectives are declarative rule types that `rules.ts` evaluates against real state, so alternate valid commands or YAML pass too. Every mission needs an engine walkthrough in `tests/unit/missions.test.ts`.
- **UI.**
  - `src/ui/Stage.tsx` is the canvas-first mission stage. It provides world tabs, the X-ray, Trace and Follow lenses, the timeline (pause, step, rewind and seek), drawers (terminal, files, events, faults, what-if, inspector) and keyboard shortcuts.
  - `src/render/{City,Railway,Factory}.tsx` are SVG worlds drawn purely from World state. Their entity ids match event targets, which is how event-linked camera focus works.
  - The Inspector and Resources views run real CLI commands against a `structuredClone`, so they always agree with the terminal.
  - The WebGL view (`Scene3D`) is optional and lazy-loaded. Every mission works in the 2.5D SVG view.
- Physical state and control-plane observation are modeled separately. For example, a disconnected node keeps advertising endpoints until the node controller detects it. Preserve these semantics: control vs. data plane, readiness vs. liveness, Git desired vs. live, Helm render vs. release.

## Non-negotiable constraints

- Static only. No backend, runtime API, remote CDN, accounts, auth cookies, tracking or runtime AI. No real shell, `eval`, real network/curl, credentials or arbitrary remote chart imports. Unsupported commands and features must fail explicitly; the supported matrix is in `docs/CLI_SPEC.md`.
- Accessibility. Provide keyboard access to every map object (`Hit` in `src/render/svg.tsx`), readable labels, reduced motion (jump instead of animating), a WebGL fallback and a mobile mission mode at ≤820px. No mandatory lesson locks, manipulative gamification, filler animation or inert buttons.
- Use original or licensed assets only. Preserve the MIT `LICENSE` and `THIRD_PARTY_NOTICES.md`. Don't copy text or assets from the kubernetes-visual reference.
- Pin exact dependency versions and keep `package-lock.json` in sync. Avoid unnecessary libraries.
- Add tests for new behavior: engine unit tests, content tests, and e2e tests under the `/kubeverse/` base covering refresh, blocked storage, keyboard and mobile. Inspect desktop and mobile screenshots after UI changes. Never claim results that weren't run.
