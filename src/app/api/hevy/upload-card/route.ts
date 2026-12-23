import { client, error, idOK, safely, sameOrigin } from "@/lib/hevy";
export async function POST(req: Request) {
  if (!sameOrigin(req)) return error("Origin mismatch", 403);
  const data = await req.formData().catch(() => null),
    id = String(data?.get("id") ?? ""),
    image = data?.get("image");
  if (
    !idOK(id) ||
    !(image instanceof Blob) ||
    image.type !== "image/png" ||
    !image.size ||
    image.size > 10000000
  )
    return error("Expected workout ID and PNG up to 10 MB");
  if (data?.get("live") !== "true") return Response.json({ dryRun: true, id });
  const api = await client();
  if (!api) return error("Session expired. Reconnect to upload.", 401);
  return safely(async () => {
    await api.upload(id, image);
    return Response.json({ dryRun: false, id });
  });
}
