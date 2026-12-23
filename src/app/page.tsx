"use client";
import { useEffect, useMemo, useState, useCallback } from "react";
import {
  Smartphone,
  HeartPulse,
  ChevronDown,
  LayoutDashboard,
  FlaskConical,
  AudioLines,
  GitPullRequest,
  Share2,
  CalendarDays,
  Dumbbell,
  Radio,
  ArrowUpRight,
  X,
} from "lucide-react";
import { demo, blank, iso, day } from "@/lib/demo-data";
import { timeline, findings } from "@/lib/telemetry-engine";
import type {
  Dataset,
  Health,
  Insight,
  Routine,
  SetImuSummary,
  Workout,
} from "@/lib/types";
import { Brand } from "@/components/Brand";
import Hero from "@/components/Hero";
import Overview, { fmt } from "@/components/Charts";
import { Lab, Compiler } from "@/components/Review";
import Explorer from "@/components/Explorer";
import Bridge from "@/components/Bridge";
const tabs = ["Overview", "Insights", "Telemetry", "Compiler", "Share"];
export default function Home() {
  const [data, load] = useState<Dataset>(demo),
    [health, importData] = useState<Health>(),
    [overlay, toggle] = useState(true);
  const [tab, show] = useState(0),
    [modal, open] = useState(""),
    [index, set] = useState(83),
    [idea, draft] = useState<Insight>(),
    [notice, message] = useState(""),
    [busy, syncing] = useState(false);
  const [pick, pickSet] = useState([0, 0, 0]);
  const h = useMemo(
    () => (overlay ? data.health : health || blank()),
    [overlay, data.health, health],
  );
  const all = useMemo(() => timeline({ ...data, health: h }), [data, h]),
    t = all[index],
    history = all.slice(0, index + 1),
    ws = history.flatMap((x) => x.sessions);
  const insights = useMemo(
    () =>
      findings(
        all.slice(0, index + 1).flatMap((t) => t.sessions),
        h,
      ),
    [all, index, h],
  );
  const change = useCallback((d: Dataset) => {
    load(d);
    set(83);
    show(0);
    toggle(!d.live);
    open("");
    draft(undefined);
    pickSet([0, 0, 0]);
    message("");
  }, []);
  const sync = useCallback(async () => {
    syncing(true);
    open("");
    try {
      const r = await fetch("/api/hevy/sync"),
        json = await r.json();
      if (!r.ok) throw Error(json.error);
      if (!json.live) {
        if (json.configured) window.location.assign("/api/auth/hevy");
        else
          message(
            "Demo mode · Set Hevy OAuth credentials in .env.local or add a local development API key.",
          );
        return;
      }
      const end = iso(Date.now()),
        workouts: Workout[] = json.workouts
          .filter(
            (w: Workout) =>
              Date.parse(w.start_time) >= Date.parse(end) - 83 * day &&
              w.exercises.some((e) => e.sets.length),
          )
          .reverse();
      change({
        live: true,
        end,
        health: blank(),
        workouts,
        routines: json.routines,
      });
    } catch (e) {
      message(String(e));
    } finally {
      syncing(false);
    }
  }, [change]);
  useEffect(() => {
    if (new URLSearchParams(location.search).has("sync")) {
      window.history.replaceState(null, "", "/");
      void sync();
    }
    const esc = (e: KeyboardEvent) => {
      if (e.key === "Escape") open("");
    };
    window.addEventListener("keydown", esc);
    return () => window.removeEventListener("keydown", esc);
  }, [sync]);
  function update(r: Routine) {
    load((d) => ({
      ...d,
      routines: d.routines.map((x) => (x.id === r.id ? r : x)),
    }));
  }
  const latest = ws.slice().reverse(),
    w = latest[pick[0]] || latest[0],
    ex =
      (w?.exercises[pick[1]]?.sets.length ? w.exercises[pick[1]] : undefined) ||
      w?.exercises.find((e) => e.sets.length),
    s = ex?.sets[pick[2]] || ex?.sets[0];
  function receive(imu: SetImuSummary) {
    if (!s) return;
    load({
      ...data,
      workouts: data.workouts.map((a) =>
        a !== w
          ? a
          : {
              ...a,
              exercises: a.exercises.map((b) =>
                b !== ex
                  ? b
                  : {
                      ...b,
                      sets: b.sets.map((c) => (c === s ? { ...c, imu } : c)),
                    },
              ),
            },
      ),
    });
    open("");
    show(2);
    message(
      (imu.simulated ? "Simulated" : "Phone") +
        " capture assigned to " +
        ex.title +
        " · " +
        imu.reps.length +
        " reps. Logged reps unchanged.",
    );
  }
  const displayHealth = (v: Health) => {
    importData(v);
    toggle(false);
  };
  return (
    <>
      <header>
        <div className="wrap row">
          <Brand />
          <div className="layers">
            {[Dumbbell, HeartPulse, Radio].map((Icon, i) => (
              <button
                key={i}
                onClick={() => open(["mode", "health", "imu"][i])}
                className={
                  [
                    ws.length,
                    h.hrSamples.length || Object.keys(h.sleepDaily).length,
                    ws.some((w) =>
                      w.exercises.some((e) => e.sets.some((s) => s.imu)),
                    ),
                  ][i]
                    ? "synced"
                    : ""
                }
              >
                <Icon size={14} />
                {["Hevy", "Apple Health", "IMU"][i]}
              </button>
            ))}
          </div>
          <div className="actions">
            <button onClick={() => open("mode")}>
              <i />
              {busy ? "Syncing…" : data.live ? "Hevy live" : "Demo · 12 weeks"}
              <ChevronDown size={14} />
            </button>
            <button title="Apple Health bridge" onClick={() => open("health")}>
              <HeartPulse />
            </button>
            <button title="Phone IMU capture" onClick={() => open("imu")}>
              <Smartphone />
            </button>
            <button className="primary" onClick={() => show(4)}>
              <Share2 />
              <span>Feed card</span>
            </button>
          </div>
        </div>
      </header>
      <main className="wrap">
        <nav className="row">
          <div>
            {tabs.map((l, i) => {
              const Icon = [
                LayoutDashboard,
                FlaskConical,
                AudioLines,
                GitPullRequest,
                Share2,
              ][i];
              return (
                <button
                  key={l}
                  className={tab === i ? "selected" : ""}
                  onClick={() => {
                    draft(undefined);
                    show(i);
                  }}
                >
                  <Icon />
                  {l}
                  {i === 1 && insights.length > 0 && <em>{insights.length}</em>}
                </button>
              );
            })}
          </div>
          <small>
            <CalendarDays size={15} />
            {fmt(all[0].date)} – {fmt(t.date, true)}
          </small>
        </nav>
        {notice && (
          <div className="notice row">
            {notice}
            <button onClick={() => message("")}>
              <X />
            </button>
          </div>
        )}
        <Hero
          history={history}
          ws={ws}
          open={() => {
            draft(undefined);
            show(3);
          }}
        />
        {tab === 0 ? (
          <Overview all={all} index={index} set={set} />
        ) : tab === 1 ? (
          <Lab
            insights={insights}
            draft={(i) => {
              draft(i);
              show(3);
            }}
          />
        ) : tab === 3 ? (
          <Compiler
            clearDraft={() => draft(undefined)}
            key={idea?.claim}
            {...{ data, ws, h, t, idea, update }}
          />
        ) : s ? (
          <Explorer
            {...{ ws, latest, w, ex, s, h, history, pick, pickSet }}
            live={data.live}
            share={tab === 4}
            capture={() => open("imu")}
          />
        ) : (
          <section className="panel">
            No completed sets in this period. Advance the time machine or sync
            Hevy.
          </section>
        )}
        <footer className="row">
          <small>VEKTOR / HUMAN TELEMETRY</small>
          <small>
            {data.live ? "HEVY LIVE" : "SYNTHETIC DEMO"} · {ws.length} WORKOUTS
          </small>
        </footer>
      </main>
      {modal && (
        <div
          className="shade"
          onMouseDown={(e) => {
            if (e.target === e.currentTarget) open("");
          }}
        >
          <section
            role="dialog"
            aria-modal="true"
            className="panel dialog stack"
          >
            <div className="row">
              <h2>
                {modal === "mode"
                  ? "Data source"
                  : modal === "imu"
                    ? "Phone IMU capture"
                    : "Apple Health bridge"}
              </h2>
              <button aria-label="Close" onClick={() => open("")}>
                <X />
              </button>
            </div>
            {modal === "mode" ? (
              <>
                <button onClick={() => change(demo())}>
                  Reset demo · 12-week twin
                </button>
                <button className="primary" onClick={sync}>
                  {data.live ? "Sync Hevy" : "Connect Hevy"}
                  <ArrowUpRight />
                </button>
                <p>
                  Demo uses synthetic data and dry-run writes. Connect with
                  OAuth or your development API key to sync the last 84 days and
                  enable live writes.
                </p>
              </>
            ) : (
              <Bridge
                {...{ modal, overlay, toggle, receive, displayHealth }}
                live={data.live}
                target={
                  s
                    ? w.title +
                      " / " +
                      ex.title +
                      " / Set " +
                      (ex.sets.indexOf(s) + 1)
                    : ""
                }
                h={h}
              />
            )}
          </section>
        </div>
      )}
    </>
  );
}
