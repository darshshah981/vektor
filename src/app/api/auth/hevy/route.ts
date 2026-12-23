import { cookies } from "next/headers";
import { NextResponse } from "next/server";
import { error, options } from "@/lib/hevy";
export async function GET() {
  const {
    HEVY_CLIENT_ID: client_id,
    HEVY_CLIENT_SECRET: secret,
    HEVY_REDIRECT_URI: redirect_uri,
  } = process.env;
  if (!client_id || client_id.startsWith("your_") || !secret || !redirect_uri)
    return error(
      "Demo mode · Configure HEVY_CLIENT_ID, HEVY_CLIENT_SECRET and HEVY_REDIRECT_URI in .env.local to connect.",
      503,
    );
  const state = crypto.randomUUID();
  (await cookies()).set("hevy_state", state, { ...options, maxAge: 600 });
  return NextResponse.redirect(
    "https://hevy.com/oauth/authorize?" +
      new URLSearchParams({ client_id, state, redirect_uri }),
  );
}
