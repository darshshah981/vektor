# VEKTOR — Build Specification (Hevy Labs 2026/2027)

**Tagline:** *Your body, compiled. 3-Layer Human Telemetry OS for Hevy.*  
**Target Main Category:** **Best Insight** (also designed to contend for **Staff Favorite** and **Community Choice**).  
**Core Thesis:** Most Hevy apps are read-only dashboards or chatbots. **VEKTOR** fuses **3 telemetry layers** into a closed-loop operating system that actually writes back to Hevy with full safety and rollback:
1. **External Load** — Hevy API (`/v1/workouts`, `/v1/workouts/events`, `/v1/routines`, `/v1/routine_folders`, `/v1/exercise_templates`, `/v1/exercise_history`, `POST /v1/workouts/{id}/images`)
2. **Internal Cost** — Apple Health (HR per set/rest, HRV, resting HR, sleep stages, respiratory rate) via **client-side `export.xml`/`.zip` drop-zone** + **1-tap iOS Shortcut pairing payload** + toggleable demo overlay
3. **Mechanical Quality** — Accelerometer + Gyroscope IMU (rep velocity, velocity loss `%VL`, eccentric/pause/concentric tempo, gyro tilt/wobble, auto-RIR) via **zero-install `/capture` mobile web route** using `DeviceMotionEvent` (~60 Hz) + replayable demo IMU stream

---

## Visual Aesthetic & Craft Bar
- **Dark Precision Motorsport Telemetry UI** (F1 pit wall × Strava Pro × Linear):
  - Deep obsidian canvas (`#07090D`), crisp translucent carbon surfaces (`#0E1219` / `#131923`), hairline borders (`rgba(255,255,255,0.08)`).
  - Disciplined semantic accents:
    - Signal Lime (`#B8FF47`) — peak readiness, optimal adaptation, PR velocity
    - Electric Cyan (`#38BDF8`) — external load / Hevy data / HR recovery
    - Amber Pulse (`#FBBF24`) — caution, moderate fatigue, medium confidence
    - Crimson Load (`#F43F5E`) — systemic fatigue debt, velocity grinder, sleep penalty
  - Tabular numerals (`font-variant-numeric: tabular-nums`) everywhere.
  - Bespoke **inline SVG / HTML Canvas** data visualizations (zero bloated chart wrappers that break SSR).
  - Responsive desktop-first pit wall + slick mobile layout for `/capture`.
  - Every chart and card should look museum-grade in the **3 Hevy Labs submission screenshots**.

---

## Required Architecture & Routes

### 1. Core Data & Telemetry Engine (`src/lib/`)
- `src/lib/types.ts` — Clean TypeScript types for Hevy workouts/routines, Apple Health records (`hrSamples`, `hrvDaily`, `rhrDaily`, `sleepDaily`), IMU rep telemetry (`RepSample`, `SetImuSummary`), Digital Twin state, Causal Insights (with explicit `confidence`, `sampleSize`, `limitations`, `actionable`), and Git-style Routine PRs (`RoutinePullRequest`, `RoutineDiffLine`, `CommitSnapshot`).
- `src/lib/demo-data.ts` — Rich, realistic, deterministic **12-week multi-layer synthetic lifting dataset** (~48 workouts across Push/Pull/Legs/Upper routines, 18 muscle groups, realistic progressive overload + 1 stalled bench plateau + 1 high-fatigue axial week + paired Apple Watch HR/HRV/sleep streams + paired rep-velocity/tempo/wobble IMU traces). This guarantees **10-second jaw-drop demo mode** for any judge before/without logging in.
- `src/lib/telemetry-engine.ts` — Real mathematical engine:
  - **Banister Impulse-Response (Fitness vs. Fatigue) model** computing daily `fitness`, `fatigue`, `form/readiness` per muscle group and systemically over the full timeline (so the **time-scrubber** genuinely recomputes every day).
  - **Bayesian/smoothed e1RM trajectory** (Epley + rolling trend + plateau detection).
  - **Timestamp-join fusion**: maps Apple Watch HR samples onto exact Hevy set & rest windows (peak HR, mean HR, HR recovery bpm drop in rest).
  - **IMU rep metrics**: velocity loss `%VL = (v_first - v_last) / v_first`, tempo breakdown (`eccentric / pause / concentric`), gyro wobble index, and **Auto-RIR** fusing `%VL` + HR recovery + e1RM trend.
  - **Honest Causal Insight Engine**: runs real correlation / stratified comparison across the loaded dataset (e.g., sleep < 6h & low HRV vs. e1RM performance, axial fatigue clustering, rest duration vs. HR recovery, velocity loss vs. progression). **Crucial for Best Insight rubric:** EVERY insight explicitly prints `sampleSize (n)`, `confidence ("high" | "medium" | "low")`, `effectSize`, and a candid `limitation` ("what the data cannot prove").
  - **What-If Multiverse Simulator**: projects the next 6 weeks under 3 selectable forks (`Current Plan`, `Deload + Recovery Pivot`, `Upper/Lower 4x Frequency Shift`) with expanding uncertainty bands.
  - **Git-Style Routine PR Compiler**: compares plan vs. actual + twin readiness + velocity loss + sleep penalty to generate reviewable routine diffs (`PUT /v1/routines/{id}` payload shape), complete with per-change accept/reject toggles and rollback snapshot objects.
