import { createServerClient } from "@supabase/ssr";
import { NextRequest, NextResponse } from "next/server";

export async function GET(request: NextRequest) {
  const code = request.nextUrl.searchParams.get("code");
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const key = process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY;
  function redirect(path: string) {
    return new NextResponse(null, { status: 303, headers: {
      Location: path, "Cache-Control": "private, no-store", "Referrer-Policy": "no-referrer",
    } });
  }
  const failed = () => redirect("/account?retry=1");
  if (!code || !url || !key?.startsWith("sb_publishable_")) return failed();
  try {
    const response = redirect("/?signedIn=1");
    const client = createServerClient(url, key, {
      cookies: {
        getAll: () => request.cookies.getAll(),
        setAll(items) {
          for (const { name, value, options } of items) response.cookies.set(name, value, options);
        },
      },
    });
    const { error } = await client.auth.exchangeCodeForSession(code);
    return error ? failed() : response;
  } catch {
    return failed();
  }
}
