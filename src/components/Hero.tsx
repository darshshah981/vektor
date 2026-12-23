import {
  TriangleAlert,
  ArrowUpRight,
  TrendingUp,
  Zap,
  Scale,
} from "lucide-react";
import type { Twin, Workout } from "@/lib/types";
import { trajectory } from "@/lib/telemetry-engine";
import { lime, cyan, red, path } from "./Charts";
export default function Hero({
  history,
  ws,
  open,
}: {
  history: Twin[];
  ws: Workout[];
  open: () => void;
}) {
  const t = history.at(-1)!,
    r = Math.round(t.readiness),
    color = r >= 75 ? lime : r >= 55 ? "#fbbf24" : red;
  const stalled = ws
    .flatMap((w) => w.exercises)
    .sort(
      (a, b) => Number(/bench/i.test(b.title)) - Number(/bench/i.test(a.title)),
    )
    .find((e) => trajectory(ws, e.exercise_template_id).plateau);
  return (
    <div className="panel hero">
      <div className="gauge">
        <div>
          <svg viewBox="0 0 110 96">
            {Array.from({ length: 46 }, (_, i) => (
              <path
                key={i}
                d="M55 4v10"
                strokeWidth="3.6"
                stroke={i < r * 0.46 ? color : "#293039"}
                transform={"rotate(" + (-129 + (i * 258) / 45) + " 55 55)"}
              />
            ))}
          </svg>
          <strong>
            {r}
            <sup style={{ color }}>%</sup>
          </strong>
        </div>
        <div>
          <small>READINESS</small>
          <b style={{ color }}>
            {r >= 75 ? "Optimal" : r >= 55 ? "Moderate" : "Recover"}
          </b>
        </div>
      </div>
      {(["fitness", "fatigue", "form"] as const).map((m, i) => {
        const a = history.slice(-28).map((x) => x[m]),
          v = t[m],
          c = [cyan, red, lime][i],
          Icon = [TrendingUp, Zap, Scale][i],
          line = path(a, Math.max(...a) + 1, Math.min(...a) - 1, 160, 36);
        return (
          <div key={m} className="metric">
            <small>
              <Icon size={15} color={c} />
              {m}
            </small>
            <strong>
              {i === 2 && v > 0 ? "+" : ""}
              {v.toFixed(1)}
            </strong>
            <svg viewBox="0 0 160 36" preserveAspectRatio="none">
              <defs>
                <linearGradient id={m} x2="0" y2="1">
                  <stop stopColor={c} stopOpacity=".23" />
                  <stop offset="1" stopColor={c} stopOpacity="0" />
                </linearGradient>
              </defs>
              <path d={line + " V36 H0Z"} fill={"url(#" + m + ")"} />
              <path
                d={line}
                stroke={c}
                strokeWidth="1.6"
                vectorEffect="non-scaling-stroke"
                fill="none"
              />
            </svg>
          </div>
        );
      })}
      <button className="alert" onClick={open}>
        <small>
          <TriangleAlert size={15} />
          {stalled ? "PLATEAU DETECTED" : "TRAINING STATUS"}
        </small>
        <b>{stalled?.title || "No active plateau"}</b>
        <span>
          {stalled
            ? "e1RM flat · 4 sessions"
            : ws.length + " sessions reviewed"}{" "}
          <ArrowUpRight size={16} />
        </span>
      </button>
    </div>
  );
}
