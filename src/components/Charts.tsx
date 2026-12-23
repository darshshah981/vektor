import { useEffect, useState } from "react";
import {
  Activity,
  Play,
  Pause,
  GitFork,
  ChevronLeft,
  ChevronRight,
  CalendarDays,
} from "lucide-react";
import { clamp, forecast, forks } from "@/lib/telemetry-engine";
import type { Twin } from "@/lib/types";
import Body from "./Body";
export const lime = "#B8FF47",
  cyan = "#38BDF8",
  red = "#ff536e",
  amber = "#fbbf24";
export const fmt = (date: string, year = false) =>
  new Date(date).toLocaleDateString("en-US", {
    month: "short",
    day: "numeric",
    timeZone: "UTC",
    ...(year ? { year: "numeric" } : {}),
  });
export function path(
  a: number[],
  max = 100,
  min = 0,
  w = 700,
  height = 200,
  reverse = false,
) {
  const y = a.map((x) => ((max - x) / (max - min || 1)) * height);
  const step = w / Math.max(1, a.length - 1),
    coord = (i: number) => (reverse ? w - i * step : i * step);
  return y.reduce(
    (p, v, i) =>
      i
        ? p +
          " C" +
          coord(i - 0.5) +
          " " +
          y[i - 1] +
          " " +
          coord(i - 0.5) +
          " " +
          v +
          " " +
          coord(i) +
          " " +
          v
        : (reverse ? "L" + w + " " : "M0 ") + v,
    "",
  );
}
const metrics = ["readiness", "fitness", "fatigue"] as const,
  colors = [lime, cyan, red];
