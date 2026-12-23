import { useEffect, useState } from "react";
import {
  FlaskConical,
  GitPullRequest,
  GitMerge,
  GitBranch,
  RotateCcw,
  History,
} from "lucide-react";
import { apply, compile, mean, trajectory } from "@/lib/telemetry-engine";
import type {
  Insight,
  Dataset,
  Routine,
  CommitSnapshot,
  Workout,
  Health,
  Twin,
} from "@/lib/types";
import { lime, cyan, amber, path } from "./Charts";

export function Lab({
  insights,
  draft,
}: {
  insights: Insight[];
  draft: (i: Insight) => void;
}) {
  const [filter, set] = useState("All");
  const rows = insights.filter((x) => filter === "All" || x.layer === filter);
  return (
    <div className="stack">
      <div className="row flex-wrap gap-3">
        <h2>
          <FlaskConical />
          Causal insight lab
        </h2>
        <div className="segments">
          {["All", "Hevy Load", "Apple Watch", "IMU Velocity"].map((l) => (
            <button
              key={l}
              onClick={() => set(l)}
              className={filter === l ? "on" : ""}
            >
              {l}
            </button>
          ))}
        </div>
      </div>
      <p>
        N = 1 · Observed differences between groups, first minus second.
        Confidence reflects sample balance and separation. These comparisons
        cannot establish causation. Strength differences are in percentage
        points (pp).
      </p>
      <div className="cards">
        {rows.map((i, k) => {
          const signed = i.groups.some(([, a]) => mean(a) < 0);
          const max = Math.max(
            ...i.groups.map((g) => Math.abs(mean(g[1]))),
            0.01,
          );
          return (
            <section className="panel stack" key={i.claim}>
              <div className="row">
                <small>
                  0{k + 1} / {i.layer}
                </small>
                <div className="flex items-center gap-3">
                  <small>n = {i.sampleSize}</small>
                  <span
                    className="tag"
                    style={{
                      color:
                        i.confidence === "High"
                          ? lime
                          : i.confidence === "Medium"
                            ? amber
                            : cyan,
                    }}
                  >
                    {i.confidence} confidence
                  </span>
                </div>
              </div>
              <h2>{i.claim}</h2>
              <div className="compare">
                <strong>
                  {i.effectSize > 0 ? "+" : ""}
                  {i.effectSize.toFixed(i.unit === " RPE" ? 2 : 1)}
                  {i.unit === "%" ? " pp" : i.unit}
                </strong>
                <div>
                  {i.groups.map(([label, a], j) => (
                    <div key={label}>
                      <div className="row">
                        <p>
                          {label} · n={a.length}
                        </p>
                        <b>
                          {mean(a).toFixed(2)}
                          {i.unit === "%" ? "%" : ""}
                        </b>
                      </div>
                      <div
                        className="track"
                        style={
                          signed
                            ? {
                                background:
                                  "linear-gradient(90deg,#28303b 49.7%,#9eabbc 49.7% 50.3%,#28303b 50.3%)",
                              }
                            : undefined
                        }
                      >
                        <div
                          style={{
                            background: j ? cyan : lime,
                            marginLeft: signed
                              ? 50 + 50 * Math.min(0, mean(a) / max) + "%"
                              : 0,
                            width:
                              (Math.abs(mean(a)) / max) * (signed ? 50 : 100) +
                              "%",
                          }}
                        />
                      </div>
                    </div>
                  ))}
                </div>
              </div>
              <p>
                <b>Limitation</b> · {i.limitations}
              </p>
              <div className="row mt-auto">
                <p>{i.actionable}</p>
                <button onClick={() => draft(i)}>
                  <GitPullRequest />
                  Draft routine PR
                </button>
              </div>
            </section>
          );
        })}
      </div>
      {!rows.length && (
        <section className="panel">
          No paired groups in this selection. Extend the timeline or connect
          another layer.
        </section>
      )}
    </div>
  );
}

