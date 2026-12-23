import type { Dataset, Routine, Workout, Health, RepSample } from "./types";
import { summarize } from "./imu";
export const blank = (): Health => ({
  hrSamples: [],
  hrvDaily: {},
  sleepDaily: {},
  rhrDaily: {},
  energyDaily: {},
  respDaily: {},
  stages: {},
});
export const iso = (t: number) => new Date(t).toISOString().slice(0, 10);
export const day = 86400000;
const lifts: [string, number, number, number[]][] = [
  ["Bench Press", 85, 8, [0, 5, 1]],
  ["Incline Dumbbell Press", 32, 10, [0, 1, 5]],
  ["Lateral Raise", 12, 12, [2]],
  ["Triceps Pushdown", 30, 12, [5]],
  ["Deadlift", 145, 5, [10, 13, 16, 7]],
  ["Lat Pulldown", 68, 10, [9, 4]],
  ["Cable Row", 65, 10, [8, 3, 9]],
  ["Hammer Curl", 18, 12, [4, 6]],
  ["Back Squat", 115, 8, [14, 13, 15, 10]],
  ["Romanian Deadlift", 95, 8, [16, 13, 10]],
  ["Standing Calf Raise", 90, 12, [17]],
  ["Cable Crunch", 42, 12, [11, 12]],
  ["Overhead Press", 52.5, 8, [1, 2, 5]],
  ["Barbell Row", 72.5, 8, [8, 9, 3, 6]],
  ["Dumbbell Fly", 20, 12, [0]],
  ["Face Pull", 32, 12, [3, 7]],
];
export function demo(): Dataset {
  let seed = 210;
  const rand = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
  const routines: Routine[] = ["Push", "Pull", "Legs", "Upper"].map(
    (title, i) => ({
      title,
      id: "r" + i,
      exercises: lifts
        .slice(i * 4, i * 4 + 4)
        .map(([title, weight_kg, reps, groups], j) => ({
          title,
          groups,
          exercise_template_id: title,
          rest_seconds: j ? 90 : 120,
          sets: Array.from({ length: j ? 3 : 4 }, () => ({
            weight_kg,
            reps,
            type: "normal",
          })),
        })),
    }),
  );
  const health = blank(),
    workouts: Workout[] = [];
  const start = Date.UTC(2026, 8, 28);
  for (let i = 0; i < 84; i++) {
    const date = iso(start + i * day),
      week = Math.floor(i / 7),
      heavy = week === 8,
      bad = heavy || i % 13 === 1 || i % 17 === 3;
    health.sleepDaily[date] = bad ? 5 + rand() : 6.8 + rand() * 1.7;
    health.hrvDaily[date] = Math.round(
      bad ? 34 + rand() * 9 : 53 + rand() * 22,
    );
    health.rhrDaily[date] = Math.round(51 + rand() * 5 + (bad ? 7 : 0));
    health.respDaily[date] = 14 + rand() * 2;
    health.stages[date] = {
      Deep: 1.2,
      REM: 1.6,
      Core: health.sleepDaily[date] - 2.8,
    };
    const p = [0, 1, 3, 5].indexOf(i % 7);
    if (p < 0) continue;
    const r = routines[[1, 2, 3, 0][p]],
      w: Workout = {
        ...structuredClone(r),
        routine_id: r.id,
        id: "w" + i,
        start_time: date + "T17:00:00Z",
        end_time: "",
      };
    let t = Date.parse(w.start_time);
    for (const [j, e] of w.exercises.entries()) {
      const bench = e.title === "Bench Press",
        axial = heavy && e.groups!.includes(10);
      if (axial) e.sets.push({ ...e.sets[0] }, { ...e.sets[0] });
      for (const [k, set] of e.sets.entries()) {
        const grind = bench && week >= 6;
        set.weight_kg =
          Math.round(
            set.weight_kg! *
              (bench ? 0.86 + Math.min(6, week) * 0.023 : 0.82 + week * 0.016) *
              (bad && !grind ? 0.94 : 1) *
              2,
          ) / 2;
        set.reps =
          set.reps! - (bad && !grind ? 1 : 0) - (k > 1 && rand() < 0.4 ? 1 : 0);
        set.rpe = Math.min(10, 7 + k * 0.5 + Number(bad || grind));
        const loss =
          0.1 + k * 0.053 + rand() * 0.09 + (bad || grind ? 0.16 : 0);
        const reps: RepSample[] = Array.from({ length: set.reps }, (_, a) => {
          const f = a / (set.reps! - 1),
            velocity = (0.76 - 0.035 * k) * (1 - loss * f + rand() * 0.035);
          return {
            velocity,
            peak: velocity * 1.56,
            ecc: 1.7 + rand() * 0.6,
            pause: 0.2 + rand() * 0.3,
            conc: 0.52 / velocity,
            wobble: 3 + f * loss * 25 + rand() * 2,
          };
        });
        set.imu = summarize(reps);
        set.start = t;
        set.end =
          t +
          Math.round(
            reps.reduce((s, x) => s + x.ecc + x.pause + x.conc, 0) * 1000,
          );
        const rest = 60 + Math.round(rand() * 105);
        set.restEnd = set.end + rest * 1000;
        const peak = 149 + k * 4 - j * 3 + (bad ? 9 : 0);
        for (; t < set.restEnd; t += 3000) {
          const f = (t - set.start) / (set.end - set.start);
          health.hrSamples.push({
            time: t,
            bpm: Math.round(
              peak -
                (f <= 1
                  ? 42 * (1 - f) ** 1.6
                  : 52 * (1 - Math.exp(-(t - set.end) / 86000))) +
                rand() * 4,
            ),
          });
        }
      }
      t += 90000;
    }
    w.end_time = new Date(t).toISOString();
    workouts.push(w);
  }
  return {
    workouts,
    routines,
    health,
    end: iso(start + 83 * day),
    live: false,
  };
}
