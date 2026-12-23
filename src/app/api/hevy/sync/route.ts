import { client, safely } from "@/lib/hevy";
export async function GET() {
  const api = await client();
  if (!api)
    return Response.json({
      live: false,
      message: "Demo mode. Connect Hevy or set a local development API key.",
      configured:
        !!process.env.HEVY_CLIENT_ID &&
        !process.env.HEVY_CLIENT_ID.startsWith("your_") &&
        !!process.env.HEVY_CLIENT_SECRET &&
        !!process.env.HEVY_REDIRECT_URI,
    });
  return safely(async () => {
    const [workouts, routines] = await Promise.all([
      api.workouts(),
      api.routines(),
    ]);
    for (const w of workouts) {
      const start = Date.parse(w.start_time),
        sets = w.exercises.flatMap((e) => e.sets),
        slot = (Date.parse(w.end_time) - start) / sets.length;
      sets.forEach((s, i) => {
        const raw = s as typeof s & { start_time?: string; end_time?: string };
        s.start = raw.start_time
          ? Date.parse(raw.start_time)
          : start + i * slot;
        s.end = raw.end_time
          ? Date.parse(raw.end_time)
          : s.start + Math.min(slot * 0.55, (s.reps || 10) * 3 * 1000);
      });
      sets.forEach(
        (s, i) => (s.restEnd = sets[i + 1]?.start ?? Date.parse(w.end_time)),
      );
    }
    return Response.json(
      { live: true, workouts, routines },
      { headers: { "Cache-Control": "no-store" } },
    );
  });
}
