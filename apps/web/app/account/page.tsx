"use client";

import { createBrowserClient } from "@supabase/ssr";
import { useEffect, useState, type FormEvent } from "react";
import Link from "next/link";
import { GraduationCap } from "lucide-react";

function client() {
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const key = process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY;
  if (!url || !key?.startsWith("sb_publishable_")) throw Error("Missing configuration");
  return createBrowserClient(url, key);
}

const button = "w-full rounded-xl px-4 py-3 text-sm font-semibold disabled:opacity-50 ";
const field = "mt-2 w-full rounded-lg border border-slate-600 bg-slate-950 px-3 py-3 text-base text-white focus:outline-indigo-400";

export default function AccountPage() {
  const [email, setEmail] = useState("");
  const [register, setRegister] = useState(false);
  const [busy, setBusy] = useState(true);
  const [message, setMessage] = useState("");
  const [google, setGoogle] = useState(false);
  useEffect(() => {
    let active = true;
    async function check() {
      try {
        const auth = client().auth;
        const { data, error } = await auth.getSession();
        if (error) throw error;
        if (data.session) {
          const response = await fetch("/api/account", { cache: "no-store" });
          if (!response.ok || !(await response.json()).verified) throw Error("Unverified");
          if (active) setEmail(data.session.user.email || "Verified account");
        }
        if (active && new URLSearchParams(window.location.search).has("retry")) {
          setMessage("The link could not be verified. Try signing in again in this browser.");
        }
        if (active) setGoogle(process.env.NEXT_PUBLIC_ENABLE_GOOGLE === "true");
      } catch {
        if (active) setMessage("Could not verify your account. Check the connection and Supabase settings.");
      } finally {
        if (active) setBusy(false);
      }
    }
    void check();
    return () => { active = false; };
  }, []);

  async function perform(action: "login" | "register" | "google" | "logout", form?: FormData) {
    if (busy) return;
    setBusy(true);
    setMessage("");
    try {
      const auth = client().auth;
      const redirectTo = window.location.origin + "/auth/callback";
      if (action === "logout") {
        const { error } = await auth.signOut({ scope: "local" });
        if (error) throw error;
      } else if (action === "google") {
        const { error } = await auth.signInWithOAuth({ provider: "google", options: { redirectTo } });
        if (error) throw error;
        return;
      } else {
        const credentials = {
          email: String(form?.get("email") ?? "").trim(),
          password: String(form?.get("password") ?? ""),
        };
        const { data, error } = action === "register"
          ? await auth.signUp({ ...credentials, options: { emailRedirectTo: redirectTo } })
          : await auth.signInWithPassword(credentials);
        if (error) {
          setMessage(error.status === 429 ? "Too many attempts. Wait before trying again." :
            action === "register" ? "Registration failed. Check your email and password requirements." :
            "Check your details and confirm your email before signing in.");
          return;
        }
        if (!data.session) {
          setMessage("Check your inbox. Open the confirmation link in this browser, then sign in.");
          return;
        }
      }
      window.location.replace(action === "logout" ? "/account" : "/?signedIn=1");
    } catch {
      setMessage("Request failed. Check your connection and account settings, then try again.");
    } finally {
      setBusy(false);
    }
  }

  function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    void perform(register ? "register" : "login", new FormData(event.currentTarget));
  }

  return (
    <main className="grid min-h-screen place-items-center bg-[#090f1c] p-5 text-slate-100">
      <section className="w-full max-w-md rounded-3xl border border-slate-700 bg-[#111b2e] p-6 shadow-xl md:p-9">
        <Link href="/" className="inline-flex items-center gap-2 font-semibold text-indigo-300">
          <GraduationCap aria-hidden="true" /> ExamPilot
        </Link>
        <h1 className="mt-6 text-3xl font-bold tracking-tight">
          {email ? "Your account" : register ? "Create an account" : "Sign in"}
        </h1>
        {email ? (
          <div className="mt-6 space-y-5">
            <p className="break-all text-emerald-300">Signed in as {email}</p>
            <a href="/?signedIn=1" className={button + "block bg-indigo-600 text-center hover:bg-indigo-500"}>
              Continue to my workspace
            </a>
            <button type="button" disabled={busy} onClick={() => void perform("logout")}
              className={button + "border border-slate-600 hover:bg-slate-800"}>Sign out on this device</button>
          </div>
        ) : (
          <form className="mt-6 space-y-4" onSubmit={submit} method="post">
            <label className="block text-sm">Email
              <input className={field} required type="email" name="email" autoComplete="email" />
            </label>
            <label className="block text-sm">Password
              <input className={field} required type="password" name="password" minLength={register ? 8 : undefined}
                autoComplete={register ? "new-password" : "current-password"} />
            </label>
            <button className={button + "bg-indigo-600 hover:bg-indigo-500"} disabled={busy}>
              {busy ? "Please wait..." : register ? "Create account" : "Sign in"}
            </button>
            {google && <button type="button" className={button + "border border-slate-600 hover:bg-slate-800"}
              disabled={busy} onClick={() => void perform("google")}>Continue with Google</button>}
            <button className="text-sm text-indigo-300 hover:underline" type="button" disabled={busy}
              onClick={() => { setRegister(!register); setMessage(""); }}>
              {register ? "Already registered? Sign in" : "New here? Create an account"}
            </button>
          </form>
        )}
        {message && <p role="status" className="mt-4 text-sm text-amber-200">{message}</p>}
        <div className="mt-6 border-t border-slate-700 pt-5 text-sm">
          <Link href="/" className="text-indigo-200 hover:underline">Dashboard</Link>
          {!email && <Link href="/onboarding?mode=demo" className="ml-5 text-indigo-200 hover:underline">Try demo</Link>}
          <p className="mt-3 text-xs leading-relaxed text-slate-400">
            Your saved exam profile syncs across devices when you sign in. Other study data
            may remain visible on this browser after sign-out. Use a private window on shared devices.
          </p>
        </div>
      </section>
    </main>
  );
}