function Time({
  all,
  index,
  set,
}: {
  all: Twin[];
  index: number;
  set: (n: number) => void;
}) {
  const [playing, play] = useState(false),
    [weeks, range] = useState(12),
    [hover, focus] = useState<number | null>(null);
  const start = 84 - weeks * 7,
    series = all.slice(start),
    last = series.length - 1,
    t = all[index];
  useEffect(() => {
    if (!playing) return;
    const timer = setTimeout(() => {
      if (index === 83) play(false);
      else set(index + 1);
    }, 230);
    return () => clearTimeout(timer);
  }, [index, playing, set]);
  const at = hover ?? index - start,
    point = series[at] || t,
    x = (at / last) * 100;
  return (
    <section className="panel time">
      <div className="row">
        <h2>
          <Activity />
          Time machine
        </h2>
        <div className="segments">
          {[4, 8, 12].map((n) => (
            <button
              key={n}
              className={weeks === n ? "on" : ""}
              onClick={() => {
                range(n);
                focus(null);
                set(Math.max(index, 84 - n * 7));
              }}
            >
              {n}W
            </button>
          ))}
        </div>
      </div>
      <div className="legend">
        {metrics.map((m, i) => (
          <span key={m}>
            <i style={{ background: colors[i] }} />
            {m}
          </span>
        ))}
        <small className="ml-auto">BANISTER MODEL</small>
      </div>
      <div
        className="plot"
        onPointerLeave={() => focus(null)}
        onPointerMove={(e) => {
          const r = e.currentTarget.getBoundingClientRect();
          focus(
            Math.round(
              (clamp(((e.clientX - r.left) * 100) / r.width) * last) / 100,
            ),
          );
        }}
        onClick={(e) => {
          play(false);
          const bounds = e.currentTarget.getBoundingClientRect();
          set(
            start +
              Math.round(
                (clamp((100 * (e.clientX - bounds.left)) / bounds.width) *
                  last) /
                  100,
              ),
          );
        }}
      >
        {[0, 25, 50, 75, 100].map((v) => (
          <div className="gridline" key={v} style={{ bottom: v + "%" }}>
            <small>{v}</small>
          </div>
        ))}
        <svg viewBox="0 0 700 200" preserveAspectRatio="none">
          <defs>
            {colors.map((c, i) => (
              <linearGradient key={c} id={"fill" + i} x2="0" y2="1">
                <stop stopColor={c} stopOpacity=".16" />
                <stop offset="1" stopColor={c} stopOpacity="0" />
              </linearGradient>
            ))}
          </defs>
          {metrics.map((m, i) => {
            const d = path(series.map((a) => a[m]));
            return (
              <g key={m}>
                <path d={d + " L700 200 H0Z"} fill={"url(#fill" + i + ")"} />
                <path
                  d={d}
                  fill="none"
                  stroke={colors[i]}
                  strokeWidth="2"
                  vectorEffect="non-scaling-stroke"
                />
              </g>
            );
          })}
        </svg>
        <div className="marker" style={{ left: x + "%" }}>
          {metrics.map((m, i) => (
            <i
              key={m}
              style={{ bottom: point[m] + "%", background: colors[i] }}
            />
          ))}
        </div>
        {hover !== null && (
          <div
            className="tip"
            style={x > 55 ? { right: 101 - x + "%" } : { left: x + 1 + "%" }}
          >
            {fmt(point.date)}
            {metrics.map((m, i) => (
              <div key={m} style={{ color: colors[i] }}>
                {m} {point[m].toFixed(1)}
              </div>
            ))}
          </div>
        )}
      </div>
      <div className="row axis">
        {Array.from({ length: 7 }, (_, i) => (
          <small key={i}>{fmt(series[Math.round((i * last) / 6)].date)}</small>
        ))}
      </div>
      <div className="scrub">
        <button
          className="primary"
          aria-label={playing ? "Pause" : "Play"}
          onClick={() => {
            if (index === 83) set(start);
            play(!playing);
          }}
        >
          {playing ? (
            <Pause fill="currentColor" />
          ) : (
            <Play fill="currentColor" />
          )}
        </button>
        <button
          disabled={index === start}
          aria-label="Previous day"
          onClick={() => set(index - 1)}
        >
          <ChevronLeft />
        </button>
        <input
          aria-label="Timeline day"
          type="range"
          min={start}
          max={83}
          value={index}
          onChange={(e) => {
            play(false);
            set(+e.target.value);
          }}
          style={{
            background:
              "linear-gradient(90deg,var(--lime) " +
              ((index - start) / last) * 100 +
              "%,#303946 0)",
          }}
        />
        <button
          disabled={index === 83}
          aria-label="Next day"
          onClick={() => set(index + 1)}
        >
          <ChevronRight />
        </button>
        <b>
          <CalendarDays size={14} />
          {fmt(t.date, true)}
        </b>
      </div>
      <div className="row daily">
        <span>
          <em>DAY {String(index + 1).padStart(2, "0")}</em>{" "}
          {t.sessions.map((w) => w.title).join(" + ") || "Rest day"} ·{" "}
          {t.form >= 0 ? "Fitness exceeds fatigue" : "Fatigue exceeds fitness"}
        </span>
        <small>{Math.round(t.load)} LOAD</small>
      </div>
    </section>
  );
}
function Multiverse({ history }: { history: Twin[] }) {
  const [fork, choose] = useState(0);
  const sims = forks.map((_, i) => forecast(history, i)),
    a = sims[fork],
    end = a.at(-1)!;
  const upper = path(a.map((x) => clamp(x.readiness + x.band))),
    lower = path(
      a.map((x) => clamp(x.readiness - x.band)).reverse(),
      100,
      0,
      700,
      200,
      true,
    );
  return (
    <section className="panel multi">
      <div className="row">
        <h2>
          <GitFork />
          What-if multiverse
        </h2>
        <small>6-WEEK FORECAST</small>
      </div>
      <div className="forks">
        {forks.map((f, i) => (
          <button
            key={f}
            className={fork === i ? "active" : ""}
            onClick={() => choose(i)}
          >
            {f}
          </button>
        ))}
      </div>
      <div className="projection">
        <div>
          <small>READINESS</small>
          <h3>
            {Math.round(end.readiness)}
            <small> ±{Math.round(end.band)}</small>
          </h3>
        </div>
        <div className="flex-1">
          <svg viewBox="0 0 700 200" preserveAspectRatio="none">
            <path fill={lime} opacity=".14" d={upper + " " + lower + " Z"} />
            {sims.map((s, i) => (
              <path
                key={i}
                d={path(s.map((x) => x.readiness))}
                stroke={i === fork ? lime : "#566477"}
                strokeDasharray={i === fork ? "" : "5 5"}
                strokeWidth={i === fork ? 2 : 1}
                vectorEffect="non-scaling-stroke"
                fill="none"
              />
            ))}
          </svg>
          <div className="row">
            {[1, 2, 3, 4, 5, 6].map((i) => (
              <small key={i}>W{i}</small>
            ))}
          </div>
        </div>
      </div>
      <p>
        {
          [
            "Repeat the last week with progressive load.",
            "Cut load by 58% for a week, then resume at 88%.",
            "Spread recent weekly load across four sessions.",
          ][fork]
        }{" "}
        Shading shows estimated uncertainty.
      </p>
    </section>
  );
}
export default function Overview(props: {
  all: Twin[];
  index: number;
  set: (i: number) => void;
}) {
  return (
    <div className="overview">
      <Body t={props.all[props.index]} />
      <div className="stack">
        <Time {...props} />
        <Multiverse history={props.all.slice(0, props.index + 1)} />
      </div>
    </div>
  );
}
