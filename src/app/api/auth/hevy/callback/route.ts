import { cookies } from "next/headers";
import { NextResponse } from "next/server";
import { error, options, safely } from "@/lib/hevy";
export async function GET(req: Request) {
  const jar = await cookies(),
    query = new URL(req.url).searchParams,
    code = query.get("code"),
    state = jar.get("hevy_state")?.value;
  jar.delete("hevy_state");
  if (!code || !state || query.get("state") !== state)
    return error("Connection cancelled or expired. Return to VEKTOR to retry.");
  return safely(async () => {
    const res = await fetch("https://hevy.com/api/token", {
      method: "POST",
      body: new URLSearchParams({
        client_id: process.env.HEVY_CLIENT_ID!,
        client_secret: process.env.HEVY_CLIENT_SECRET!,
        code,
        grant_type: "authorization_code",
      }),
    });
    if (!res.ok)
      return error("Hevy declined the exchange. Reconnect to try again.", 401);
    const token = await res.json();
    if (!token.access_token) return error("Missing access token", 401);
    jar.set("hevy_access", token.access_token, {
      ...options,
      maxAge: token.expires_in || 3600,
    });
    return NextResponse.redirect(
      new URL("/?sync=1", process.env.HEVY_REDIRECT_URI),
    );
  });
}
