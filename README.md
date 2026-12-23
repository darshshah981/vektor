# VEKTOR · Your body, compiled.

**Hevy Labs 2026/27 · Best Insight**  
Start with a logged lift, compare the cost of the set with how the bar moved, then review a proposed change to the next session.

[Digital twin](docs/overview.png) · [Insight lab](docs/insights.png) · [Set telemetry](docs/telemetry.png)

## Run

Use Node 22+ and npm. Run `npm ci` on a fresh checkout, then `npm run dev`. Open [localhost:3000](http://localhost:3000). No credentials are needed for the 84-day demo. Run `npm test` for the engines and `npm run build` followed by `npm start` for production.

## Judge walkthrough

1. Play the 48-workout demo through week nine's axial overload. Return to day 84 and compare the six-week forks.
2. In **Insights**, inspect the two sleep groups, counts, and caveat. Draft the experiment. **All suggestions** opens the complete routine diff. Uncheck a change, merge in dry-run mode and roll back.
3. In **Telemetry**, switch Bench Press from set 1 to set 4. **Share** renders that set as a 1080 × 1350 PNG. Volume covers the exercise, readiness delta compares the workout day with the previous day.

## Connect Hevy

Register an app at [Hevy Developers](https://developers.hevy.com/apps) with workout and routine modification access. Copy `.env.example` to `.env.local`. Set `HEVY_CLIENT_ID`, `HEVY_CLIENT_SECRET`, `NEXT_PUBLIC_APP_URL` and an exact registered `HEVY_REDIRECT_URI` such as `http://localhost:3000/api/auth/hevy/callback`. Restart and select **Demo → Connect Hevy**. Use HTTPS for deployments. OAuth checks a state cookie and keeps the access token in an HTTP-only cookie. Reconnect after expiry. For private local development only, use `HEVY_PERSONAL_API_KEY` with `npm run dev` on a trusted machine.

Live sync covers the last 84 UTC days and current routines. A confirmed merge or rollback checks the remote snapshot before replacing the routine. Rollback restores the entire pre-commit routine. Up to 60 snapshots per mode stay in this browser's local storage. A confirmed image upload includes visible health metrics and follows the workout's visibility. Demo requests always dry-run.

## Apple Health

In Health, tap your profile and **Export All Health Data**. Drop the ZIP or extracted `export.xml` into the heart modal. Parsing stays in the tab. Only dates overlapping the timeline contribute. Sleep segments are summed by night, so overlapping sources can overcount.

For one-tap runs, create an iOS Shortcut named **VEKTOR Bridge** once. Use **Get Dictionary from Input** for the copied configuration. Read its `url` and `code`. Use **Find Health Samples** for the desired period, then **Get Contents of URL** to POST a JSON dictionary to that URL. Example payload with optional readings, epoch milliseconds, bpm, HRV in ms and sleep in hours:

```json
{"code":"PAIR_CODE","data":{"hrSamples":[{"time":1797699600000,"bpm":124}],"hrvDaily":{"2026-12-19":54},"sleepDaily":{"2026-12-19":7.2},"rhrDaily":{"2026-12-19":57}}}
```

Keep the receiving modal open. Copy the configuration and tap **Run iOS Shortcut** on iOS. Each payload replaces the imported readings for this tab. Pairing uses a private 15-minute code and a single-process memory store. The dashboard consumes the pending payload once. Use a shared expiring store before scaling to multiple instances.

## Phone capture

Select a receiving set in **Telemetry** and open the phone modal. Open its link on the same HTTPS deployment, or enter the code at `/capture`. A phone cannot reach your computer's localhost. Secure the phone at your waist, start still, grant motion permission and descend first. Finish to send the summary. **Simulate live set** replays eight squats through the same detector at 60 Hz. Captures replace the selected set's IMU readings in memory and leave logged reps intact.

## Reading the evidence

- The twin uses exponentially decaying training impulses with 42-day fitness, 7-day systemic fatigue and 3-day local fatigue constants. Readiness also reflects sleep and HRV. Muscle assignments on live exercise names are heuristic. Forecast bands expand with recent variability and horizon.
- Epley estimates are smoothed with 45% weight on the newest session. A change below 1.5% in absolute value over four observations flags a plateau.
- Watch samples join by time. Missing set timestamps use estimated windows from workout duration and reps. Phone velocity integrates filtered acceleration along the inferred movement axis. Auto-RIR and wobble are estimates sensitive to mounting and device sampling.
- Findings compare group means within one athlete. Confidence ranks group size and separation relative to estimated standard error. Repeated sets are dependent. Neither the badges nor forecast bands establish causal effects or calibrated probabilities.
