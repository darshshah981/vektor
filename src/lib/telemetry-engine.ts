import { day, iso } from "./demo-data";
import type {
  State,
  Twin,
  Workout,
  Exercise,
  LiftSet,
  Dataset,
  Health,
  Insight,
  Routine,
  RoutinePullRequest,
  RoutineDiffLine,
} from "./types";
import { muscles } from "./types";
export const mean = (a: number[]) =>
  a.reduce((s, v) => s + v, 0) / (a.length || 1);
export const clamp = (x: number) => Math.min(100, Math.max(0, x));
export const dateOf = (w: Workout) => iso(Date.parse(w.start_time));
export const volume = (e: Exercise) =>
  e.sets.reduce((s, x) => s + (x.weight_kg || 0) * (x.reps || 0), 0);
export function targets(e: Exercise) {
  if (e.groups) return e.groups;
  return (
    (
      [
        [/bench|chest|push up/i, [0, 1, 5]],
        [/squat|leg press|lunge/i, [14, 13, 15]],
        [/deadlift|good morning/i, [10, 16, 13]],
        [/pull up|pulldown|chin up/i, [9, 4]],
        [/row|face pull/i, [8, 3, 9]],
        [/leg curl/i, [16]],
        [/curl/i, [4, 6]],
        [/tricep|pushdown|dip/i, [5]],
        [/shoulder|overhead|lateral/i, [1, 2]],
        [/calf/i, [17]],
        [/crunch|plank/i, [11, 12]],
        [/hip thrust/i, [13]],
        [/shrug/i, [7]],
        [/leg extension/i, [14]],
      ] as [RegExp, number[]][]
    ).find(([r]) => r.test(e.title))?.[1] || []
  );
}
const initial = (): State => ({
  fitness: 30,
  fatigue: 24,
  form: 6,
  readiness: 76,
});
function advance(prev: State, load: number, penalty = 0, local = false) {
  const fitness = prev.fitness * Math.exp(-1 / 42) + load * 0.061;
  const fatigue =
    prev.fatigue * Math.exp(-1 / (local ? 3 : 7)) +
    load * (local ? 0.94 : 0.29);
  const form = fitness - fatigue;
  return {
    fitness,
    fatigue,
    form,
    readiness: clamp((local ? 82 : 68) + form * (local ? 1 : 1.25) - penalty),
  };
}
export function timeline(d: Dataset) {
  const out: Twin[] = [];
  for (let i = 0; i < 84; i++) {
    const date = iso(Date.parse(d.end) - (83 - i) * day),
      sessions = d.workouts.filter((w) => dateOf(w) === date);
    let load = 0;
    const loads = muscles.map(() => 0);
    for (const e of sessions.flatMap((w) => w.exercises)) {
      const impulse = e.sets.reduce(
        (s, x) =>
          s +
          (x.type === "warmup" ? 0.7 : 2.55) *
            ((x.rpe || 8) / 8) ** 2 *
            (1 + (x.weight_kg || 0) / 260) *
            (1 + (x.imu?.loss || 0) / 200),
        0,
      );
      load += impulse;
      targets(e).forEach((g, j) => (loads[g] += impulse * (j ? 1.15 : 2.55)));
    }
    const h = d.health,
      penalty =
        Math.max(0, 7 - (h.sleepDaily[date] ?? 7)) * 6 +
        Math.max(0, 48 - (h.hrvDaily[date] ?? 48)) * 0.35;
    const prev = out[i - 1];
    out.push({
      date,
      sessions,
      load,
      ...advance(prev || initial(), load, penalty),
      local: loads.map((x, j) =>
        advance(prev?.local[j] || initial(), x, penalty, true),
      ),
    });
  }
  return out;
}
export const forks = ["Current plan", "Deload + recovery", "Upper / Lower 4×"];
export function forecast(history: Twin[], fork: number) {
  const recent = history.slice(-28),
    avg = mean(recent.map((x) => x.load));
  let state: State = history[history.length - 1];
  const noise = Math.sqrt(
    mean(
      recent.map(
        (x) => (x.readiness - mean(recent.map((y) => y.readiness))) ** 2,
      ),
    ),
  );
  return Array.from({ length: 42 }, (_, i) => {
    const cycle = recent.slice(-7)[i % Math.min(7, recent.length)].load;
    state = advance(
      state,
      fork === 2
        ? [0, 1, 3, 4].includes(i % 7)
          ? avg * 1.75
          : 0
        : cycle * (fork === 1 ? (i < 7 ? 0.42 : 0.88) : 1 + i * 0.002),
    );
    return { ...state, band: Math.max(4, noise) * Math.sqrt((i + 1) / 14) };
  });
}
export const maxLift = (e: Exercise) =>
  Math.max(
    0,
    ...e.sets.map((s) => (s.weight_kg || 0) * (1 + (s.reps || 0) / 30)),
  );
