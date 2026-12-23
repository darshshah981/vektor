export const muscles = [
  "Chest",
  "Front delts",
  "Side delts",
  "Rear delts",
  "Biceps",
  "Triceps",
  "Forearms",
  "Traps",
  "Upper back",
  "Lats",
  "Lower back",
  "Abs",
  "Obliques",
  "Glutes",
  "Quads",
  "Adductors",
  "Hamstrings",
  "Calves",
] as const;
export type Muscle = (typeof muscles)[number];
export type RepSample = {
  velocity: number;
  peak: number;
  ecc: number;
  pause: number;
  conc: number;
  wobble: number;
};
export type SetImuSummary = {
  reps: RepSample[];
  loss: number;
  wobble: number;
  simulated?: boolean;
};
export type LiftSet = {
  type: string;
  weight_kg: number | null;
  reps: number | null;
  rpe?: number | null;
  start?: number;
  end?: number;
  restEnd?: number;
  imu?: SetImuSummary;
  duration_seconds?: number | null;
  distance_meters?: number | null;
  custom_metric?: number | null;
  rep_range?: { start: number; end: number } | null;
};
export type Exercise = {
  title: string;
  exercise_template_id: string;
  rest_seconds?: number | null;
  sets: LiftSet[];
  notes?: string | null;
  superset_id?: number | null;
  groups?: number[];
};
export type Routine = {
  id: string;
  title: string;
  exercises: Exercise[];
  folder_id?: number | null;
  notes?: string | null;
};
export type Workout = Routine & {
  start_time: string;
  end_time: string;
  routine_id?: string | null;
};
export type Health = {
  hrSamples: { time: number; bpm: number }[];
  hrvDaily: Record<string, number>;
  rhrDaily: Record<string, number>;
  sleepDaily: Record<string, number>;
  energyDaily: Record<string, number>;
  respDaily: Record<string, number>;
  stages: Record<string, Record<string, number>>;
};
export type State = {
  fitness: number;
  fatigue: number;
  form: number;
  readiness: number;
};
export type Twin = State & {
  date: string;
  local: State[];
  load: number;
  sessions: Workout[];
};
export type Dataset = {
  workouts: Workout[];
  routines: Routine[];
  health: Health;
  end: string;
  live: boolean;
};
export type Confidence = "High" | "Medium" | "Low";
export type Insight = {
  claim: string;
  layer: string;
  sampleSize: number;
  confidence: Confidence;
  effectSize: number;
  unit: string;
  limitations: string;
  actionable: string;
  groups: [string, number[]][];
  target: string;
  kind: "rest" | "load" | "volume";
};
export type RoutineDiffLine = {
  index: number;
  field: "weight_kg" | "rest_seconds" | "sets" | "reps";
  before: string;
  after: string;
  value: number;
  reason: string;
  confidence: Confidence;
};
export type RoutinePullRequest = {
  routine: Routine;
  lines: RoutineDiffLine[];
  branch: string;
};
export type CommitSnapshot = {
  before: Routine;
  after: Routine;
  time: string;
  live: boolean;
  rollback?: boolean;
  workout?: string;
};
