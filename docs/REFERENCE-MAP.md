# Reference map: `design-reference/kubeverse-night-shift.html`

Opened in Chromium (Playwright) at 1440×900 and 390×844, dark and light. No console errors. The prototype is one static HTML file: tokens and CSS (lines 15–573), an SVG icon sprite (574–617), markup (619–728) and vanilla JS (729–2071). It keeps all progress in memory.

Line numbers below point into the reference so each port can be checked against its source.

## Global shell

| Element | Behaviour | Reference | Port target |
| --- | --- | --- | --- |
| Brand | Mark + "KubeVerse" wordmark, links home | markup ~620 | `src/ui/shell/Logo.tsx` (new K metro mark, Phase 2) |
| Tabs | Campaign, Play, Trace Lab, Architecture, Pager Rush; hash router `#campaign` etc., `aria-current` on the active tab | markup ~625, `show()` | `src/ui/shell/Shell.tsx`, routes `/campaign`, `/play`, `/trace`, `/architecture`, `/rush` |
| Rank + XP bar | Rank icon, rank name, bar to the next rank, "N XP · M to Rank" | `renderMe()` | `src/game/profile.ts` + shell |
| Streak | Flame + day count | `renderMe()` | profile `streak` |
| Theme toggle | Sun/moon, flips `data-theme`, adds `theming` for 500 ms | theme JS ~760 | `src/theme.ts` + inline head script |
| Sound toggle | Off by default, WebAudio tones (`click`, `ok`, `bad`, `hop`, `win`) | `sfx()` | `src/game/sound.ts` |
| Toasts, XP pop, confetti | Feedback on XP, badges, wins (reduced motion: no confetti) | `toast()`, `confetti()` | `src/ui/shell/Feedback.tsx` |
| Modal | Win / lose dialogs with `data-close` actions | `modal()` | `src/ui/shell/Modal.tsx` |

## Campaign (`#campaign`)

| Element | Behaviour | Reference |
| --- | --- | --- |
| Hero | "Pick a line. Ride to the next stop." | markup |
| Tonight's shift | Featured mission card, "Start the shift" opens Play | `#resume` in `renderCampaign()` ~1960 |
| Metro lines | Four lines (k8s, argo, helm, junc) with stops; stop states done / current / locked; a train sits at the current stop | `LINES`, `MS`, `lockInfo()` ~1903–1956 |
| Briefing | Selected stop: line tag, title, summary, level, minutes, stars, three rules, start / locked button | `#brief` |
| Daily quest | Send 5 requests, call 2 Pods, finish on full budget; +40 XP when all done | `#dq` |
| Badges | 8 badge tiles, locked until earned | `renderBadges()` |
| Ranks | Deckhand › Operator › Navigator › Helmsman | `#rl` |

## Play (`#play`) — "Living Cluster" night shift

| Element | Behaviour | Reference |
| --- | --- | --- |
| Objective bar | Rank-coloured icon, "Objective N of 7 · name", 7 progress pips, instruction | `showObjective()`, `STEPS` |
| HUD | Error budget (3 hearts), availability %, combo ×N, Hint (−5 XP, resets combo) | `renderHud()`, `hint()` |
| Board | SVG night-city: control plane card, client → DNS → svc/web, endpoints table with round-robin "next" marker, worker-01 / worker-02 tiles with 4 pod slots, Ready chip and heartbeat dot | `build()`, `LAY` (land 900×520, port 420×700) |
| Board tools | Speed (Slow-mo, 1×, 2×), "Step each hop" (waits for Next hop between stations), request counter | `[data-spd]`, `#stepMode` |
| Predict | Before a curl flies, pick which Pod will answer (Oracle badge, +XP on a correct call) | `predict` flow in `sendReq()` |
| Packet trace | Six-station metro line (Client, CoreDNS, Service, kube-proxy, Pod, Reply), clickable stations with what / command / failure text, packet passport (src, dst, via, ttl, state), caption, train history | `TraceView`, `HOPS`, `STN_INFO`, `setPass()` |
| Terminal | `night-shift ~ prod` log, command box, `help`, `hint`, `clear` | `exec()` |
| Command deck | 8 cards: get pods -o wide, curl, get nodes, get endpoints, describe node, scale 4, drain worker-01, drain worker-02 | `CARDS` |
| Commands | curl, kubectl get pods/nodes/svc/endpoints/deploy, describe node, scale (0 costs a heart, >4 refused), cordon / drain (draining the only healthy worker costs a heart), delete pod | `exec()` |
| Incident | 1.4 s after objective 3, worker-01 loses its heartbeat; requests routed to its Pods time out (504) until drained | `incident()` |
| Win | Stars (fix, no hints, full budget), XP, "What you just learned", next-stop / review traces / replay | `win()` ~1430 |
| Lose | Three hearts lost → postmortem dialog | `lose()` |

## Trace Lab (`#trace`)

| Element | Behaviour | Reference |
| --- | --- | --- |
| Request list | "Your requests" from Play plus six sample traces (two failures) | `SEED`, `renderLab()` |
| Detail | Title with status, station line, scrubber (range 0–500) with Play, waterfall "Where the time went", packet passport, station inspector | `renderLabDetail()`, `renderInsp()` |

## Architecture (`#arch`)

| Element | Behaviour | Reference |
| --- | --- | --- |
| Command box | Typed command → nearest scenario (`archCommand`), notice when it differs | ~1883 |
| Scenario cards | 7 scenarios | `SCEN` ~1570 |
| Map | SVG 1190×680, zones, 15 components, edges with port chips, pod trays | `CR`, `COMP`, `EDG`, `buildArchSvg()` |
| Tools | Lens (Everything / Control plane / Network), Ports and protocols toggle, legend of six flow kinds | `KINDS` |
| Player | Prev / Play / Next, step dots, count, speed (Slow 0.6, 1×, 2×), keyboard ←/→/Space | `arGo()`, `arTogglePlay()` |
| Side panels | Narrator (aria-live, "Under the hood" details), Inside the component (stages light in order), Cluster state (etcd keys, Pod table), Inspector (role, port, failure, neighbours) | `renderNarr()`, `renderX()`, `renderState()`, `renderArInsp()` |
| Engine | `stateAt(sc,n)` pure replay; cancellation token `AS.run`; parallel flows (`p` flag) | `playStep()`, `runFlows()` |

## Pager Rush (`#drill`)

| Element | Behaviour | Reference |
| --- | --- | --- |
| Intro | Start the rush | `drillIntro()` |
| Question | 6 of 8 alerts, 12 s timer bar, three hearts, streak, three options, keys 1–3 | `SCN`, `drillQ()` |
| Answer | Right: +10 + 2×(streak−1) XP; wrong or timeout: −1 heart; reason shown | `drillAnswer()` |
| End | Stars by score, Rush hour badge at 5+ correct | `drillEnd()` |

## Profile and badges

`P = {xp, streak, badges, done: {missionId: stars}, daily: {req, pred, flaw}}`. Ranks at 0 / 200 / 500 / 1000 XP. Badges: First packet (`first`), Oracle (`oracle`), Trace reader (`tracer`), Frame by frame (`step`), Firefighter (`fire`), Flawless (`flawless`), Rush hour (`rush`), Three stars (`stars`).