export function trajectory(ws: Workout[], id: string) {
  let estimate = 0;
  const values = ws
    .flatMap((w) =>
      w.exercises.filter((e) => e.exercise_template_id === id).map(maxLift),
    )
    .filter(Boolean)
    .map((v) => (estimate = estimate ? 0.55 * estimate + 0.45 * v : v));
  const recent = values.slice(-4),
    trend = recent.length ? 100 * (recent.at(-1)! / recent[0] - 1) : 0;
  return {
    values,
    trend,
    plateau: recent.length === 4 && Math.abs(trend) < 1.5,
  };
}
export function join(s: LiftSet, h: Health) {
  const samples = h.hrSamples;
  let lo = 0,
    hi = samples.length;
  while (lo < hi) {
    const mid = (lo + hi) >> 1;
    if (samples[mid].time < (s.start ?? Infinity)) lo = mid + 1;
    else hi = mid;
  }
  const trace: number[] = [],
    rest: number[] = [];
  for (
    let i = lo;
    i < samples.length && samples[i].time < (s.restEnd ?? s.end ?? 0);
    i++
  )
    (samples[i].time <= s.end! ? trace : rest).push(samples[i].bpm);
  const peak = trace.length ? Math.max(...trace) : null;
  return {
    trace,
    rest,
    peak,
    avg: trace.length ? mean(trace) : null,
    drop: peak && rest.length ? peak - rest.at(-1)! : null,
  };
}
export function rir(s: LiftSet, h: Health, trend: number) {
  return s.imu
    ? Math.max(
        0,
        Math.min(
          6,
          4.8 -
            s.imu.loss * 0.105 +
            ((join(s, h).drop ?? 30) - 30) * 0.025 +
            trend * 0.045,
        ),
      )
    : null;
}
export function findings(ws: Workout[], h: Health) {
  const out: Insight[] = [];
  function compare(
    layer: string,
    claim: string,
    unit: string,
    rows: [boolean, number][],
    labels: string[],
    limitations: string,
    actionable: string,
    target: string,
    kind: Insight["kind"],
  ) {
    const groups: [string, number[]][] = labels.map((l, i) => [
      l,
      rows.filter((r) => r[0] === (i === 0)).map((r) => r[1]),
    ]);
    const [a, b] = groups.map((g) => g[1]),
      n = Math.min(a.length, b.length);
    if (!n) return;
    const effectSize = mean(a) - mean(b);
    const se = Math.sqrt(
      [a, b].reduce((s, v) => {
        const center = mean(v);
        return (
          s + mean(v.map((x) => (x - center) ** 2)) / Math.max(1, v.length - 1)
        );
      }, 0),
    );
    const z = Math.abs(effectSize) / (se || 0.001);
    out.push({
      layer,
      claim,
      unit,
      groups,
      effectSize,
      sampleSize: rows.length,
      confidence:
        n >= 20 && z > 3 ? "High" : n >= 5 && z > 1.6 ? "Medium" : "Low",
      limitations,
      actionable,
      target,
      kind,
    });
  }
  const sleep: [boolean, number][] = [],
    rests: [boolean, number][] = [],
    speed: [boolean, number][] = [],
    axial: [boolean, number][] = [];
  const prior = new Map<string, { v: number; loss?: number }>();
  let target = "",
    axialTarget = "",
    sleepTarget = "",
    restTarget = "",
    fast = "",
    last = 0;
  for (const w of ws) {
    const date = dateOf(w),
      t = Date.parse(date),
      e = w.exercises[0];
    if (!e) continue;
    const id = e.exercise_template_id,
      v = maxLift(e),
      p = prior.get(id);
    target = id;
    if (p?.v && v) {
      const change = 100 * (v / p.v - 1);
      if (h.sleepDaily[date] && h.hrvDaily[date]) {
        const depleted = h.sleepDaily[date] < 6 && h.hrvDaily[date] < 45;
        sleep.push([depleted, change]);
        if (depleted) sleepTarget = id;
      }
      if (p.loss != null) {
        speed.push([p.loss >= 30, change]);
        if (p.loss >= 30) fast = id;
      }
    }
    prior.set(id, { v, loss: e.sets.at(-1)?.imu?.loss });
    for (const x of w.exercises)
      for (const s of x.sets) {
        const drop = join(s, h).drop;
        if (drop != null) {
          const long = s.restEnd! - s.end! >= 110000;
          rests.push([long, drop]);
          if (!long && x === e) restTarget = id;
        }
      }
    if (targets(e).some((x) => [10, 14].includes(x))) {
      const rpe = e.sets.flatMap((s) => (s.rpe ? [s.rpe] : []));
      if (last && rpe.length) {
        const close = t - last <= 2 * day;
        axial.push([close, mean(rpe)]);
        if (close) axialTarget = id;
      }
      last = t;
    }
  }
  compare(
    "Apple Watch",
    "Short sleep and low HRV vs. strength change",
    "%",
    sleep,
    ["<6 h + <45 ms", "Other days"],
    "First lift vs. its previous session. Programming and illness can move both measures.",
    "Test a lighter load",
    sleepTarget || target,
    "load",
  );
  compare(
    "Apple Watch",
    "Longer rests vs. heart rate recovery",
    " bpm",
    rests,
    ["≥110 s", "<110 s"],
    "Repeated sets share a workout. Longer windows allow more time for HR to fall.",
    "Test longer rest",
    restTarget || target,
    "rest",
  );
  compare(
    "IMU Velocity",
    "Velocity loss vs. next-session e1RM change",
    "%",
    speed,
    ["≥30% loss", "<30% loss"],
    "Last set of each opening lift. Sensor placement and exercise mix can bias velocity.",
    "Test one fewer set",
    fast,
    "volume",
  );
  compare(
    "Hevy Load",
    "Closely spaced axial sessions vs. effort",
    " RPE",
    axial,
    ["≤48 h", ">48 h"],
    "Squats and hinges differ in difficulty. RPE is self-reported.",
    "Test a lighter load",
    axialTarget || target,
    "load",
  );
  return out.sort(
    (a, b) =>
      ["High", "Medium", "Low"].indexOf(a.confidence) -
      ["High", "Medium", "Low"].indexOf(b.confidence),
  );
}
export function compile(
  r: Routine,
  ws: Workout[],
  t: Twin,
  h: Health,
  idea?: Insight,
): RoutinePullRequest {
  const lines: RoutineDiffLine[] = [];
  r.exercises.forEach((e, index) => {
    const actual = ws
      .flatMap((w) => w.exercises)
      .filter((a) => a.exercise_template_id === e.exercise_template_id)
      .at(-1);
    if (!actual || (idea && idea.target !== e.exercise_template_id)) return;
    const loss = actual.sets.at(-1)?.imu?.loss,
      low = t.readiness < 65 || (h.sleepDaily[t.date] ?? 8) < 6;
    const stall = trajectory(ws, e.exercise_template_id).plateau;
    const heavy = (loss ?? 0) > 30 || stall || low;
    const intent =
      idea?.target === e.exercise_template_id ? idea.kind : undefined;
    const reason = [
      intent && idea?.claim,
      loss != null && loss.toFixed(0) + "% final velocity loss",
      stall && "Flat e1RM",
      low && "Low recovery",
      actual.sets.length + " sets logged",
    ]
      .filter(Boolean)
      .join(" · ");
    function add(
      field: RoutineDiffLine["field"],
      before: string,
      after: string,
      value: number,
    ) {
      if (
        intent &&
        field !==
          (
            { load: "weight_kg", rest: "rest_seconds", volume: "sets" } as const
          )[intent]
      )
        return;
      if (before !== after)
        lines.push({
          index,
          field,
          before,
          after,
          value,
          reason,
          confidence: intent ? idea!.confidence : stall ? "Medium" : "Low",
        });
    }
    const normal = e.sets.filter((s) => s.type === "normal");
    if (!normal.length) return;
    if ((heavy || intent === "load") && normal.every((s) => s.weight_kg)) {
      const v = Math.max(
        0.5,
        Math.round(Math.min(...normal.map((s) => s.weight_kg!)) * 0.925 * 2) /
          2,
      );
      add(
        "weight_kg",
        normal.map((s) => s.weight_kg).join("/") + " kg",
        v + " kg each",
        v,
      );
    }
    if (
      (e.rest_seconds ?? 0) < 300 &&
      (heavy || intent === "rest" || actual.sets.length < e.sets.length)
    ) {
      const rest = e.rest_seconds ?? 0;
      add(
        "rest_seconds",
        rest + " s",
        Math.min(300, rest + 30) + " s",
        Math.min(300, rest + 30),
      );
    }
    if (
      (intent === "volume" || low || (loss ?? 0) > 38) &&
      normal.length > 2 &&
      e.sets.at(-1)?.type === "normal"
    )
      add(
        "sets",
        e.sets.length + " sets",
        e.sets.length - 1 + " sets",
        e.sets.length - 1,
      );
    if (
      normal.every((s) => s.reps && !s.rep_range) &&
      actual.sets.at(-1)?.reps &&
      actual.sets.at(-1)!.reps! < normal[0].reps!
    )
      add(
        "reps",
        normal.map((s) => s.reps).join("/") + " reps",
        actual.sets.at(-1)!.reps + " reps each",
        actual.sets.at(-1)!.reps!,
      );
  });
  return { routine: r, lines, branch: "vektor/deload-and-rest-fix" };
}
export function apply(r: Routine, lines: RoutineDiffLine[]) {
  const copy = structuredClone(r);
  for (const l of lines) {
    const e = copy.exercises[l.index];
    if (l.field === "sets") e.sets = e.sets.slice(0, l.value);
    else if (l.field === "rest_seconds") e.rest_seconds = l.value;
    else for (const s of e.sets) if (s.type === "normal") s[l.field] = l.value;
  }
  return copy;
}
