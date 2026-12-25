"use client";

import { currentWorkspace, saveCloudProfile } from "@/lib/exam-pilot/profile-workspace";
import { useEffect, useState } from "react";
import type { FormEvent } from "react";
import Link from "next/link";

import {
  ArrowLeft,
  GraduationCap,
  CalendarDays,
  Plus,
  Trash2,
  Calculator,
  AlertTriangle,
  CheckCircle2,
} from "lucide-react";

import {
  commitmentCategories,
  studentProfileSchema,
  PROFILE_STORAGE_KEY,
  type StudentProfile,
  type CommitmentCategory,
} from "@/lib/exam-pilot/student-profile";

import {
  RESULT_STORAGE_KEY,
  type ProfileResult,
} from "@/lib/exam-pilot/profile-result";

import {
  snehaProfile,
} from "@/lib/demo/sneha-profile";

const inputClass =
  "w-full rounded-lg border border-slate-700 " +
  "bg-[#0d1525] px-3 py-3 text-sm text-slate-100 " +
  "outline-none focus:border-indigo-400";

const panelClass =
  "rounded-2xl border border-slate-800 " +
  "bg-[#111b2e] p-5 md:p-6";

function toLocalInput(value: string) {
  const date = new Date(value);

  if (Number.isNaN(date.getTime())) return "";

  const local = new Date(
    date.getTime() -
      date.getTimezoneOffset() * 60_000,
  );

  return local.toISOString().slice(0, 16);
}

function toIso(value: string) {
  const date = new Date(value);

  return Number.isNaN(date.getTime())
    ? ""
    : date.toISOString();
}

function emptyProfile(): StudentProfile {
  const now = new Date();

  const exam = new Date(
    now.getTime() + 48 * 60 * 60 * 1000,
  );

  return {
    studentName: "",
    subject: "",
    currentTime: now.toISOString(),
    examTime: exam.toISOString(),
    internalObtained: 0,
    internalMaximum: 30,
    externalMaximum: 70,
    passingTotal: 40,
    targetTotal: 60,
    additionalBufferMinutes: 0,
    commitments: [],
  };
}

function Field({
  label,
  children,
}: {
  label: string;
  children: React.ReactNode;
}) {
  return (
    <label className="block space-y-2">
      <span className="text-sm text-slate-300">
        {label}
      </span>

      {children}
    </label>
  );
}

