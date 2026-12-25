import { createServerClient } from "@supabase/ssr";
import { NextRequest, NextResponse } from "next/server";

export async function GET(request: NextRequest) {
  const headers = { "Cache-Control": "private, no-store" };
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const key = process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY;
  const unavailable = () => NextResponse.json({ error: "Unavailable" }, { status: 503, headers });
  if (!url || !key?.startsWith("sb_publishable_")) return unavailable();
  try {
    const reply = NextResponse.json({ verified: true }, { headers });
    const client = createServerClient(url, key, {
      cookies: {
        getAll: () => request.cookies.getAll(),
        setAll(items) {
          for (const { name, value, options } of items) reply.cookies.set(name, value, options);
        },
      },
    });
    const { data, error } = await client.auth.getUser();
    if (error || !data.user) {
      return NextResponse.json({ verified: false }, { status: 401, headers });
    }
    return reply;
  } catch {
    return unavailable();
  }
}
