import { cookies } from "next/headers";
import type { Routine, Workout } from "./types";
export const idOK = (id: string) =>
  typeof id === "string" && /^[\w-]+$/.test(id);
export const options = {
  httpOnly: true,
  sameSite: "lax" as const,
  secure: process.env.HEVY_REDIRECT_URI?.startsWith("https:") ?? true,
  path: "/",
};
export function payload(r: Routine) {
  return {
    routine: {
      title: r.title,
      notes: r.notes ?? "",
      folder_id: r.folder_id ?? null,
      exercises: r.exercises.map((e) => ({
        exercise_template_id: e.exercise_template_id,
        superset_id: e.superset_id ?? null,
        notes: e.notes ?? "",
        rest_seconds: e.rest_seconds ?? null,
        sets: e.sets.map((s) => ({
          type: s.type,
          weight_kg: s.weight_kg ?? null,
          reps: s.reps ?? null,
          distance_meters: s.distance_meters ?? null,
          duration_seconds: s.duration_seconds ?? null,
          custom_metric: s.custom_metric ?? null,
          rep_range: s.rep_range
            ? { start: s.rep_range.start, end: s.rep_range.end }
            : null,
        })),
      })),
    },
  };
}
export async function client() {
  const token = (await cookies()).get("hevy_access")?.value;
  const key =
    process.env.NODE_ENV === "development"
      ? process.env.HEVY_PERSONAL_API_KEY
      : undefined;
  if (!token && !key) return null;
  async function call<T>(
    path: string,
    method = "GET",
    body?: Blob | string,
  ): Promise<T> {
    const headers = new Headers(
      token ? { Authorization: "Bearer " + token } : { "api-key": key! },
    );
    if (body)
      headers.set(
        "Content-Type",
        typeof body === "string" ? "application/json" : "image/png",
      );
    const res = await fetch("https://api.hevyapp.com/v1/" + path, {
      method,
      body,
      headers,
      cache: "no-store",
      signal: AbortSignal.timeout(20000),
    });
    if (!res.ok)
      throw Error(
        "Hevy returned " + res.status + ". Check permissions or reconnect.",
      );
    return res.status === 204 ? (null as T) : res.json();
  }
  async function list<T>(name: string) {
    const items: T[] = [];
    for (let page = 1; ; page++) {
      const data = await call<{ page_count: number } & Record<string, T[]>>(
        name + "?pageSize=10&page=" + page,
      );
      items.push(...data[name]);
      if (!(page < data.page_count)) return items;
    }
  }
  return {
    workouts: () => list<Workout>("workouts"),
    routines: () => list<Routine>("routines"),
    events: (since: string) =>
      call<{
        events: (
          | { type: "updated"; workout: Workout }
          | { type: "deleted"; id: string }
        )[];
      }>("workouts/events?since=" + encodeURIComponent(since)),
    folders: () => list<{ id: number; title: string }>("routine_folders"),
    templates: () =>
      list<{ id: string; title: string; primary_muscle_group: string }>(
        "exercise_templates",
      ),
    history: (id: string) =>
      call<{ exercise_history: unknown[] }>(
        "exercise_history/" + encodeURIComponent(id),
      ),
    async update(before: Routine, after: Routine) {
      const path = "routines/" + before.id;
      const current = await call<{ routine: Routine }>(path);
      if (
        JSON.stringify(payload(current.routine)) !==
        JSON.stringify(payload(before))
      )
        throw Error("Routine changed on Hevy. Sync before editing.");
      return call(path, "PUT", JSON.stringify(payload(after)));
    },
    upload: (id: string, image: Blob) =>
      call("workouts/" + id + "/images", "POST", image),
  };
}
export const error = (error: string, status = 400) =>
  Response.json({ error }, { status });
export async function safely(fn: () => Promise<Response>) {
  try {
    return await fn();
  } catch (e) {
    return error(e instanceof Error ? e.message : "Request failed", 502);
  }
}
export function sameOrigin(req: Request) {
  const origin = req.headers.get("origin");
  return (
    !origin ||
    origin === new URL(req.url).origin ||
    origin === process.env.NEXT_PUBLIC_APP_URL
  );
}
