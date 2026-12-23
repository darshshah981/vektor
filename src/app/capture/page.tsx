"use client";
import { useEffect, useRef, useState } from "react";
import { Activity, Play, Square, Send } from "lucide-react";
import { Brand } from "@/components/Brand";
import { Sensor, simulate, summarize, type Frame } from "@/lib/imu";
import { cyan, lime, red, amber } from "@/components/Charts";

export default function Capture() {
  const canvas = useRef<HTMLCanvasElement>(null),
    stop = useRef(() => {});
  const [mode, set] = useState(""),
    [code, pair] = useState(""),
    [phase, indicate] = useState("READY"),
    [status, note] = useState(""),
    [summary, save] = useState(summarize([]));
  useEffect(() => {
    pair(new URLSearchParams(location.search).get("code") || "");
    return () => stop.current();
  }, []);
  async function send(data = summary) {
    try {
      const r = await fetch("/api/imu/session", {
          method: "POST",
          headers: { "content-type": "application/json" },
          body: JSON.stringify({ code: code.trim(), data }),
        }),
        j = await r.json();
      note(r.ok ? "Set sent · Check the receiving dashboard" : j.error);
    } catch {
      note("Send failed. Check connection and retry.");
    }
  }
  async function start(simulated: boolean) {
    note("");
    if (!simulated) {
      try {
        if (!window.isSecureContext || !window.DeviceMotionEvent)
          throw Error("Motion requires HTTPS and a supported device.");
        const Motion = DeviceMotionEvent as typeof DeviceMotionEvent & {
          requestPermission?: () => Promise<string>;
        };
        if (
          Motion.requestPermission &&
          (await Motion.requestPermission()) !== "granted"
        )
          throw Error("Motion permission declined.");
      } catch (e) {
        note(String(e));
        return;
      }
    }
    set(simulated ? "Simulation" : "Live sensor");
    save(summarize([]));
    indicate("READY");
    const sensor = new Sensor(),
      frames: Frame[] = [],
      ctx = canvas.current!.getContext("2d")!;
    let tick = 0,
      raf = 0;
    const begin = performance.now();
    function push(f: Frame, gravity = false) {
      frames.push(f);
      if (frames.length > 300) frames.shift();
      sensor.push(f, gravity);
    }
    function motion(e: DeviceMotionEvent) {
      const raw = e.acceleration?.x != null ? e.acceleration : null,
        a = raw || e.accelerationIncludingGravity,
        g = e.rotationRate;
      if (!a) return;
      push(
        {
          t: performance.now(),
          x: a.x || 0,
          y: a.y || 0,
          z: a.z || 0,
          gyro: Math.hypot(g?.alpha || 0, g?.beta || 0, g?.gamma || 0),
        },
        !raw,
      );
    }
    if (!simulated) window.addEventListener("devicemotion", motion);
    function finish() {
      stop.current();
      set("");
      indicate("COMPLETE");
      const data = { ...summarize(sensor.reps), simulated };
      save(data);
      if (!data.reps.length) note("No complete repetitions detected.");
      else if (code.trim()) void send(data);
    }
    stop.current = () => {
      cancelAnimationFrame(raf);
      window.removeEventListener("devicemotion", motion);
    };
    function loop(now: number) {
      const elapsed = (now - begin) / 1000;
      if (simulated)
        while (tick < 1680 && tick <= elapsed * 60) push(simulate(tick++ / 60));
      if (!frames.length && elapsed > 4)
        note("No motion samples yet. Check device permissions.");
      ctx.clearRect(0, 0, 900, 400);
      (["x", "y", "z", "gyro"] as const).forEach((k, i) => {
        ctx.beginPath();
        ctx.strokeStyle = [cyan, amber, lime, red][i];
        ctx.lineWidth = 3;
        frames.forEach((f, j) =>
          ctx.lineTo(
            900 - (frames.length - 1 - j) * 3,
            200 - f[k] * (i === 3 ? 5 : 32),
          ),
        );
        ctx.stroke();
      });
      indicate(sensor.phase);
      save({ ...summarize([...sensor.reps]), simulated });
      if (tick >= 1680) finish();
      else raf = requestAnimationFrame(loop);
    }
    end.current = finish;
    raf = requestAnimationFrame(loop);
  }
  const end = useRef(() => {}),
    last = summary.reps.at(-1);
  return (
    <main className="capture stack">
      <div className="row">
        <Brand />
        <small>IMU / 01</small>
      </div>
      <section className="panel stack">
        <div className="row">
          <h2>
            <Activity />
            {mode || "Motion capture"}
          </h2>
          <span className="tag">{phase}</span>
        </div>
        <canvas ref={canvas} width={900} height={400} />
        <div className="legend">
          {["X", "Y", "Z", "Gyro"].map((l, i) => (
            <span key={l}>
              <i style={{ background: [cyan, amber, lime, red][i] }} />
              {l}
            </span>
          ))}
          <small className="ml-auto">60 Hz TARGET</small>
        </div>
        <div className="row">
          <div>
            <small>REPS</small>
            <strong>{summary.reps.length}</strong>
          </div>
          <div>
            <small>MEAN M/S</small>
            <strong>{last?.velocity.toFixed(2) ?? "—"}</strong>
          </div>
          <div>
            <small>LOSS</small>
            <strong>{summary.loss.toFixed(1)}%</strong>
          </div>
        </div>
        <div className="track">
          <div
            style={{
              width: Math.max(0, summary.loss) + "%",
              background: summary.loss > 30 ? red : lime,
            }}
          />
        </div>
        <p>
          Tempo{" "}
          {last
            ? [last.ecc, last.pause, last.conc]
                .map((n) => n.toFixed(1))
                .join(" / ") + " s"
            : "—"}{" "}
          ·{" "}
          <span style={{ color: summary.wobble > 10 ? amber : lime }}>
            Wobble {summary.wobble.toFixed(1)} °/s{" "}
            {summary.wobble > 10 ? "· Unsteady" : ""}
          </span>
        </p>
      </section>
      <input
        disabled={!!mode}
        placeholder="Optional pairing code"
        value={code}
        onChange={(e) => pair(e.target.value.toUpperCase())}
      />
      {mode ? (
        <button className="primary" onClick={() => end.current()}>
          <Square />
          Finish set{code ? " & send" : ""}
        </button>
      ) : (
        <>
          <button className="primary" onClick={() => start(false)}>
            <Activity />
            Start live sensor
          </button>
          <button onClick={() => start(true)}>
            <Play />
            Simulate live set · 8 squats
          </button>
          {summary.reps.length > 0 && code && (
            <button onClick={() => send()}>
              <Send />
              Send again
            </button>
          )}
        </>
      )}
      <b role="status">{status}</b>
      <p>
        Secure the phone firmly at your waist. Start still, then descend first.
        Sensor rates vary by device. Velocity is an estimate. Paired sets send
        automatically on finish.
      </p>
    </main>
  );
}