export function StudentOnboarding() {
  const [profile, setProfile] =
    useState<StudentProfile>(emptyProfile);

  const [result, setResult] =
    useState<ProfileResult | null>(null);

  const [loading, setLoading] = useState(false);

  const [error, setError] = useState("");

  const [saved, setSaved] = useState(false);

  const workspace = currentWorkspace();
  const signedIn = Boolean(workspace.owner);
  const [ready, setReady] = useState(false);
  const demo = profile.studentName === snehaProfile.studentName &&
    profile.subject === snehaProfile.subject &&
    Date.parse(profile.currentTime) === Date.parse(snehaProfile.currentTime) &&
    Date.parse(profile.examTime) === Date.parse(snehaProfile.examTime);

  useEffect(() => {
    try {
      const mode = new URLSearchParams(window.location.search).get("mode");
      if (mode === "new") {
        setProfile(emptyProfile());
        return;
      }
      if (workspace.owner) {
        setProfile(workspace.profile ?? emptyProfile());
        return;
      }
      if (mode === "demo") {
        setProfile(structuredClone(snehaProfile));
        return;
      }
      const stored = localStorage.getItem(
        PROFILE_STORAGE_KEY,
      );

      if (!stored) return;

      const parsed = studentProfileSchema.safeParse(
        JSON.parse(stored),
      );

      if (parsed.success) {
        setProfile(parsed.data);
      }
    } catch {
      setError("Could not restore the saved profile. Check browser storage or start a new profile.");
    } finally {
      setReady(true);
    }
  }, [workspace]);

  function update<K extends keyof StudentProfile>(
    key: K,
    value: StudentProfile[K],
  ) {
    setProfile((previous) => ({
      ...previous,
      [key]: value,
    }));

    setResult(null);
    setSaved(false);
    setError("");
  }

  function loadDemo() {
    setProfile(structuredClone(snehaProfile));
    setResult(null);
    setSaved(false);
    setError("");
  }

  function resetProfile() {
    setProfile(emptyProfile());
    setResult(null);
    setSaved(false);
    setError("");
  }

  function addCommitment() {
    const start = new Date(
      profile.currentTime,
    );

    const end = new Date(
      start.getTime() + 60 * 60 * 1000,
    );

    if (Number.isNaN(start.getTime())) {
      setError("Enter a valid preparation start time.");
      return;
    }

    update("commitments", [
      ...profile.commitments,
      {
        name: "",
        start: start.toISOString(),
        end: end.toISOString(),
        category: "academic",
      },
    ]);
  }

  function updateCommitment(
    index: number,
    key: "name" | "start" | "end" | "category",
    value: string,
  ) {
    const commitments = profile.commitments.map(
      (commitment, i) =>
        i === index
          ? { ...commitment, [key]: value }
          : commitment,
    );

    update("commitments", commitments);
  }

  function removeCommitment(index: number) {
    update(
      "commitments",
      profile.commitments.filter(
        (_, i) => i !== index,
      ),
    );
  }

  async function calculate(
    event: FormEvent<HTMLFormElement>,
  ) {
    event.preventDefault();

    setLoading(true);
    setError("");
    setSaved(false);
    setResult(null);

    try {
      const validated =
        studentProfileSchema.parse(profile);

      const response = await fetch(
        "/api/student-profile",
        {
          method: "POST",

          headers: {
            "Content-Type": "application/json",
          },

          body: JSON.stringify(validated),
        },
      );

      const data = await response.json();

      if (!response.ok || data.ok !== true) {
        throw new Error(
          data.error ?? "Calculation failed.",
        );
      }

      setResult(data as ProfileResult);
    } catch (cause) {
      setError(
        cause instanceof Error
          ? cause.message
          : "Unable to calculate profile.",
      );
    } finally {
      setLoading(false);
    }
  }

  async function saveProfile() {
    if (!result || loading) return;
    if (signedIn) {
      if (demo) { setError("Use the guest workspace to save the demo."); return; }
      if (workspace.profile && JSON.stringify(workspace.profile) !== JSON.stringify(result.profile)
          && !window.confirm("Replace the exam details saved to your account?")) return;
      setLoading(true);
      setError("");
      try {
        await saveCloudProfile(workspace, result.profile);
        window.location.replace("/");
      } catch {
        setError("Could not save to your account. Check your connection. If another device changed this profile, reload before editing.");
        setLoading(false);
      }
      return;
    }

    try {
      const existing = localStorage.getItem(PROFILE_STORAGE_KEY);
      const previousResult = localStorage.getItem(RESULT_STORAGE_KEY);
      if ((existing || previousResult) && existing !== JSON.stringify(result.profile)) {
        const message = demo
          ? "Replace the saved profile in this browser with the fictional demo?"
          : "Replace the saved exam profile in this browser with these details?";
        if (!window.confirm(message)) return;
      }
      localStorage.setItem(
        PROFILE_STORAGE_KEY,
        JSON.stringify(result.profile),
      );

      try {
        localStorage.setItem(RESULT_STORAGE_KEY, JSON.stringify(result));
      } catch (cause) {
        if (existing === null) localStorage.removeItem(PROFILE_STORAGE_KEY);
        else localStorage.setItem(PROFILE_STORAGE_KEY, existing);
        throw cause;
      }

      setSaved(true);
      setError("");
    } catch {
      setError(
        "Unable to save profile in this browser.",
      );
    }
  }

  if (!ready) {
    return (
      <main className="min-h-screen bg-[#090f1c] p-8 text-slate-200" role="status">
        Loading your exam settings...
      </main>
    );
  }

  const numericFields = [
    ["internalObtained", "Internal marks obtained"],
    ["internalMaximum", "Maximum internal marks"],
    ["externalMaximum", "Maximum external marks"],
    ["passingTotal", "Overall passing marks"],
    ["targetTotal", "Overall target marks"],
    ["additionalBufferMinutes", "Additional buffer (minutes)"],
  ] as const;

  return (
    <main className="min-h-screen bg-[#090f1c] text-slate-100">
      <div className="mx-auto max-w-5xl space-y-6 p-5 md:p-8">

        <Link
          href="/"
          className="inline-flex items-center gap-2 text-sm text-indigo-300"
        >
          <ArrowLeft size={17} />
          Back to dashboard
        </Link>

        <header className="flex flex-wrap items-center justify-between gap-4">
          <div>
            <div className="mb-3 flex items-center gap-2 text-indigo-400">
              <GraduationCap size={24} />
              ExamPilot
            </div>

            <h1 className="text-3xl font-bold">
              {demo ? "Explore the Control Systems demo" : "Set up your exam"}
            </h1>

            <p className="mt-2 text-sm text-slate-400">
              {demo ? "Review the sample marks and schedule below." :
                "Add your marks, exam date and commitments to calculate your study time."}
            </p>
          </div>

          <div className="flex flex-wrap gap-2">
            <button
              type="button"
              hidden={signedIn}
              onClick={loadDemo}
              disabled={loading}
              className="rounded-lg bg-indigo-600 px-4 py-3 text-sm font-semibold"
            >
              Try demo
            </button>

            <button
              type="button"
              onClick={resetProfile}
              disabled={loading}
              className="rounded-lg border border-slate-700 px-4 py-3 text-sm"
            >
              New profile
            </button>
          </div>
        </header>

        {demo && (
          <div className="rounded-xl border border-indigo-500/30 bg-indigo-500/10 p-4 text-sm text-indigo-200">
            This fictional example uses fixed dates. Calculate the results and
            save the demo profile to explore the dashboard. Choose New profile
            to enter your own exam details.
          </div>
        )}

        <form
          onSubmit={calculate}
          className="space-y-6"
        >
          <fieldset
            disabled={loading}
            className="space-y-6"
          >

            <section className={panelClass}>
              <h2 className="mb-5 text-lg font-semibold">
                Student and examination
              </h2>

              <div className="grid gap-4 md:grid-cols-2">

                <Field label="Student name">
                  <input
                    required
                    maxLength={100}
                    className={inputClass}
                    value={profile.studentName}
                    onChange={(e) =>
                      update(
                        "studentName",
                        e.target.value,
                      )
                    }
                  />
                </Field>

                <Field label="Subject">
                  <input
                    required
                    maxLength={200}
                    className={inputClass}
                    value={profile.subject}
                    onChange={(e) =>
                      update(
                        "subject",
                        e.target.value,
                      )
                    }
                  />
                </Field>

                <Field label="Preparation start">
                  <input
                    required
                    type="datetime-local"
                    className={inputClass}
                    value={toLocalInput(
                      profile.currentTime,
                    )}
                    onChange={(e) =>
                      update(
                        "currentTime",
                        toIso(e.target.value),
                      )
                    }
                  />
                </Field>

                <Field label="Examination time">
                  <input
                    required
                    type="datetime-local"
                    className={inputClass}
                    value={toLocalInput(
                      profile.examTime,
                    )}
                    onChange={(e) =>
                      update(
                        "examTime",
                        toIso(e.target.value),
                      )
                    }
                  />
                </Field>

              </div>

              <p className="mt-4 text-xs text-slate-500">
                Dates are displayed in your device's
                local timezone.
              </p>
            </section>

            <section className={panelClass}>
              <h2 className="mb-5 text-lg font-semibold">
                Marks and study requirements
              </h2>

              <div className="grid gap-4 md:grid-cols-3">
                {numericFields.map(([key, label]) => (
                  <Field key={key} label={label}>
                    <input
                      required
                      type="number"
                      min={0}
                      step={
                        key === "additionalBufferMinutes"
                          ? 1
                          : "any"
                      }
                      className={inputClass}
                      value={profile[key]}
                      onChange={(e) =>
                        update(
                          key,
                          Number(e.target.value),
                        )
                      }
                    />
                  </Field>
                ))}

                <Field label="Separate external passing minimum (optional)">
                  <input
                    type="number"
                    min={0}
                    step="any"
                    className={inputClass}
                    value={
                      profile.externalPassingMinimum ??
                      ""
                    }
                    onChange={(e) =>
                      update(
                        "externalPassingMinimum",
                        e.target.value === ""
                          ? undefined
                          : Number(e.target.value),
                      )
                    }
                  />
                </Field>
              </div>

              <p className="mt-4 text-xs leading-relaxed text-slate-400">
                Reserve additional time for meals,
                travel, breaks and unexpected delays
                that are not already listed below.
              </p>
            </section>

            <section className={panelClass}>
              <div className="mb-5 flex flex-wrap items-center justify-between gap-3">
                <div className="flex items-center gap-2">
                  <CalendarDays
                    className="text-indigo-400"
                    size={20}
                  />

                  <h2 className="text-lg font-semibold">
                    Protected commitments
                  </h2>
                </div>

                <button
                  type="button"
                  onClick={addCommitment}
                  className="flex items-center gap-2 rounded-lg bg-indigo-500/15 px-3 py-2 text-sm text-indigo-300"
                >
                  <Plus size={16} />
                  Add commitment
                </button>
              </div>

              <p className="mb-5 text-sm text-slate-400">
                Include sleep, classes, laboratory
                sessions, travel and personal obligations.
              </p>

              {profile.commitments.length === 0 && (
                <p className="rounded-lg border border-dashed border-slate-700 p-5 text-sm text-slate-400">
                  No commitments added. Remember to
                  protect adequate sleep before calculating
                  your study budget.
                </p>
              )}

              <div className="space-y-4">
                {profile.commitments.map(
                  (commitment, index) => (
                    <div
                      key={index}
                      className="space-y-4 rounded-xl border border-slate-800 bg-[#0d1525] p-4"
                    >
                      <div className="flex items-center justify-between">
                        <span className="text-sm font-medium">
                          Commitment {index + 1}
                        </span>

                        <button
                          type="button"
                          aria-label={`Remove commitment ${index + 1}`}
                          onClick={() =>
                            removeCommitment(index)
                          }
                          className="text-rose-400"
                        >
                          <Trash2 size={17} />
                        </button>
                      </div>

                      <div className="grid gap-3 md:grid-cols-2">

                        <Field label="Commitment name">
                          <input
                            required
                            className={inputClass}
                            value={commitment.name}
                            onChange={(e) =>
                              updateCommitment(
                                index,
                                "name",
                                e.target.value,
                              )
                            }
                          />
                        </Field>

                        <Field label="Category">
                          <select
                            className={inputClass}
                            value={commitment.category}
                            onChange={(e) =>
                              updateCommitment(
                                index,
                                "category",
                                e.target.value as CommitmentCategory,
                              )
                            }
                          >
                            {commitmentCategories.map(
                              (category) => (
                                <option
                                  key={category}
                                  value={category}
                                >
                                  {category}
                                </option>
                              ),
                            )}
                          </select>
                        </Field>

                        <Field label="Start">
                          <input
                            required
                            type="datetime-local"
                            className={inputClass}
                            value={toLocalInput(
                              commitment.start,
                            )}
                            onChange={(e) =>
                              updateCommitment(
                                index,
                                "start",
                                toIso(e.target.value),
                              )
                            }
                          />
                        </Field>

                        <Field label="End">
                          <input
                            required
                            type="datetime-local"
                            className={inputClass}
                            value={toLocalInput(
                              commitment.end,
                            )}
                            onChange={(e) =>
                              updateCommitment(
                                index,
                                "end",
                                toIso(e.target.value),
                              )
                            }
                          />
                        </Field>

                      </div>
                    </div>
                  ),
                )}
              </div>
            </section>
          </fieldset>

          <button
            type="submit"
            disabled={loading}
            className="flex w-full items-center justify-center gap-3 rounded-xl bg-indigo-600 px-5 py-4 font-semibold hover:bg-indigo-500 disabled:opacity-50"
          >
            <Calculator size={20} />

            {loading
              ? "Calculating..."
              : "Calculate preparation strategy"}
          </button>
        </form>

        {error && (
          <div
            role="alert"
            className="flex gap-3 rounded-xl border border-rose-500/30 bg-rose-500/10 p-4 text-sm text-rose-300"
          >
            <AlertTriangle
              size={20}
              className="shrink-0"
            />

            <span>{error}</span>
          </div>
        )}

        {result && (
          <section className={panelClass}>
            <div className="mb-6 flex items-center gap-3">
              <CheckCircle2 className="text-emerald-400" />

              <h2 className="text-xl font-semibold">
                Calculated preparation strategy
              </h2>
            </div>

            <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
              {[
                {
                  label: "Passing requirement",
                  value:
                    `${result.marks.requiredToPass} / ` +
                    result.profile.externalMaximum,
                },
                {
                  label: "Target requirement",
                  value:
                    `${result.marks.requiredForTarget} / ` +
                    result.profile.externalMaximum,
                },
                {
                  label: "Available study time",
                  value:
                    result.time.availableStudyDuration,
                },
                {
                  label: "Total preparation period",
                  value: result.time.totalDuration,
                },
              ].map((metric) => (
                <article
                  key={metric.label}
                  className="rounded-xl bg-[#0d1525] p-4"
                >
                  <p className="text-xs text-slate-400">
                    {metric.label}
                  </p>

                  <p className="mt-3 text-xl font-bold text-indigo-300">
                    {metric.value}
                  </p>
                </article>
              ))}
            </div>

            <div className="mt-6 space-y-2 text-sm text-slate-300">
              <p>
                Protected sleep:{" "}
                {Math.floor(
                  result.time.protectedSleepMinutes / 60,
                )}
                h{" "}
                {Math.floor(
                  result.time.protectedSleepMinutes % 60,
                )}
                m
              </p>

              <p>
                Free study windows:{" "}
                {result.time.freeWindows.length}
              </p>

              <p>
                Maximum achievable total:{" "}
                {result.marks.maximumAchievableTotal}
              </p>
            </div>

            {result.warnings.length > 0 && (
              <div className="mt-5 space-y-2 rounded-xl border border-amber-500/20 bg-amber-500/10 p-4">
                {result.warnings.map((warning) => (
                  <p
                    key={warning}
                    className="text-sm text-amber-300"
                  >
                    {warning}
                  </p>
                ))}
              </div>
            )}

            <div className="mt-5 space-y-2">
              {result.marks.assumptions.map(
                (assumption) => (
                  <p
                    key={assumption}
                    className="text-xs text-slate-400"
                  >
                    {assumption}
                  </p>
                ),
              )}
            </div>

            <div className="mt-6 flex flex-wrap gap-3">
              <button
                type="button"
                disabled={loading}
                onClick={saveProfile}
                className="rounded-lg bg-indigo-600 px-5 py-3 text-sm font-semibold"
              >
                {signedIn ? "Save to account and open dashboard" : demo ? "Save demo profile" : "Save my profile"}
              </button>

              {saved && (
                <Link
                  href="/"
                  className="rounded-lg border border-emerald-500/30 px-5 py-3 text-sm text-emerald-300"
                >
                  Profile saved — Return to dashboard
                </Link>
              )}
            </div>

            <p className="mt-4 text-xs text-slate-500">
              Calculated by deterministic engines.
              No AI requests were made.
              {signedIn ? "Your exam details sync with your account." : "Guest profiles stay in this browser."}
            </p>
          </section>
        )}
      </div>
    </main>
  );
}