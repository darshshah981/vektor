import { useEffect, useRef, useState } from "react";
import { Copy, FileUp, ExternalLink } from "lucide-react";
import { parseHealth, shortcut } from "@/lib/apple-health";
import { summarize } from "@/lib/imu";
import type { Health, SetImuSummary } from "@/lib/types";
export default function Bridge({
  modal,
  overlay,
  toggle,
  receive,
  displayHealth,
  live,
  target,
  h,
}: {
  modal: string;
  overlay: boolean;
  toggle: (v: boolean) => void;
  receive: (v: SetImuSummary) => void;
  displayHealth: (v: Health) => void;
  live: boolean;
  target: string;
  h: Health;
}) {
  const imu = modal === "imu",
    endpoint = imu ? "/api/imu/session" : "/api/health/shortcut";
  const [code, set] = useState(""),
    [status, note] = useState(""),
    [version, refresh] = useState(0);
  const input = useRef<HTMLInputElement>(null);
  const link = location.origin + (imu ? "/capture?code=" + code : endpoint);
  useEffect(() => {
    let active = true;
    fetch(endpoint)
      .then((r) => r.json())
      .then((j) => {
        if (active) {
          set(j.code || "");
          if (!j.code) note(j.error || "Pairing unavailable");
        }
      })
      .catch(() => note("Pairing unavailable"));
    return () => {
      active = false;
    };
  }, [endpoint, version]);
  useEffect(() => {
    if (!code) return;
    const id = setInterval(async () => {
      try {
        const res = await fetch(endpoint + "?code=" + code),
          { data, error } = await res.json();
        if (error) {
          note(error);
          clearInterval(id);
          return;
        }
        if (!data) return;
        if (imu) {
          if (target)
            receive({ ...summarize(data.reps), simulated: !!data.simulated });
          else note("Select a logged set before pairing.");
        } else {
          const values = shortcut(data);
          displayHealth(values);
          note("Shortcut received");
        }
      } catch {
        note("Pairing interrupted. Retrying…");
      }
    }, 1800);
    return () => clearInterval(id);
  }, [code, endpoint, imu, receive, displayHealth, target]);
  async function read(file?: File) {
    if (!file) return;
    try {
      const values = await parseHealth(file, (n) =>
        note("Reading locally · " + n + "%"),
      );
      displayHealth(values);
      note("Import complete · Only overlapping dates contribute.");
    } catch (e) {
      note(String(e));
    }
  }
  async function copy() {
    try {
      await navigator.clipboard.writeText(
        imu ? link : JSON.stringify({ url: link, code }),
      );
      note("Copied");
    } catch {
      note("Select the code and URL to copy manually.");
    }
  }
  return (
    <>
      {imu ? (
        <>
          <p>
            Choose the receiving set in Telemetry. Keep this window open until
            the set arrives. Captures replace velocity data for this set in
            memory.
          </p>
          <b>{target || "No set selected"}</b>
        </>
      ) : (
        <>
          <button
            className="drop"
            onDragOver={(e) => e.preventDefault()}
            onDrop={(e) => {
              e.preventDefault();
              void read(e.dataTransfer.files[0]);
            }}
            onClick={() => input.current?.click()}
          >
            <FileUp />
            Drop export.xml or export.zip here
          </button>
          <input
            type="file"
            ref={input}
            hidden
            accept=".xml,.zip"
            onChange={(e) => read(e.target.files?.[0])}
          />
          <p>
            Archives stay in this tab. {h.hrSamples.length.toLocaleString()} HR
            readings · {Object.keys(h.sleepDaily).length} nights ·{" "}
            {Object.keys(h.hrvDaily).length} HRV days
          </p>
          {!live && (
            <label className="flex gap-2">
              <input
                type="checkbox"
                checked={overlay}
                onChange={(e) => toggle(e.target.checked)}
              />
              Use demo Watch data
            </label>
          )}
        </>
      )}
      <small>{imu ? "PHONE" : "IOS SHORTCUT"} PAIRING · 15 MIN</small>
      <div className="row">
        <b className="branch">{code || "Connecting…"}</b>
        <button
          onClick={() => {
            set("");
            refresh(version + 1);
            note("");
          }}
        >
          Renew
        </button>
      </div>
      <p className="break-all">{link}</p>
      <button disabled={!code} onClick={copy}>
        <Copy />
        {imu ? "Copy capture link" : "Copy Shortcut configuration"}
      </button>
      {!code ? null : imu ? (
        <a className="primary" href={link} target="_blank" rel="noreferrer">
          Open capture <ExternalLink />
        </a>
      ) : (
        <>
          <p>
            Run VEKTOR Bridge with the copied configuration. Only selected JSON
            readings pass through the temporary pairing service. Setup in
            README.
          </p>
          <a
            className="primary"
            href="shortcuts://run-shortcut?name=VEKTOR%20Bridge&input=clipboard"
          >
            Run iOS Shortcut <ExternalLink />
          </a>
        </>
      )}
      <p role="status">{status}</p>
    </>
  );
}
