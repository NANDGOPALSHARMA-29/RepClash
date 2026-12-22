# The Rise of a Warrior

Run `npm run seed:campaign` from the server directory after configuring MongoDB.
Server startup also upserts the catalogue from `src/data/journey.json`. Edit the seed
source to keep story changes across restarts. It never replaces player records.

## Storage and progression

Chapter, level and challenge IDs start at 1 and follow story order. Each level
references its world and each challenge references its level. The ten worlds have
five levels each, each level has five challenges, and the last challenge in each
level is a boss. Only the final boss of each world awards a portrait.

The unique per-user progress document stores the number of completed challenges,
their targets, the current partial total, recovery, capacity, campaign XP and
cosmetics. Completion is a contiguous prefix. Challenge 0 is calibration.
The old 20-quest system has no corresponding verified attempt IDs. Those workouts
remain in history and can inform calibration, but earn no new journey clears.

- Use up to seven recent timed camera workouts over 42 days. With at least three,
  start at 80% of the median, rounded down and bounded between 1 and 20.
- Otherwise record up to three comfortable reps. Ending after one or two is valid.
- Goal percentages start at 50, 60, 70, 80 and 90 and rise by one percentage point
  per world. The next goal can increase by at most one rep. Three comfortable
  successes raise the baseline by one. Two difficult or partial sessions lower it.
- Saved sets accumulate only on the current challenge. The target is frozen once
  started. No extra reps carry over. All five challenges can be completed in
  one day. Only the level boss gates the next level until midnight IST. Calibration
  and partial sets never trigger a lock. Take breaks or rest days as needed.
  Rest never removes credit. Deleting workout history does not revoke awards.
- Four standard challenges at 10 XP, one boss at 20 XP and 25 level XP give 85 XP
  per level. Each world adds 100 XP. The final title adds 500 XP for a total of
  5,750 campaign XP. Campaign XP has no effect on league standings.

## API

All routes under `/api/campaign` require the existing auth cookie.

| Request | Result |
| --- | --- |
| GET /map | World metadata and the signed-in player's progress |
| GET /chapters | Ten world summaries |
| GET /chapters/:chapter/levels | Five nodes for a visible world |
| GET /levels/:level/challenges | Five challenges for an unlocked level |
| GET /progress or /next | Player state or next challenge preview |
| POST /start | Current challenge ID or 0 for calibration. Returns a single-use attempt |
| POST /complete | Attempt, duration, movement cycles and effort. Returns a workout receipt |
| POST /claim | Equip a cleared world by number, 0 to remove, 11 to claim the final title |

## Trust and retries

The browser runs the existing posture and push-up detector. The online campaign
save sends only the confirmed top, bottom and return angles and relative times,
plus duration, effort and the attempt ID. No video or raw landmarks are sent.
Server checks include authenticated ownership, current target, elapsed time,
posture, cycle order and cooldown. The server counts accepted cycles and rejects
manual totals. Browser evidence cannot independently attest to physical movement.

An attempt expires after one hour and a new start supersedes it. The conditional
progress update consumes the attempt and commits the reward and latest receipt
together. The history write uses a unique account/session key. A pending receipt is retried
on the next campaign read before another attempt can replace it. Acknowledged
receipts never reinsert workouts the user later deletes. Retry a failed save
from the summary before starting another attempt. Replaying the latest
receipt does not add XP. Solo and Ghost retain their existing offline sync.

## Tests

Run `npm run build` in the server directory and then `node --test campaign.test.cjs`.
Set `CAMPAIGN_TEST_URI` to a test MongoDB instance to enable the integration test.
It creates and removes its own randomly named database, runs authenticated API
checks for two users and simulates all 250 challenges while advancing recovery.
The client test in `client/tests/campaign.test.ts` exercises the camera evidence
collector alongside the existing pose and push-up tests.
