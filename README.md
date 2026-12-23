# REP-CLASH

**Count. Compete. Conquer.**

Camera-based push-up counter and fitness tracker built with React 19, TypeScript, Tailwind CSS v4, MediaPipe Pose Landmarker, IndexedDB, PWA (`vite-plugin-pwa`), Express 5, and MongoDB Atlas.

All pose detection runs locally on the device. Video frames are never uploaded.

## Features

- **Activity feed** — Open Home → Activity feed for your own milestones and those of players you follow. Followers can see badge unlocks, personal records, campaign milestones and comments. Each player can leave one changeable reaction and separate kudos. Comment authors and the player featured in the post can remove comments.
- The feed uses MongoDB 5.0+ window functions to compute records from saved workouts. Campaign milestones appear for level clears recorded after this update. Existing sessions lack a reliable completion marker.

- **Authentication:** Register, login, logout, and persistent sessions via HTTP-only JWT cookies.
- **Side-View Push-Up Counter:** MediaPipe Pose Landmarker (`~90°` side view), EMA-smoothed elbow & body alignment angles, strict `WAITING_FOR_UP → UP → DOWN → REP_COMPLETED → UP` state machine, and zero-scroll mobile workout UI.
- **Workout Session Flow:** Live timer, Start / Pause / Resume / End / Reset controls, and session summary with total reps, duration, and average RPM.
- **Offline-First & PWA:** Installable web app with service worker shell caching (`NetworkOnly` for `/api/`), immediate IndexedDB storage, idempotent auto-sync via `clientSessionId`, and live sync status.
- **Dashboard & History:** Real MongoDB aggregation for daily/lifetime totals, 7-day activity chart, streak calculation, date picker filter, grouped daily totals, and session deletion.

## Setup

### 1. Environment Variables

Copy the example files and fill in your credentials:

- `server/.env` (from `server/.env.example`):
  ```env
  PORT=5000
  NODE_ENV=development
  MONGODB_URI=mongodb+srv://<user>:<password>@<cluster>.mongodb.net/rep-clash
  JWT_SECRET=<random-string-at-least-16-chars>
  JWT_EXPIRES_IN=7d
  CLIENT_ORIGIN=http://localhost:5173
  COOKIE_SECURE=false
  ```
- `client/.env` (optional, from `client/.env.example`):
  ```env
  VITE_API_URL=http://localhost:5000/api
  ```

### 2. Run Locally

```bash
# Backend API
npm --prefix server run dev

# Frontend Vite app (http://localhost:5173)
npm --prefix client run dev
```

*(On Windows PowerShell if script execution is restricted, use `npm.cmd`.)*

### 3. Production Build

```bash
npm --prefix server run build
npm --prefix server start

npm --prefix client run build
npm --prefix client run lint
```

## API Routes

- `GET /api/health` — Server and MongoDB status.
- `POST /api/auth/register` · `POST /api/auth/login` · `POST /api/auth/logout` · `GET /api/auth/me`
- `POST /api/workouts` · `GET /api/workouts` · `GET /api/workouts/stats` · `GET /api/workouts/:id` · `DELETE /api/workouts/:id`

## Calibration

All push-up detection thresholds live in `client/src/lib/pushUpConfig.ts` (`upAngleMin`, `downAngleMax`, `bodyAlignmentMin`, `bodyAlignmentWarnMin`, `minLandmarkVisibility`, `emaAlpha`, `confirmFrames`, `repCooldownMs`).

## Deployment Notes

- Serve the frontend over **HTTPS** (required for device camera access and PWA installation outside `localhost`).
- Set `NODE_ENV=production`, `COOKIE_SECURE=true`, and `CLIENT_ORIGIN=https://<your-frontend-domain>` on the backend.
- Use a private JWT_SECRET and set VITE_API_URL to the public HTTPS API including /api, or serve /api on the frontend origin.
- Run one long-lived Node backend per database. Stop the old process before starting the next. Startup voids unfinished battles.
- Forward WebSocket upgrades for /api/socket.io/ to that process. Confirm both authenticated clients connect through the public proxy, then complete the [combat device checks](docs/combat.md).
- Keep local test commands and development dependencies out of the production service. Serve client/dist and run npm --prefix server start after building.
