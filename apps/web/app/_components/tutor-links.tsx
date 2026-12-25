"use client";

import { useEffect, useState } from "react";
import { createBrowserClient } from "@supabase/ssr";
import { currentWorkspace } from "@/lib/exam-pilot/profile-workspace";

function client() {
  return createBrowserClient(process.env.NEXT_PUBLIC_SUPABASE_URL!, process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY!);
}
type Entry = { session_id: string; created_at: string };
const eventName = "exam-pilot:tutor-links";
export function rememberLink(owner: string, session: string) {
  if (!/^[A-Za-z0-9_-]{1,160}$/.test(session)) return;
  void (async () => {
    try {
      const { error } = await client().from("tutor_links").insert({user_id:owner, session_id:session});
      if (error && error.code !== "23505") throw error;
      window.dispatchEvent(new Event(eventName));
    } catch {
      window.dispatchEvent(new Event(eventName + ":failed"));
    }
  })();
}

export function TutorLinks() {
  const owner = currentWorkspace().owner;
  const [entries,setEntries] = useState<Entry[]>([]);
  const [error,setError] = useState("");
  useEffect(() => {
    if (!owner) return;
    let active = true;
    function failed() { if (active) setError("Recent chat links could not sync."); }
    async function load() {
      try {
        const {data,error} = await client().from("tutor_links").select("session_id,created_at")
          .eq("user_id",owner!).order("created_at",{ascending:false}).limit(12);
        if (error || !data) throw error;
        if (active) { setEntries(data as Entry[]); setError(""); }
      } catch { failed(); }
    }
    void load();
    window.addEventListener(eventName,load);
    window.addEventListener(eventName+":failed",failed);
    return () => {
      active=false;
      window.removeEventListener(eventName,load);
      window.removeEventListener(eventName+":failed",failed);
    };
  },[owner]);
  return (
    <details className="relative text-sm">
      <summary className="cursor-pointer text-indigo-400">{error ? "Sync issue" : "Recent chats"}</summary>
      <div className="absolute right-0 top-8 z-50 max-h-72 w-64 overflow-auto rounded-xl border border-slate-700 bg-slate-950 p-3 text-slate-100 shadow-lg">
        <a className="block p-2 text-indigo-300" href="/s">Start a new chat</a>
        {error && <p role="alert" className="p-2 text-amber-300">{error}</p>}
        {!error && !entries.length && <p className="p-2">No saved chats yet.</p>}
        {entries.map(item=>(
          <a key={item.session_id} className="block rounded-lg p-2 hover:bg-slate-800"
             href={"/s/"+encodeURIComponent(item.session_id)}>
            {new Date(item.created_at).toLocaleString()} · {item.session_id.slice(-5)}
          </a>
        ))}
      </div>
    </details>
  );
}
