import { client, error, idOK, safely, sameOrigin } from "@/lib/hevy";
export async function POST(req: Request) {
  if (!sameOrigin(req)) return error("Origin mismatch", 403);
  const body = await req.json().catch(() => null);
  const { before, after, live } = body || {};
  if (!idOK(before?.id) || before.id !== after?.id || !after.exercises?.length)
    return error("Invalid routine snapshot");
  const api = await client();
  if (live !== true) return Response.json({ dryRun: true, id: after.id });
  if (!api) return error("Session expired. Reconnect to merge.", 401);
  return safely(async () => {
    await api.update(before, after);
    return Response.json({ dryRun: false, id: after.id });
  });
}
