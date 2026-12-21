# Weekly leagues

Run the API against MongoDB 5.0 or newer with aggregation window functions enabled. On startup the server seeds missing reward definitions and creates the season result indexes. The first run opens the current IST week. There is no retrospective processing of seasons before installation.

## Scoring

Monday 00:00 IST starts a seven-day window. Both completion and upload must occur before its end. Workouts need a positive count, a camera flag, positive active duration within elapsed time, at most three reps per second and a completion timestamp no more than one minute ahead of server receipt. Late offline uploads still count for personal progress. Physical movement is detected on the device and is not independently attested.

Each IST day contributes 10 LP for participating, 5 for each of the three rotating daily missions in MISSIONS.md and 10 for at least one full Ghost win against the saved personal best at race start. These categories cap at 35 LP a day. The morning badge quest is separate. Reps have no further effect. A Ghost target must match the account’s prior record in reps and duration. Sync offline races in completion order.

## Season settlement

Each account starts in Bronze. The most recent finished season determines the next tier, including after weeks off. Ranks are calculated within each tier by LP. Ties share rank and skip the next positions. The promotion threshold rounds 20% of the field up, requires two competitors and at least three days of activity. Demotion applies to the last 10% rounded up in fields of at least five. Ties across the promotion cutoff qualify if eligible. Ties across the demotion cutoff stay. Tier movement is limited to one step.

A ranked finish grants the permanent badge, frame and title for the tier played. Repeat finishes retain the original unlock. Results are unique by user and week. The season clock is checked on API startup, every minute and before reading the board. One worker takes a renewable lease and writes batches of up to 500. After interruption, the next worker can replay existing batches with upserts. The active week advances only after all batches complete. Unfinished weeks are processed oldest first.

GET /api/workouts/leaderboard returns the signed-in player’s tier by default. Supply tier=0 through tier=5 for other divisions. Public rows use the signup name and exclude account IDs and email fields.

Run npm run build in server, then node --test leaderboard.test.cjs. For the optional disposable database test, follow the environment setup in ACHIEVEMENTS.md.
