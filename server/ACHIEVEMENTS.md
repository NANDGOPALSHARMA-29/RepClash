# Achievement catalog

The API initializes indexes and inserts missing defaults at startup. Existing documents are preserved. Change an achievement in the MongoDB `achievements` collection. Do not change its key or reuse a retired key. Set `active` to false to retire it. The catalog refreshes after up to 60 seconds per API process on the next stats request.

To add a milestone, insert a document like this one. No client release is needed for existing metrics and visual styles.

```json
{
  "key": "marathon",
  "metric": "total",
  "target": 5000,
  "name": "Marathon",
  "goal": "Lifetime reps",
  "rarity": "Legendary",
  "icon": "star",
  "color": "#FFCD65",
  "frame": "crown",
  "title": "Marathoner",
  "order": 120,
  "active": true
}
```

- Metrics include `streak` (longest consecutive IST days with reps), `total` (all reps), `best` (largest session), and `clears` (days with all missions completed).
- Frames include `orbit`, `prism`, and `crown`. Icons use the registry in Collection.tsx, with a medal as fallback.
- Keys contain 1–64 lowercase letters, digits or hyphens. Check the definition schema before publishing. Use a positive integer target and a six-digit hex color.
- GET /api/workouts/stats reconciles synced workouts against active definitions. Existing accounts receive qualifying rewards on their first stats load. A unique user and key index protects against duplicate awards. The unlock timestamp records the grant, not the historical workout date. Awards remain after a streak ends or a workout is deleted.
- PATCH /api/workouts/equipment accepts badge, frame and title. Each value must be null or a key owned by the signed-in account. Retired rewards remain stored but cannot be equipped.
- Offline progress is provisional until the server receives the workouts. Workout counts and completion dates are client-reported. This system does not independently verify physical performance.

Run `npm run build` and `node --test achievements.test.cjs leaderboard.test.cjs` from the server directory.

The optional database integration test uses a temporary local MongoDB instance. Make `mongodb-memory-server-core` available on the Node module path, set `REP_CLASH_MONGO_TEST=1` and run `node --test achievements.integration.test.cjs`. The first run may download a MongoDB binary. No application database is used.

Additional metrics include `camera` (positive sessions marked as counted by the on-device detector), `returns` (gaps with at least one inactive IST date), `mornings` (distinct IST completion dates from 05:00 inclusive to 12:00 exclusive with reps) and `wins` (completed Ghost races beating an earlier saved target over the same duration). Sessions without these metadata fields still contribute to total reps, streaks, returns and personal bests.