export function Compiler({
  data,
  ws,
  t,
  h,
  idea,
  update,
  clearDraft,
}: {
  data: Dataset;
  ws: Workout[];
  t: Twin;
  h: Health;
  idea?: Insight;
  update: (r: Routine) => void;
  clearDraft: () => void;
}) {
  const { live, routines } = data,
    key = "vektor-log-" + live;
  const [id, select] = useState(
    routines.find((r) =>
      r.exercises.some((e) => e.exercise_template_id === idea?.target),
    )?.id || routines[0]?.id,
  );
  const [rejected, reject] = useState<number[]>([]),
    [log, save] = useState<CommitSnapshot[]>([]),
    [busy, wait] = useState(false),
    [status, note] = useState("");
  useEffect(() => {
    try {
      save(JSON.parse(localStorage.getItem(key) || "[]"));
    } catch {
      note("History unavailable");
    }
  }, [key]);
  const routine = routines.find((r) => r.id === id);
  if (!routine)
    return (
      <section className="panel">
        No routines synced. Create a routine in Hevy and sync again.
      </section>
    );
  const pr = compile(routine, ws, t, h, idea),
    approved = pr.lines.filter((_, i) => !rejected.includes(i));
  const lastCommit = log.find((c) => c.before.id === id);
  const alreadyApplied =
    !!lastCommit &&
    !lastCommit.rollback &&
    lastCommit.workout === ws.at(-1)?.id &&
    JSON.stringify(lastCommit.after) === JSON.stringify(routine);
  const primary = routine.exercises[0],
    series = primary ? trajectory(ws, primary.exercise_template_id).values : [];
  async function commit(before: Routine, after: Routine, rollback = false) {
    if (
      live &&
      !confirm(
        (rollback ? "Restore" : "Update") + " “" + before.title + "” on Hevy?",
      )
    )
      return;
    wait(true);
    note("");
    try {
      const r = await fetch("/api/hevy/apply-pr", {
          method: "POST",
          headers: { "content-type": "application/json" },
          body: JSON.stringify({ live, before, after }),
        }),
        result = await r.json();
      if (!r.ok) throw Error(result.error);
      const next = [
        {
          before,
          after,
          live,
          rollback,
          workout: ws.at(-1)?.id,
          time: new Date().toISOString(),
        },
        ...log,
      ].slice(0, 60);
      save(next);
      update(after);
      reject([]);
      note(
        (result.dryRun ? "Dry run · " : "Hevy · ") +
          (rollback ? "Snapshot restored" : "Changes merged"),
      );
      try {
        localStorage.setItem(key, JSON.stringify(next));
      } catch {
        note("Applied, but browser history could not be saved.");
      }
    } catch (e) {
      note(String(e));
    } finally {
      wait(false);
    }
  }
  return (
    <div className="stack">
      <div className="row flex-wrap gap-3">
        <h2>
          <GitPullRequest />
          Routine compiler
        </h2>
        <select
          value={id}
          onChange={(e) => {
            select(e.target.value);
            reject([]);
            note("");
          }}
        >
          {routines.map((r) => (
            <option value={r.id} key={r.id}>
              {r.title}
            </option>
          ))}
        </select>
      </div>
      <section className="panel stack">
        <div className="row flex-wrap gap-2">
          <b className="branch">
            <GitBranch />
            main ← {pr.branch}
          </b>
          <span className="tag">{live ? "LIVE WRITE" : "DRY RUN"}</span>
        </div>
        {idea && (
          <p>
            Draft from {idea.claim} · {idea.actionable}. This is a proposed
            experiment. <button onClick={clearDraft}>All suggestions</button>
          </p>
        )}
        {series.length > 1 && (
          <div className="row">
            <p>
              {primary.title} · smoothed e1RM · {series.at(-1)!.toFixed(1)} kg
            </p>
            <svg width="130" height="32">
              <path
                d={path(
                  series,
                  Math.max(...series) + 1,
                  Math.min(...series) - 1,
                  130,
                  32,
                )}
                fill="none"
                stroke={cyan}
                strokeWidth="2"
              />
            </svg>
          </div>
        )}
        <div>
          {!alreadyApplied &&
            pr.lines.map((l, i) => (
              <label className="diff" key={i}>
                <input
                  type="checkbox"
                  checked={!rejected.includes(i)}
                  onChange={(e) =>
                    reject(
                      e.target.checked
                        ? rejected.filter((x) => x !== i)
                        : [...rejected, i],
                    )
                  }
                />
                <div>
                  <b>
                    {routine.exercises[l.index].title} ·{" "}
                    {l.field === "rest_seconds"
                      ? "Rest"
                      : l.field === "weight_kg"
                        ? "Weight"
                        : l.field}
                  </b>
                  <p>{l.reason}</p>
                  <span
                    className="tag"
                    style={{
                      color:
                        l.confidence === "High"
                          ? lime
                          : l.confidence === "Medium"
                            ? amber
                            : cyan,
                    }}
                  >
                    {l.confidence} confidence
                  </span>
                </div>
                <code>− {l.before}</code>
                <code>+ {l.after}</code>
              </label>
            ))}
        </div>
        {!pr.lines.length && (
          <p>
            No changes supported by these sessions. Select another routine or
            extend the timeline.
          </p>
        )}
        <div className="row">
          <p>
            {alreadyApplied
              ? "No pending changes"
              : approved.length + " of " + pr.lines.length + " approved"}
          </p>
          <button
            className="primary"
            disabled={busy || !approved.length || alreadyApplied}
            onClick={() => commit(routine, apply(routine, approved))}
          >
            <GitMerge />
            Merge to Hevy{!live ? " · dry run" : ""}
          </button>
        </div>
        {alreadyApplied && (
          <p>
            Already applied for these workouts. Sync new sessions or roll back
            to revise.
          </p>
        )}
        {status && <b role="status">{status}</b>}
      </section>
      <section className="panel stack">
        <h2>
          <History />
          Commit history
        </h2>
        {!log.some((c) => c.before.id === id) && (
          <p>No commits for this routine on this browser.</p>
        )}
        {log
          .filter((c) => c.before.id === id)
          .map((c) => (
            <div className="row" key={c.time}>
              <div>
                {c.rollback ? "Rollback" : "Merge"} · {c.before.title}
                <p>{new Date(c.time).toLocaleString()}</p>
              </div>
              <button
                disabled={busy}
                onClick={() => commit(routine, c.before, true)}
              >
                <RotateCcw />
                Rollback
              </button>
            </div>
          ))}
      </section>
    </div>
  );
}
