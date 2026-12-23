import { test } from "node:test";
import assert from "node:assert/strict";
import { zipSync, strToU8 } from "fflate";
import { demo } from "../src/lib/demo-data";
import {
  timeline,
  trajectory,
  compile,
  apply,
  join,
  findings,
  forecast,
} from "../src/lib/telemetry-engine";
import { simulate, Sensor, summarize } from "../src/lib/imu";
import { parseHealth } from "../src/lib/apple-health";
const d = demo(),
  days = timeline(d);
test("84 day twin, 48 sessions, plateau and stratified evidence", () => {
  assert.equal(days.length, 84);
  assert.equal(days.flatMap((t) => t.sessions).length, 48);
  assert.ok(
    days.every(
      (t) => t.local.length === 18 && t.readiness >= 0 && t.readiness <= 100,
    ),
  );
  assert.ok(trajectory(d.workouts, "Bench Press").plateau);
  const results = findings(d.workouts, d.health);
  assert.equal(results.length, 4);
  for (const idea of results) {
    const routine = d.routines.find((r) =>
      r.exercises.some((e) => e.exercise_template_id === idea.target),
    )!;
    const pr = compile(routine, d.workouts, days.at(-1)!, d.health, idea);
    assert.equal(pr.lines.length, 1, idea.claim);
    assert.equal(
      pr.lines[0].field,
      ({ load: "weight_kg", rest: "rest_seconds", volume: "sets" } as const)[
        idea.kind
      ],
    );
  }
  for (const i of results)
    assert.equal(
      i.sampleSize,
      i.groups.reduce((n, g) => n + g[1].length, 0),
    );
  assert.equal(
    join(
      {
        type: "normal",
        weight_kg: 80,
        reps: 5,
        start: 10,
        end: 20,
        restEnd: 40,
      },
      {
        ...d.health,
        hrSamples: [9, 10, 20, 30, 40].map((time, i) => ({
          time,
          bpm: [180, 139, 150, 120, 110][i],
        })),
      },
    ).drop,
    30,
  );
});
test("forecasts expand and diverge, applying one line leaves original intact", () => {
  const forks = [0, 1, 2].map((i) => forecast(days, i));
  assert.ok(forks.every((f) => f.length === 42 && f.at(-1)!.band > f[0].band));
  assert.equal(new Set(forks.map((f) => f.at(-1)!.readiness)).size, 3);
  const r = d.routines[0],
    source = structuredClone(r),
    pr = compile(r, d.workouts, days.at(-1)!, d.health);
  const next = apply(r, [pr.lines.find((l) => l.field === "rest_seconds")!]);
  assert.deepEqual(r, source);
  assert.equal(next.exercises[0].rest_seconds, 150);
  assert.deepEqual(next.exercises[0].sets, r.exercises[0].sets);
});
test("60 Hz replay runs the same phase detector as the phone", () => {
  const s = new Sensor();
  for (let n = 0; n < 1680; n++) s.push(simulate(n / 60));
  const result = summarize(s.reps);
  assert.equal(result.reps.length, 8);
  assert.ok(result.loss > 20 && result.loss < 35);
  assert.ok(
    result.reps.every((r) => r.ecc > 1 && r.conc > 0.5 && r.peak > r.velocity),
  );
});
test("chunked Apple XML and nested ZIP agree on timestamps and sleep", async () => {
  const xml =
    "<HealthData>" +
    " ".repeat(65500) +
    '<Record type="HKQuantityTypeIdentifierHeartRate" startDate="2026-12-19 12:00:00 -0500" value="103"/><Record type="HKCategoryTypeIdentifierSleepAnalysis" startDate="2026-12-18 22:00:00 -0500" endDate="2026-12-19 05:00:00 -0500" value="HKCategoryValueSleepAnalysisAsleepCore"/></HealthData>';
  const zip = zipSync({ "apple_health_export/export.xml": strToU8(xml) });
  const raw = await parseHealth(new File([xml], "export.xml"));
  assert.deepEqual(
    await parseHealth(new File([new Uint8Array(zip)], "export.zip")),
    raw,
  );
  assert.equal(raw.hrSamples[0].time, Date.parse("2026-12-19T17:00Z"));
  assert.equal(raw.sleepDaily["2026-12-19"], 7);
});
