# Daily mission schedules

The first API startup inserts rotation-v1 into MongoDB collection missionschedules. Day one preserves the previous missions. The next IST midnight advances the rotation. All accounts use the same three missions per date. The default cycle has 30 distinct combinations from 16 tasks. It repeats indefinitely. The separate Early Bird bonus uses IST and does not affect daily clears.

To change future missions, insert a new schedule document with a new string _id and a unique future start date in YYYY-MM-DD format. Copy the tasks and cycle from the current version and edit them before insertion. Do not edit or remove schedules that have started. The latest version effective on a workout's IST completion date determines its XP, Clean Sweep and league scoring. Earlier dates retain the original targets.

Each task has a unique key, name, goal, metric, positive integer target and positive integer xp. Supported metrics are reps (daily total), sets (sessions with reps) and best (largest session). Each cycle row contains three distinct keys in display order. Validate using planSchema in src/services/missions.ts before publication. Changes are read on the next stats request. Offline clients use the last loaded schedule and refresh on reconnect.

Run npm run build and node --test missions.test.cjs from server. Enable disposable MongoDB tests as described in ACHIEVEMENTS.md.
