import { eveChannel } from "eve/channels/eve";
import { withAuthChallenges, type AuthFn } from "eve/channels/auth";
import { createServerClient } from "@supabase/ssr";
import { Redis } from "@upstash/redis";

function cookies(header: string) {
  return header.split(";").flatMap(item => {
    const at = item.indexOf("=");
    if (at <= 0) return [];
    const name = item.slice(0, at).trim();
    if (!/^sb-[a-zA-Z0-9_-]+-auth-token(?:\.\d+)?$/.test(name)) return [];
    return [{ name, value: decodeURIComponent(item.slice(at + 1).trim()) }];
  });
}

let redis: Redis | undefined;
const increment = [
  "local n = redis.call('INCR', KEYS[1])",
  "if n == 1 then redis.call('EXPIRE', KEYS[1], 60) end",
  "return n",
].join("\n");

async function withinBudget(userId: string, request: Request) {
  if (request.method === "GET" || request.method === "HEAD") return true;
  // Leave cancellation and interaction responses available during a burst.
  const path = new URL(request.url).pathname.replace(/\/+$/, "");
  if (/\/(cancel|answer)$/.test(path)) return true;
  if (!process.env.UPSTASH_REDIS_REST_URL || !process.env.UPSTASH_REDIS_REST_TOKEN) return false;
  redis ??= Redis.fromEnv();
  const count = Number(await redis.eval(increment, ["exam-pilot:tutor:v1:" + userId], []));
  return count > 0 && count <= 30;
}

const studentAuth: AuthFn<Request> = withAuthChallenges(
  async (request) => {
    try {
      const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
      const key = process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY;
      if (!url || !key?.startsWith("sb_publishable_")) return null;
      const site = request.headers.get("sec-fetch-site");
      if (site && site !== "same-origin" && site !== "none") return null;
      const origin = request.headers.get("origin");
      if (origin && origin !== process.env.EXAM_PILOT_APP_ORIGIN) return null;
      if (!["GET","HEAD"].includes(request.method) && !origin && site !== "same-origin") return null;
      const stored = cookies(request.headers.get("cookie") ?? "");
      if (!stored.length) return null;
      const client = createServerClient(url, key, {
        cookies: { getAll: () => stored, setAll: () => {} },
      });
      // Verify the access token with Supabase. Refresh is owned by the browser client.
      const session = await client.auth.getSession();
      if (session.error || !session.data.session) return null;
      const { data, error } = await client.auth.getUser(session.data.session.access_token);
      const user = data.user;
      if (error || !user || user.is_anonymous || !user.email_confirmed_at) return null;
      if (!(await withinBudget(user.id, request))) return null;
      return {
        authenticator: "exam-pilot-supabase",
        principalId: user.id,
        principalType: "user" as const,
        attributes: { application: "exam-pilot" },
      };
    } catch {
      return null;
    }
  },
  [{ scheme: "Bearer" }],
);

export default eveChannel({
  auth: [studentAuth],
  // Eve checks membership first. No exceptions for non-members.
  sessionAccess: async () => false,
});