- `src/lib/apple-health.ts` — Client-side Apple Health `export.xml` parser (streaming/chunked safe, extracts HeartRate, HeartRateVariabilitySDNN, RestingHeartRate, SleepAnalysis, ActiveEnergyBurned) with privacy-first local browser processing (never uploads raw health archives).
- `src/lib/hevy.ts` — Clean Hevy REST API v1 client (`https://api.hevyapp.com/v1`) supporting OAuth bearer token OR `api-key` header for local testing, plus typed helpers for workouts, routines, workout events, and image upload (`POST /v1/workouts/{id}/images`).
- `src/lib/imu.ts` — Pure TypeScript signal processor for `DeviceMotionEvent` accelerometer + gyroscope streams: gravity removal / high-pass filtering, rep phase detection, peak/mean concentric acceleration-to-velocity estimation, velocity loss `%VL`, and rotational wobble RMS.
- `src/lib/telemetry-card.ts` — HTML5 Canvas generator that renders a crisp **1080×1350 F1-style dual-telemetry debrief card PNG** (exercise headline, tonnage, PR velocity bar chart, overlaid HR trace, readiness delta, VEKTOR badge) for download or direct upload to Hevy via `POST /v1/workouts/{id}/images`.

### 2. API Routes (`src/app/api/`)
- `GET /api/auth/hevy` — Initiates Hevy OAuth (`https://hevy.com/oauth/authorize`) with CSRF `state` cookie (gracefully explains missing `HEVY_CLIENT_ID` when running in demo mode).
- `GET /api/auth/hevy/callback` — Exchanges OAuth `code` for access token (with secure httpOnly cookie storage) and redirects back to `/`.
- `GET /api/hevy/sync` — Fetches workouts/routines (or returns clear status when unauthenticated / demo mode).
- `POST /api/hevy/apply-pr` — Applies an approved routine diff via `PUT /v1/routines/{id}` (returns a simulated dry-run receipt in demo mode, or executes real Hevy API update when authenticated).
- `POST /api/hevy/upload-card` — Uploads a generated telemetry card PNG to `POST /v1/workouts/{id}/images` (graceful dry-run receipt in demo mode).
- `POST /api/health/shortcut` & `GET /api/health/shortcut` — Short-lived in-memory pairing-code store so the 1-tap iOS Shortcut bridge can POST Apple Health JSON directly into a browser session.
- `POST /api/imu/session` & `GET /api/imu/session` — Short-lived in-memory pairing-code store so `/capture` on a user's phone can stream live set IMU summaries straight back to the desktop dashboard.

