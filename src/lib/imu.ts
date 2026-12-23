import type { RepSample, SetImuSummary } from "./types";
export function summarize(reps: RepSample[]): SetImuSummary {
  return {
    reps,
    loss: reps.length
      ? 100 * (1 - reps[reps.length - 1].velocity / reps[0].velocity)
      : 0,
    wobble: Math.sqrt(
      reps.reduce((s, r) => s + r.wobble ** 2, 0) / (reps.length || 1),
    ),
  };
}
export type Frame = {
  t: number;
  x: number;
  y: number;
  z: number;
  gyro: number;
};
export class Sensor {
  reps: RepSample[] = [];
  phase = "READY";
  private cooldown = 0;
  private last = 0;
  private start = 0;
  private bottom = 0;
  private up = 0;
  private v = 0;
  private peak = 0;
  private area = 0;
  private spin = 0;
  private base = [0, 0, 0];
  private axis = [0, 0, 0];
  push(f: Frame, gravity = false) {
    const dt = this.last ? Math.min(0.08, (f.t - this.last) / 1000) : 1 / 60;
    this.last = f.t;
    const raw = [f.x, f.y, f.z];
    if (gravity && this.base.every((v) => !v)) this.base = raw.slice();
    const a = raw.map((x, i) => {
      this.base[i] += (x - this.base[i]) * dt * 0.03;
      return x - this.base[i];
    });
    if (this.phase === "READY") {
      const mag = Math.hypot(...a);
      if (f.t > this.cooldown && mag > 0.3) {
        this.axis = a.map((x) => -x / mag);
        this.start = f.t;
        this.phase = "ECCENTRIC";
        this.spin = this.v = 0;
      }
      return;
    }
    const acc = a.reduce((s, x, i) => s + x * this.axis[i], 0);
    this.spin += f.gyro ** 2 * dt;
    this.v += acc * dt;
    if (f.t - this.start > 9000) {
      this.phase = "READY";
      return;
    }
    if (
      this.phase === "ECCENTRIC" &&
      this.v > -0.09 &&
      f.t - this.start > 350 &&
      Math.abs(acc) < 0.15
    ) {
      this.bottom = f.t;
      this.phase = "PAUSE";
      this.v = 0;
    } else if (this.phase === "PAUSE" && this.v > 0.11) {
      this.up = f.t;
      this.phase = "CONCENTRIC";
      this.peak = this.area = 0;
    } else if (this.phase === "CONCENTRIC") {
      this.peak = Math.max(this.peak, this.v);
      this.area += Math.max(0, this.v) * dt;
      const conc = (f.t - this.up) / 1000;
      if (conc > 0.24 && this.v < Math.max(0.09, this.peak * 0.15)) {
        this.reps.push({
          ecc: (this.bottom - this.start) / 1000,
          pause: (this.up - this.bottom) / 1000,
          conc,
          peak: this.peak,
          velocity: this.area / conc,
          wobble: Math.sqrt((this.spin * 1000) / (f.t - this.start)),
        });
        this.phase = "READY";
        this.cooldown = f.t + 260;
      }
    }
  }
}
export function simulate(t: number): Frame {
  const n = Math.floor(t / 3.5),
    s = t % 3.5,
    c = 0.84 + n * 0.047;
  const wave = (u: number, d: number) =>
    (3.25 * Math.sin((2 * Math.PI * u) / d)) / d ** 2;
  return {
    t: t * 1000,
    x: 0.13 * Math.sin(12 * t),
    y: 0.08 * Math.cos(6 * t),
    z: s < 1.65 ? -wave(s, 1.65) : s < 2 ? 0 : s < 2 + c ? wave(s - 2, c) : 0,
    gyro: (4 + n * 1.6) * Math.sin(14 * t),
  };
}
