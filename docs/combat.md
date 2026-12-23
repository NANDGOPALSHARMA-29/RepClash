# Live combat

## 1. Architecture
React/Vite installs as an Android PWA. Express and MongoDB serve cookie-authenticated APIs. Arena keeps Ghost, Campaign and Leagues. Live play uses one usePoseCamera and PushUpDetector, with the same three angle samples as CameraCycles. No video, landmarks or client totals travel over the wire. Client inference can be forged. Server checks timing, membership, angles, order and rate, not physical identity.

## 2. State machine and deployment
Run one long-lived Node process per database. Proxy /api/socket.io/ with WebSocket upgrades and allow the exact client origin in CLIENT_ORIGIN. Socket.IO shares the HTTP server. One in-process owner reserves authenticated accounts synchronously before awaiting persistence. Do not run overlapping replicas. Horizontal scaling requires a shared queue, ownership leases and distributed room adapter.

Camera warmup → waiting (30s) → paired (both ready within 45s) → server countdown (3s) → live (30s) → saving → result (20s mutual rematch window). Declining releases both. Cancellation or disconnect before start voids the pairing. A live disconnect keeps the clock running. Rejoin within 10s with a working camera. If time expires first, scores freeze and resolution waits for reconnection. A lone expired disconnect forfeits. Two absent players or a process restart void the match without awards. A committed result survives restarts.

One atomic MongoDB finalization stores both scores, outcome and XP. Each accepted rep earns 5 XP for completed matches. Forfeiting forfeits XP. Aggregate battle records for profile progression without creating solo workouts or changing leagues.

## Implementation and verification by phase

| Phase | Changes | Check |
| --- | --- | --- |
| 1–2 | This document records the repository audit, privacy boundary and match flow. | Check the PWA manifest, protected routes, workout tracker and API authentication. |
| 3 | server/src/models/Battle.ts and services/combatRules.ts store matches and reserve queue entries. | Server build, queue expiry, concurrency and MongoDB integration. |
| 4–5 | server/src/server.ts and services/combat.ts attach authenticated private rooms to HTTP. Both package manifests and locks add Socket.IO. client/vite.config.ts proxies upgrades. | Test bad tokens, duplicate sessions, readiness, identical deadlines and cancellation. |
| 6 | client/src/hooks/useCombat.ts submits detector-confirmed cycles. | Detector regression suite and invalid, replayed and late packet tests. |
| 7–8 | client/src/App.tsx, components/layout/AppLayout.tsx, pages/PlayPages.tsx and pages/CombatPage.tsx integrate Arena, search, VS, countdown and scoreboard. | Browser smoke test at 360px with two separate cookies. |
| 9 | CombatPage.tsx, pages/ProfilePage.tsx, pages/Players.tsx, lib/playerProgress.ts, server/src/controllers/workoutController.ts and routes/playerRoutes.ts display results, recent history and XP. | Verify a win, draw, rematch decision and exactly-once rewards. |
| 10 | useCombat.ts and combat.ts handle visibility, dropped connections, cleanup and forfeits. | Test reconnect during grace, expired grace, both absent and recovery on startup. |
| 11 | server/combat.test.cjs and server/combat.browser.cjs exercise the compiled server and PWA. | Run the checks below with temporary databases. |
| 12 | Build the existing Android-installable PWA. | Physical Android acceptance is still required. |

Run npm run build in server and client and npm run lint in client. From server run node --test combat.test.cjs. As with the other integration suites, set REP_CLASH_MONGO_TEST=1 and make mongodb-memory-server-core available to Node for socket and persistence coverage. Run node combat.browser.cjs with Chrome, playwright-core and mongodb-memory-server-core available. This optional script uses a synthetic camera, the existing lite pose model and the actual server. It downloads the model through the normal PWA flow. It does not test human movement. Both scripts shut down their test servers.

## Single-laptop check

Run `npm run combat:local` from the repository root for manual practice with one webcam. Close other apps using that camera first. Allow camera access in the left window. The right window runs an empty test stream and earns no reps. Press I'm ready in both windows and use the left camera for push-ups. Both windows should display your score. Close both windows to end the isolated session. The temporary DB is discarded. This checks one real input, not two simultaneous athletes.

After installing both packages with their dev dependencies, run `npm run test:combat` at the repository root. Add `-- --watch` to see the automated Chrome windows. This needs Chrome and first-run access to download the pose model and MongoDB test binary. The two isolated browser contexts use independent synthetic video inputs. Socket tests exercise scoring with movement fixtures. No real accounts, cameras or production records are used.

Switching tabs during matchmaking keeps the original server deadline. A dropped transport removes the player from eligibility until reconnect, with only the remaining time available. A new search after timeout requires Try again. During live play, backgrounding still uses the reconnection grace period.

## Device acceptance
On two separate Android phones use two different accounts over HTTPS. Check permission denial, cancellation, solo queue expiry, simultaneous ready, matching countdown, partial and full push-ups, both scores, results and profile after reload. Repeat for draw and mutual rematch. Background one phone briefly and again over 10s, then interrupt both. Confirm camera indicator clears on exit. A desktop browser test does not establish device acceptance.
