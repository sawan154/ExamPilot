"use client";

import { attachStudy, openStudy, studyStorage } from "./study-sync";
import { createBrowserClient } from "@supabase/ssr";
import { usePathname } from "next/navigation";
import { useEffect, useState, type ReactNode } from "react";
import { studentProfileSchema, type StudentProfile } from "@/lib/exam-pilot/student-profile";
import { RESULT_STORAGE_KEY } from "@/lib/exam-pilot/profile-result";

function db() {
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const key = process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY;
  if (!url || !key?.startsWith("sb_publishable_")) throw Error("Missing configuration");
  return createBrowserClient(url, key);
}

type Workspace = {
  owner: string | null;
  profile: StudentProfile | null;
  version: string | null;
  result: string | null;
};
let active: Workspace | undefined;

export function currentWorkspace() {
  if (!active) throw Error("Profile is still loading.");
  return active;
}

// Only guest profiles use the old shared browser keys.
export function readExamResult() {
  if (!active) return null;
  return active.owner ? active.result : localStorage.getItem(RESULT_STORAGE_KEY);
}

async function identity() {
  const auth = db().auth;
  const session = await auth.getSession();
  if (session.error) throw session.error;
  if (!session.data.session) return null;
  const { data, error } = await auth.getUser();
  if (error || !data.user) throw Error("Sign in again to continue.");
  return data.user.id;
}

export async function saveCloudProfile(workspace: Workspace, input: StudentProfile) {
  const owner = workspace.owner;
  if (!owner || workspace !== active || await identity() !== owner) throw Error("Account changed");
  const profile = studentProfileSchema.parse(input);
  const table = db().from("student_profiles");
  const write = workspace.version
    ? table.update({ profile }).eq("user_id", owner).eq("updated_at", workspace.version)
    : table.insert({ user_id: owner, profile });
  const { data, error } = await write.select("updated_at").single();
  if (error || !data || workspace !== active) throw Error("Save failed");
  workspace.version = data.updated_at;
  workspace.profile = profile;
}

async function load(owner: string | null, editing: boolean): Promise<Workspace> {
  const state: Workspace = { owner, profile: null, version: null, result: null };
  if (!owner) return state;
  const { data, error } = await db().from("student_profiles")
    .select("profile,updated_at").eq("user_id", owner).maybeSingle();
  if (error) throw error;
  if (!data) return state;
  state.profile = studentProfileSchema.parse(data.profile);
  state.version = data.updated_at;
  if (editing) return state;
  const response = await fetch("/api/student-profile", {
    method: "POST", headers: { "Content-Type": "application/json" },
    body: JSON.stringify(state.profile), cache: "no-store",
  });
  if (!response.ok) throw Error("Calculation unavailable");
  const result = await response.json();
  if (!result.ok || !result.marks || !result.time) throw Error("Invalid calculation");
  state.result = JSON.stringify(result);
  return state;
}

function LoadProfile({ children, editing }: { children: ReactNode; editing: boolean }) {
  const [sync, setSync] = useState<"idle" | "saving" | "saved" | "offline" | "conflict">("idle");
  const [studyFailed, setStudyFailed] = useState(false);
  const [status, setStatus] = useState<"loading" | "ready" | "error">("loading");
  useEffect(() => {
    let cancelled = false;
    let detach = () => {};
    let stop = () => {};
    const restore = (e: PageTransitionEvent) => { if (e.persisted) location.reload(); };
    window.addEventListener("pageshow", restore);
    async function start() {
      try {
        const owner = await identity();
        if (cancelled) return;
        const { data } = db().auth.onAuthStateChange((_event, session) => {
          if (!cancelled && (session?.user.id ?? null) !== owner) {
            cancelled = true;
            detach();
            active = undefined;
            setStatus("loading");
            window.location.replace("/account");
          }
        });
        stop = () => data.subscription.unsubscribe();
        const workspace = await load(owner, editing);
        if (cancelled) return;
        if (new URLSearchParams(location.search).get("signedIn") === "1" && !editing) {
          if (!owner) { location.replace("/account?retry=1"); return; }
          if (!workspace.profile) { location.replace("/onboarding?mode=new"); return; }
          history.replaceState(history.state, "", "/");
        }
        if (!editing) {
          try {
            const store = await openStudy(db(), owner, workspace.profile, setSync);
            if (cancelled) { store.close(); return; }
            detach = attachStudy(store);
          } catch (error) {
            if (!cancelled) setStudyFailed(true);
            throw error;
          }
        }
        active = workspace;
        setStatus("ready");
      } catch {
        if (!cancelled) setStatus("error");
      }
    }
    void start();
    return () => {
      cancelled = true;
      detach();
      stop();
      window.removeEventListener("pageshow", restore);
      active = undefined;
    };
  }, [editing]);

  if (status === "ready") return <>
    {children}
    {sync !== "idle" && (
      <aside role="status" className="fixed bottom-4 right-4 z-50 max-w-[min(22rem,90vw)] rounded-xl border border-slate-600 bg-slate-950 p-3 text-sm text-slate-100 shadow-lg">
        {sync === "saving" && "Saving study changes…"}
        {sync === "saved" && <span className="text-emerald-300">Study changes synced</span>}
        {sync === "offline" && "Cloud save failed. Keep this tab open and retry."}
        {sync === "conflict" && "Another save reached the cloud first. Download your unsaved work before reloading."}
        {sync === "offline" && <button className="ml-3 underline" onClick={studyStorage.retry}>Retry</button>}
        {(sync === "offline" || sync === "conflict") && <button className="ml-3 underline" onClick={studyStorage.download}>Download copy</button>}
        {sync === "saved" && <button className="ml-3" aria-label="Dismiss" onClick={() => setSync("idle")}>×</button>}
      </aside>
    )}
  </>;
  return (
    <main className="grid min-h-screen place-items-center bg-[#090f1c] p-6 text-slate-100">
      {status === "loading" ? <p role="status">Opening your workspace…</p> :
        <div role="alert" className="max-w-md space-y-4">
          <h1 className="text-xl font-bold">{studyFailed ? "Could not load study history" : "Could not open your exam profile"}</h1>
          <p>Check your connection and account, then try again. No profile was replaced.</p>
          <div className="flex flex-wrap gap-5 text-indigo-300">
            <button onClick={() => location.reload()}>Retry</button>
            <a href="/account">Account</a>
            {!editing && <a href="/onboarding">Review exam details</a>}
          </div>
        </div>}
    </main>
  );
}

export function ProfileWorkspace({ children }: { children: ReactNode }) {
  const path = usePathname();
  if (path === "/account" || path?.startsWith("/auth/")) return <>{children}</>;
  const editing = path === "/onboarding";
  return <LoadProfile key={editing ? "form" : "app"} editing={editing}>{children}</LoadProfile>;
}