### 3. Pages & Interactive UI (`src/app/` & `src/components/`)
- `/` — **VEKTOR Pit Wall (Main App Shell)**:
  - **Top Telemetry Bar**: Brand mark (`VEKTOR`), active data-layer pills (`HEVY`, `APPLE HEALTH`, `IMU`), live mode switcher (`Demo 12-Week Twin` vs. `Connect Hevy OAuth`), quick buttons for **Phone IMU Capture** (opens QR/link modal to `/capture`), **Apple Health Bridge** (modal with `export.xml` drop-zone + 1-tap iOS Shortcut pairing code), and **Feed Card Export**.
  - **Hero Strip**: **Systemic Readiness Gauge**, **Fitness / Fatigue / Form** spark-metrics, **3-Layer Sync Status**, and **Active Plateau / Action Alert**.
  - **Tab / Section Navigation** (snappy, zero full-page reload):
    1. **Digital Twin & Time Machine** (`Overview`):
       - Interactive **Anterior / Posterior SVG Anatomical Body Map** (18 muscle groups shaded live by readiness vs. fatigue!)
       - Full 84-day **Time Scrubber** (Play/Pause + slider) — scrubs through the entire lifting history and animates the body map, Fitness/Fatigue curves, and daily insight readout in real time!
       - **Banister Fitness / Fatigue / Readiness Curve** (interactive SVG with hover tooltip + scrub marker)
       - **What-If Multiverse Simulator** (3 fork buttons projecting next 6 weeks with shaded confidence bands)
    2. **Causal Insight Lab** (`Insights` — *Best Insight centerpiece!*):
       - Ranked, **honest N=1 findings** fusing Hevy + Apple Health + IMU.
       - Every finding shows: Claim, Effect Size, Visual mini-chart, `n` sample size, Confidence Badge (`High` / `Medium` / `Low`), **Explicit Data Limitation**, and **1-Click "Draft Routine PR"** action.
       - Interactive **Filter by Layer** (`All`, `Hevy Load`, `Apple Watch`, `IMU Velocity`).
    3. **Set-Level 3-Layer Explorer** (`Telemetry`):
       - Pick any recent workout & exercise → displays **Rep-by-Rep Velocity Loss bar chart** overlaid with **Per-Set Apple Watch Heart Rate curve** and **Rest Recovery bpm drop**.
       - Tempo strip (`Ecc / Pause / Conc`) + Gyro Wobble stability meter + **Auto-RIR vs. Logged RPE** comparison.
    4. **Git-Style Routine PRs** (`Compiler`):
       - Visual branch header (`main` ← `vektor/deload-and-rest-fix`).
       - Line-by-line **code-style routine diff** (old weight/reps/sets/rest → new proposed values) with **per-line approve/reject checkboxes**, plain-English rationale, confidence badge, and **Merge to Hevy** button (dry-run simulated in Demo Mode, real `PUT /v1/routines/{id}` when connected).
       - **Commit History & One-Click Rollback** log persisted in `localStorage`.
    5. **Telemetry Feed Card Studio** (`Share`):
       - Live preview of the generated **1080×1350 F1-style PNG debrief card** drawn on HTML5 Canvas from real workout + HR + velocity data.
       - **Download PNG** button + **Attach to Hevy Workout** button (`POST /v1/workouts/{id}/images`).
- `/capture` — **Zero-Install Mobile IMU Sensor Mode** (`src/app/capture/page.tsx`):
  - Clean, thumb-friendly dark mobile UI designed for iPhone Safari / Android Chrome.
  - Requests `DeviceMotionEvent.requestPermission()` on iOS when user taps **Start Live Sensor**.
  - Live **60 Hz Accel + Gyro oscilloscope canvas** showing X/Y/Z acceleration + rotational rate.
  - Real-time rep counter, phase indicator (`ECCENTRIC` / `PAUSE` / `CONCENTRIC`), live velocity loss `%VL` bar, and wobble warning.
  - **Built-in "Simulate Live Set" mode** so judges on desktop (with no phone/accelerometer) can watch the exact real-time 60 Hz sensor pipeline animate and analyze a real squat set!
  - Optional pairing code field to push completed set summary straight back to the desktop dashboard (`/api/imu/session`).

---

## Acceptance Criteria
1. `npm install` and `npm run build` succeed cleanly with zero TypeScript errors and zero Next.js build errors.
2. Zero external API keys required to experience the complete, rich, interactive app on first load (**Demo 12-Week Twin** loads immediately).
3. All Hevy API integrations (OAuth, sync, routine PR merge, workout image upload) are cleanly wired and real, with honest demo/dry-run messaging when not authenticated.
4. No broken images, no console errors, no empty placeholder "TODO" tabs.
5. Update `README.md` with clear setup, Hevy OAuth steps, Apple Health bridge notes, `/capture` mobile IMU usage, and category positioning.
