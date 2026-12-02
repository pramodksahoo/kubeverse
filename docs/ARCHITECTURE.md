# Architecture | Static simulation application

## Deployment topology
```mermaid
flowchart LR
  Repo[pramodksahoo/kubeverse] --> CI[GitHub Actions tests and Vite build]
  CI --> Pages[GitHub Pages /kubeverse/]
  Pages --> Browser[Browser static assets]
  Browser --> UI[React worlds and terminal]
  UI <--> Worker[Simulation Web Worker]
  Worker --> Projection[State and event projections]
  Projection --> UI
  UI <--> Session[Tab sessionStorage]
  Pages --> Content[Versioned local content chunks]
  Content --> Worker
```
No live services, credentials or host execution. Browser loads static chunks from same project site. Existing blog is a separate Pages site; same origin means storage keys must be namespaced and never call storage.clear().

## Stack choices
React + strict TypeScript, Vite, HashRouter; pnpm or npm (choose one; template assumes npm); Zustand for UI/session projection only; native Web Worker; Three.js/R3F for low-poly orthographic worlds, SVG for equally functional fallback; Motion or native animation interpolation, avoid duplicate animation libs; an accessible DOM terminal log (xterm.js was dropped); lazy CodeMirror for the editor; `yaml` parser with safe schema; Zod for schema validation; optional ELK/React Flow for technical graph views only; Vitest and Playwright. Choose versions by compatibility, pin lockfile, test supported browsers. No need for Redux + XState unless justified. Prefer pure data/state machine for mission lifecycle.

## Repository layout
```
src/app/                   routes, shells, error boundaries
src/ui/                    tokens, controls, accessibility
src/worlds/{kubernetes,argocd,helm,integrated}/
src/render/{scene,svg,camera,particles,inspector}/
src/sim/{core,controllers,kubernetes,argocd,helm,git,network,worker}/
src/cli/{parser,commands,vfs,format}/
src/content/{catalog,missions,exams,schemas}/
src/assessment/            validators, attempt machine, grading
src/session/               snapshot codec, restore, persistence
src/workspace/             command bus, drawer/editor/terminal
public/assets/             locally packaged models/fonts/icons
scripts/                   schema validation, native CLI fixtures
 tests/                    unit, integration, e2e, fixtures
 docs/                     specs, ADRs, implementation status
 .github/workflows/        CI and Pages
```
Keep domain modules independent of React and DOM. Worker does not depend on presentation. Import from shared types, not UI internals. Content declares initial world, objectives, event highlights; it cannot contain executable JS.

## Authoritative data and messages
```ts
type Envelope = { protocol: 1; sessionId: string; missionId: string; requestId: string; epoch: number };
type Request = Envelope & (
  { kind: 'INIT'; scenario: Scenario; seed: number } |
  { kind: 'COMMAND'; input: string } |
  { kind: 'ACTION'; action: DomainAction } |
  { kind: 'ADVANCE'; ticks: number } |
  { kind: 'SEEK'; sequence: number } |
  { kind: 'SNAPSHOT' } |
  { kind: 'RESTORE'; snapshot: Snapshot } |
  { kind: 'RESET' }
);
type Response = Envelope & (
  { kind: 'READY'; projection: Projection } |
  { kind: 'RESULT'; exitCode: number; stdout: string; stderr: string; events: SimEvent[]; projection: Projection } |
  { kind: 'PATCH'; revision: number; events: SimEvent[]; projection: Projection } |
  { kind: 'SNAPSHOT'; snapshot: Snapshot } |
  { kind: 'ERROR'; code: string; message: string }
);
```
UI uses request IDs and epoch to reject stale results after reset/mission switch. Ordered command queue, one outstanding mutation per world. Revision monotonic within epoch; seek changes epoch or uses explicit replay revision. Worker sends projections (start with full small world, diff later); render interpolation never mutates model. UI action buttons dispatch same typed operations as CLI. Worker outputs bounded strings and state; serialize only data. Validate messages and limits at boundary.

## State ownership
Worker: resources, desired/observed state, Git objects, chart/releases, virtual filesystem, faults, event queue, seeded RNG, logical time, command results. UI: selections, camera, drawer widths, current route, active timeline pointer. Session: snapshots, lesson status, exam state, preferences. Assessment validator consumes same world and deterministic outcome checks; answer key is public. Store versioned per-mission snapshots with content and engine version; don't restore incompatible snapshots silently. See SESSION_SECURITY.

## Helm spike / decision
Test browser-compatible compiled Go Helm engine or a constrained renderer; actual Helm SDK includes file, time, randomness, cluster lookup, and network expectations. WASM is not automatic parity. Bundle curated dependency charts; deterministic values/known functions; disable or explicitly reject lookup, random/time-dependent helpers, plugins, arbitrary URL pulls. Verify native Helm outputs in CI with pinned version. If WASM infeasible, implement a documented supported subset (not JS eval) with parser/AST; unsupported templates fail explicitly. Do not claim full compatibility. Argo CD uses renderer only, no Helm release object.

## Rendering
Stable resource IDs map to scene entities; event type selects animation preset. Use layout slots keyed by resource identity, not array indices. Scene camera focuses on event target, preserve user camera unless follow mode on. Distinguish causal/control arrows and data paths with labels and line patterns. Technical graph and SVG share scene model. Cap density, group objects, use instancing, lazy load worlds and dispose geometry/worker resources. No remote textures/fonts. Accessibility tree independent of canvas.

## ADR decisions
001 static only; 002 worker authority; 003 deterministic time; 004 tab-scoped sessions; 005 3D plus equivalent fallback; 006 Helm spike gate; 007 public exams; 008 project-base paths. Create full ADRs during implementation for deviations. No service worker initially to avoid stale schema/assets and scope collision with blog.
