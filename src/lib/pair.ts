import { randomBytes } from "node:crypto";
type Entry = { until: number; data?: unknown };
const entries = new Map<string, Entry>();
export function pair(layer: string) {
  function prune() {
    for (const [k, v] of entries) if (v.until < Date.now()) entries.delete(k);
  }
  function reply(body: unknown, status = 200) {
    return Response.json(body, {
      status,
      headers: { "Cache-Control": "no-store" },
    });
  }
  return {
    async GET(req: Request) {
      prune();
      const code = new URL(req.url).searchParams.get("code")?.toUpperCase();
      if (!code) {
        if (entries.size >= 2048) return reply({ error: "Busy" }, 429);
        const key = randomBytes(5).toString("hex").toUpperCase();
        entries.set(layer + key, { until: Date.now() + 900000 });
        setTimeout(() => entries.delete(layer + key), 900000).unref();
        return reply({ code: key });
      }
      const entry = entries.get(layer + code);
      if (!entry) return reply({ error: "Pairing expired" }, 404);
      const data = entry.data ?? null;
      delete entry.data;
      return reply({ data });
    },
    async POST(req: Request) {
      prune();
      if (Number(req.headers.get("content-length")) > 2000000)
        return reply({ error: "Payload too large" }, 413);
      const body = await req.json().catch(() => null);
      const entry = entries.get(layer + String(body?.code).toUpperCase());
      if (!entry) return reply({ error: "Invalid or expired code" }, 404);
      const data = body.data;
      if (
        !data ||
        typeof data !== "object" ||
        JSON.stringify(data).length > 2000000
      )
        return reply({ error: "Expected data object" }, 400);
      if (
        layer === "imu" &&
        (!Array.isArray(data.reps) ||
          !data.reps.length ||
          data.reps.length > 500 ||
          data.reps.some(
            (r: Record<string, number>) =>
              !r ||
              r.velocity <= 0 ||
              ["velocity", "peak", "ecc", "conc", "pause", "wobble"].some(
                (k) => !Number.isFinite(r[k]),
              ),
          ))
      )
        return reply({ error: "Invalid reps" }, 400);
      entry.data = data;
      return reply({ ok: true });
    },
  };
}
