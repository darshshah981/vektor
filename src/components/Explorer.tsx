import { useRef, useState, useEffect } from "react";
import { Download, Upload, AudioLines, Smartphone, Share2 } from "lucide-react";
import type { Workout, Exercise, LiftSet, Health, Twin } from "@/lib/types";
import { join, mean, trajectory, rir, dateOf } from "@/lib/telemetry-engine";
import { drawCard, velocityColor } from "@/lib/telemetry-card";
import { path, cyan, lime, red, fmt } from "./Charts";
type Props = {
  ws: Workout[];
  latest: Workout[];
  w: Workout;
  ex: Exercise;
  s: LiftSet;
  h: Health;
  history: Twin[];
  live: boolean;
  share: boolean;
  capture: () => void;
  pickSet: (a: number[]) => void;
};
export default function Explorer({
  ws,
  latest,
  w,
  ex,
  s,
  h,
  history,
  live,
  share,
  capture,
  pickSet,
}: Props) {
  const canvas = useRef<HTMLCanvasElement>(null),
    [status, note] = useState(""),
    [busy, wait] = useState(false);
  const wi = latest.indexOf(w),
    ei = w.exercises.indexOf(ex),
    si = ex.sets.indexOf(s);
  const idx = history.findIndex((t) => t.date === dateOf(w)),
    delta = history[idx].readiness - history[Math.max(0, idx - 1)].readiness;
  const hr = join(s, h),
    reps = s.imu?.reps || [],
    max = Math.max(1, ...reps.map((r) => r.velocity)),
    estimate = rir(
      s,
      h,
      trajectory(ws.slice(0, ws.indexOf(w) + 1), ex.exercise_template_id).trend,
    );
  useEffect(() => {
    note("");
    if (!share) return;
    let ok = true;
    const paint = () => {
      if (canvas.current && ok)
        drawCard(canvas.current, w, ex, s, h, delta, live);
    };
    paint();
    document.fonts.ready.then(paint);
    return () => {
      ok = false;
    };
  }, [w, ex, s, h, delta, live, share]);
  function upload() {
    if (
      live &&
      !confirm(
        "Attach this card, including any displayed health metrics, to " +
          w.title +
          " on Hevy?",
      )
    )
      return;
    wait(true);
    canvas.current?.toBlob(async (blob) => {
      try {
        if (!blob) throw Error("PNG export failed");
        const form = new FormData();
        form.set("image", blob, "vektor.png");
        form.set("id", w.id);
        form.set("live", String(live));
        const res = await fetch("/api/hevy/upload-card", {
            method: "POST",
            body: form,
          }),
          json = await res.json();
        if (!res.ok) throw Error(json.error);
        note(
          json.dryRun
            ? "Dry run complete · No image sent"
            : "Attached to " + w.title,
        );
      } catch (e) {
        note(String(e));
      } finally {
        wait(false);
      }
    });
  }
  return (
    <div className="stack">
      <div className="row gap-3 flex-wrap">
        <h2>
          {share ? <Share2 /> : <AudioLines />}
          {share ? "Feed card studio" : "Set telemetry"}
        </h2>
        <div className="flex gap-2 flex-wrap">
          <select
            aria-label="Workout"
            value={wi}
            onChange={(e) => pickSet([+e.target.value, 0, 0])}
          >
            {latest.map((x, i) => (
              <option key={x.id} value={i}>
                {fmt(dateOf(x))} · {x.title}
              </option>
            ))}
          </select>
          <select
            aria-label="Exercise"
            value={ei}
            onChange={(e) => pickSet([wi, +e.target.value, 0])}
          >
            {w.exercises.map((x, i) =>
              x.sets.length ? (
                <option key={i} value={i}>
                  {x.title}
                </option>
              ) : null,
            )}
          </select>
          <select
            aria-label="Set"
            value={si}
            onChange={(e) => pickSet([wi, ei, +e.target.value])}
          >
            {ex.sets.map((_, i) => (
              <option key={i} value={i}>
                Set {i + 1}
              </option>
            ))}
          </select>
        </div>
      </div>
      {share ? (
        <section className="panel studio">
          <canvas ref={canvas} />
          <div className="stack">
            <small>1080 × 1350 / PNG</small>
            <h2>{ex.title}</h2>
            <p>
              {w.title} · {fmt(dateOf(w), true)} · Set {si + 1}
            </p>
            <button
              className="primary"
              onClick={() => {
                const a = document.createElement("a");
                a.href = canvas.current!.toDataURL();
                a.download = "vektor-" + dateOf(w) + ".png";
                a.click();
              }}
            >
              <Download />
              Download PNG
            </button>
            <button disabled={busy} onClick={upload}>
              <Upload />
              Attach to Hevy workout{!live ? " · Dry run" : ""}
            </button>
            <p role="status">{status}</p>
          </div>
        </section>
      ) : (
        <div className="explore">
          <section className="panel stack">
            <div className="row">
              <h2>{ex.title}</h2>
              <b>
                {s.weight_kg ?? "—"} kg × {s.reps ?? "—"}
              </b>
            </div>
            <div className="legend">
              <span>
                <i style={{ background: lime }} />
                Velocity · m/s
              </span>
              <span>
                <i style={{ background: cyan }} />
                Heart rate · bpm
              </span>
              {s.imu?.simulated && <small>SIMULATED IMU</small>}
            </div>
            <div className="bars">
              {reps.map((r, i) => (
                <div
                  key={i}
                  style={{
                    height: (90 * r.velocity) / max + "%",
                    background: velocityColor(r.velocity / reps[0].velocity),
                  }}
                  title={
                    "Peak " +
                    r.peak.toFixed(2) +
                    " m/s · " +
                    r.wobble.toFixed(1) +
                    "°/s"
                  }
                >
                  <b>{r.velocity.toFixed(2)}</b>
                  <small>{i + 1}</small>
                </div>
              ))}
              {!reps.length && (
                <button onClick={capture}>Pair IMU for velocity</button>
              )}
              <svg viewBox="0 0 700 200" preserveAspectRatio="none">
                <path
                  d={path(hr.trace, 205, 60)}
                  stroke={cyan}
                  fill="none"
                  strokeWidth="3"
                  vectorEffect="non-scaling-stroke"
                />
              </svg>
            </div>
            <div className="row">
              <small>REST RECOVERY</small>
              <b>
                {hr.drop == null
                  ? "No paired rest samples"
                  : hr.drop + " bpm drop"}
              </b>
            </div>
            {hr.rest.length > 0 && (
              <svg
                viewBox="0 0 700 55"
                preserveAspectRatio="none"
                className="w-full h-14"
              >
                <path
                  d={path(
                    hr.rest,
                    Math.max(...hr.rest) + 3,
                    Math.min(...hr.rest) - 3,
                    700,
                    55,
                  )}
                  stroke={cyan}
                  strokeWidth="2"
                  fill="none"
                />
              </svg>
            )}
            <p>
              Peak {hr.peak ?? "—"} · Mean {hr.avg?.toFixed(0) ?? "—"} bpm ·{" "}
              {live
                ? "Estimated windows from workout duration and reps where timestamps are missing."
                : "Synthetic set and rest timestamps."}
            </p>
          </section>
          <section className="panel stack">
            <div className="row">
              <small>VELOCITY LOSS</small>
              <button title="Pair phone" onClick={capture}>
                <Smartphone />
              </button>
            </div>
            <strong style={{ color: (s.imu?.loss || 0) > 30 ? red : lime }}>
              {s.imu ? s.imu.loss.toFixed(1) + "%" : "—"}
            </strong>
            <div className="row">
              {(["ecc", "pause", "conc"] as const).map((k) => (
                <div key={k}>
                  <small>{k}</small>
                  <b>
                    {reps.length
                      ? mean(reps.map((r) => r[k])).toFixed(2) + " s"
                      : "—"}
                  </b>
                </div>
              ))}
            </div>
            <div className="row">
              <small>GYRO RMS</small>
              {s.imu ? s.imu.wobble.toFixed(1) + " °/s" : "—"}
            </div>
            <div className="track">
              <div
                style={{
                  width: Math.min(100, (s.imu?.wobble || 0) * 5) + "%",
                  background: (s.imu?.wobble || 0) > 10 ? red : lime,
                }}
              />
            </div>
            <div className="row">
              <div>
                <small>AUTO-RIR</small>
                <strong>{estimate?.toFixed(1) ?? "—"}</strong>
              </div>
              <div>
                <small>LOGGED RPE</small>
                <strong>{s.rpe ?? "—"}</strong>
              </div>
            </div>
            <p>
              Estimated reps in reserve from velocity loss, HR recovery and
              recent e1RM trend. Logged RPE implies {s.rpe ? 10 - s.rpe : "—"}{" "}
              RIR.
            </p>
          </section>
        </div>
      )}
    </div>
  );
}
