import type { SupabaseClient } from "@supabase/supabase-js";

const prefixes = {
  chapters: "exam-pilot.planning.chapters.v1:",
  plans: "exam-pilot.planning.plans.v1:",
  history: "exam-pilot.practice.history.v1:",
};
type Kind = keyof typeof prefixes;
type Data = Partial<Record<Kind, {profileKey: string}>>;
type Status = "saving" | "saved" | "offline" | "conflict" | "idle";
type Store = {
  getItem(key: string): string | null;
  setItem(key: string, value: string): void;
  retry(): void;
  download(): void;
  close(): void;
};
let current: Store | undefined;
export const studyStorage = {
  getItem(key: string) {
    if (!current) return null;
    return current.getItem(key);
  },
  setItem(key: string, value: string) {
    if (!current) throw Error("Please open your exam profile first.");
    current.setItem(key, value);
  },
  retry() { current?.retry(); },
  download() { current?.download(); },
};
export function attachStudy(store: Store) {
  current = store;
  return () => {
    if (current === store) current = undefined;
    store.close();
  };
}
export async function openStudy(
  db: SupabaseClient, owner: string | null, profile: {studentName:string;subject:string;examTime:string} | null,
  notify: (state: Status) => void
): Promise<Store> {
  const noop = () => {};
  if (!owner) return {
    getItem: key => localStorage.getItem(key),
    setItem: (key, value) => localStorage.setItem(key, value),
    retry: noop, download: noop, close: noop,
  };
  if (!profile) return {
    getItem: () => null,
    setItem: () => { throw Error("Save your exam profile first."); },
    retry: noop, download: noop, close: noop,
  };
  const key = JSON.stringify([profile.studentName, profile.subject, profile.examTime]);
  const bytes = await crypto.subtle.digest("SHA-256", new TextEncoder().encode(key));
  const exam = Array.from(new Uint8Array(bytes), b => b.toString(16).padStart(2, "0")).join("");
  const kinds = Object.keys(prefixes) as Kind[];
  const field = (name: string) => kinds.find(k => prefixes[k] + encodeURIComponent(key) === name);
  const table = () => db.from("study_workspaces");
  const { data: row, error } = await table().select("revision,content")
    .eq("user_id",owner).eq("exam_id",exam).maybeSingle();
  if (error) throw error;
  let revision: number = row?.revision ?? 0;
  let content: Data = row?.content ?? {};
  if (Object.keys(content).some(k => !kinds.includes(k as Kind) || content[k as Kind]?.profileKey !== key)) {
    throw Error("Stored study profile mismatch.");
  }
  let busy = false, dirty = false, closed = false, blocked = false;
  const warn = (event: BeforeUnloadEvent) => {
    if (dirty || busy) { event.preventDefault(); event.returnValue = true; }
  };
  const guard = (event: MouseEvent) => {
    if (!(dirty || busy) || !(event.target instanceof Element)) return;
    const anchor = event.target.closest("a");
    if (anchor && !anchor.download && anchor.target !== "_blank" &&
        !window.confirm("Changes are still unsaved. Leave and lose them?")) {
      event.preventDefault();
      event.stopPropagation();
    }
  };
  function protect() {
    window.addEventListener("beforeunload",warn);
    document.addEventListener("click",guard,true);
  }
  function release() {
    window.removeEventListener("beforeunload",warn);
    document.removeEventListener("click",guard,true);
  }
  async function flush() {
    if (busy || closed || blocked || !dirty) return;
    busy = true;
    notify("saving");
    try {
      while (dirty && !closed) {
        dirty = false;
        const snapshot = content;
        const query = revision
          ? table().update({ content: snapshot }).eq("user_id",owner).eq("exam_id",exam).eq("revision",revision)
          : table().insert({user_id:owner, exam_id:exam, content:snapshot});
        const write = await query.select("revision").maybeSingle();
        if (closed) return;
        if (write.error?.code === "23505" || (!write.error && !write.data)) {
          blocked = true;
          dirty = true;
          notify("conflict");
          return;
        }
        if (write.error || !write.data) throw Error("Write failed");
        revision = write.data.revision;
      }
      if (!closed) { release(); notify("saved"); }
    } catch {
      dirty = true;
      if (!closed) notify("offline");
    } finally { busy = false; }
  }
  return {
    getItem(name) {
      const kind = field(name);
      return kind && content[kind] ? JSON.stringify(content[kind]) : null;
    },
    setItem(name, value) {
      const kind = field(name);
      if (!kind || closed) throw Error("Open the matching exam profile before saving.");
      if (blocked) throw Error("Save a copy and reload the newer cloud version.");
      const parsed = JSON.parse(value);
      if (parsed?.profileKey !== key) throw Error("Exam mismatch.");
      content = { ...content, [kind]: parsed };
      dirty = true;
      protect();
      void flush();
    },
    retry() { void flush(); },
    download() {
      const address = URL.createObjectURL(new Blob([JSON.stringify(content, null, 2)], {type:"application/json"}));
      const link = document.createElement("a");
      link.download = "ExamPilot-unsaved-study-data.json";
      link.href = address;
      link.click();
      setTimeout(() => URL.revokeObjectURL(address), 10000);
    },
    close() { closed = true; release(); },
  };
}
