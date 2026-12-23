import type { Workout, Exercise, LiftSet, Health } from "./types";
import { join, volume } from "./telemetry-engine";
export const velocityColor = (ratio: number) =>
  ratio > 0.86 ? "#b8ff47" : ratio > 0.7 ? "#fbbf24" : "#ff536e";
export function drawCard(
  canvas: HTMLCanvasElement,
  w: Workout,
  e: Exercise,
  s: LiftSet,
  h: Health,
  delta: number,
  live: boolean,
) {
  canvas.width = 1080;
  canvas.height = 1350;
  const ctx = canvas.getContext("2d")!,
    lime = "#b8ff47",
    cyan = "#38bdf8",
    white = "#f3f6fb",
    gray = "#98a5b9";
  function rect(
    x: number,
    y: number,
    width: number,
    height: number,
    c: string,
  ) {
    ctx.fillStyle = c;
    ctx.fillRect(x, y, width, height);
  }
  function label(
    text: string,
    x: number,
    y: number,
    size: number,
    c = white,
    style = "600",
    width = 930,
  ) {
    ctx.fillStyle = c;
    ctx.font =
      style === "mono"
        ? "500 " + size + 'px "IBM Plex Mono"'
        : style + " " + size + 'px "Barlow Condensed"';
    ctx.fillText(text, x, y, width);
  }
  rect(0, 0, 1080, 1350, "#090d13");
  for (let i = 0; i < 1080; i += 54) rect(i, 0, 1, 1350, "#121923");
  rect(0, 0, 1080, 14, lime);
  label("VEKTOR", 63, 110, 78, lime, "italic 800");
  label(
    "SET  /  " +
      String(e.sets.indexOf(s) + 1).padStart(2, "0") +
      "    " +
      w.start_time.slice(0, 10),
    595,
    99,
    28,
    gray,
    "mono",
  );
  rect(65, 148, 950, 2, "#374251");
  label(
    w.title.toUpperCase() + "   //   SESSION DEBRIEF",
    65,
    220,
    30,
    cyan,
    "mono",
  );
  label(e.title.toUpperCase(), 60, 365, 136, white, "italic 800");
  const hr = join(s, h),
    reps = s.imu?.reps || [];
  ["VOLUME / KG", "LOAD / KG", "LOGGED REPS"].forEach((l, i) => {
    label(l, 65 + i * 324, 461, 25, gray, "mono");
    label(
      String([Math.round(volume(e)), s.weight_kg ?? "—", s.reps ?? "—"][i]),
      65 + i * 324,
      550,
      90,
    );
  });
  label("REP VELOCITY   M/S", 65, 663, 27, lime, "mono");
  label("HEART RATE   BPM", 714, 663, 27, cyan, "mono");
  const max = Math.max(1, ...reps.map((r) => r.velocity)),
    dx = 940 / Math.max(1, reps.length);
  for (let i = 0; i <= 4; i++) rect(65, 710 + i * 75, 950, 2, "#222d3b");
  reps.forEach((r, i) => {
    const height = (280 * r.velocity) / max;
    rect(
      67 + i * dx,
      1010 - height,
      dx * 0.74,
      height,
      velocityColor(r.velocity / reps[0].velocity),
    );
    label(
      String(i + 1).padStart(2, "0"),
      67 + i * dx,
      1050,
      24,
      gray,
      "mono",
      dx * 0.82,
    );
  });
  if (hr.trace.length) {
    ctx.beginPath();
    ctx.lineWidth = 9;
    ctx.strokeStyle = cyan;
    hr.trace.forEach((b, i) =>
      ctx.lineTo(
        68 + (940 * i) / Math.max(1, hr.trace.length - 1),
        1000 - (285 * (b - 60)) / 150,
      ),
    );
    ctx.stroke();
  }
  if (!reps.length && !hr.trace.length)
    label("NO PAIRED SENSOR DATA", 70, 870, 32, gray, "mono");
  ["VELOCITY LOSS", "PEAK HR", "READINESS Δ"].forEach((l, i) => {
    label(l, 65 + i * 324, 1130, 25, gray, "mono");
    label(
      [
        s.imu ? s.imu.loss.toFixed(1) + "%" : "—",
        String(hr.peak ?? "—"),
        (delta > 0 ? "+" : "") + delta.toFixed(1),
      ][i],
      65 + i * 324,
      1210,
      78,
      [lime, cyan, white][i],
    );
  });
  rect(65, 1250, 950, 2, "#374251");
  label(
    live ? "HEVY  /  EST. SET TIMING" : "SYNTHETIC DEMO",
    65,
    1312,
    24,
    gray,
    "mono",
  );
  label(
    s.imu?.simulated ? "SIMULATED IMU" : "YOUR BODY, COMPILED.",
    653,
    1312,
    24,
    lime,
    "mono",
  );
}
