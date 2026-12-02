# Practice assessment specification

## Exam presets (KubeVerse internal, not official exam formats)
| Tier | Duration | Items | Target passing | Score mix knowledge / visual / practical |
|---|---:|---:|---:|---|
| Beginner | 30 min | 20 | 70% | 60/25/15 |
| Intermediate | 60 min | 25 | 75% | 30/25/45 |
| Advanced | 120 min | 15 | 80% | 10/10/80 |

Initial content target 90 original items, 30 per tier spread across technologies. A preset may sample from multiple worlds; technology-specific exams must use only available validated items and display actual count/duration if pool is smaller. Do not repeat items silently to fill quota. Weighted scoring normalized to 100, composition by points not raw item count; blueprint validation ensures actual mix or documents variance. Provide untimed practice separately.

## Data contracts
Question: id, revision, technology, tier, competency, type, prompt, choices/visual targets or scenario reference, rubric, points, explanation, references, supported profile. Task: isolated initial scenario, allowed controls, state validators, max points, optional critical invariant. Attempt: id, seed, selected item IDs and order, content versions, startWallTime, deadline, answers, snapshots per task, flagged IDs, status, submission, scores. Store in same tab session. Start once, reload same deadline, resume on route return; no idle timeout on learning session. Exam timer counts wall time including background/refresh; expire on resume and submit saved attempt. No reliance on interval tick or simulation clock. System clock tampering cannot be prevented; disclose.

## Types and grading
MCQ single exact answer; multi-select exact set unless explicit partial scoring; visual select stable entity IDs or order; YAML fix parse and validate target fields; terminal lab validate final modeled state, not command strings. Each objective is pure typed predicate, weighted, with optional all-required safety constraint explicitly displayed in rubric. Freeze submitted state and grade once idempotently. Alternative valid commands earn same result. No hidden answer feedback until submission; hints, seek, rewind, branch, reset and arbitrary fault injection disabled in exam except explicit task allowances. No secret answer keys in a static app; public practice only, no anti-cheat claims or leaderboard. Review after submission can replay events and explain alternative solutions.

## Example practical rubric
Task: recover Deployment frontend in namespace production to 3 Ready replicas using approved image nginx:1.27. Starting state invalid image, desired 3, readiness 0. 20 pts exists; 15 namespace; 20 desired replicas; 20 image; 25 three ready. Scope rule: do not delete unrelated service/database. Validate owner, names and actual ready status; distinguish Deployment spec from Pod status. If objective partially met, score accordingly. Do not grade terminal history as sole evidence. Each task uses independent world so one failed task cannot corrupt another.

## Feedback
Show overall percentage, competency breakdown, objective evidence, expected outcome, errors, recommended missions, retry. Include timing and omitted items. Exam results vanish on normal tab closure; optional explicit export only if later agreed. Track mapping to CNCF curriculum by version/date, do not copy real exam questions. CAPA is broader than Argo CD; Helm track internal only.

## Acceptance
Deterministic selection from seed; no duplicates; correct weight totals; known solution and failing solution; partial credit; refresh retains state and deadline; background expiry; idempotent submit; task switching isolation; keyboard navigation and reduced motion; no hint leaks in normal UI; clear practice disclosure. Verify exam results with manual rubric examples.
