import { currentWorkspace } from "@/lib/exam-pilot/profile-workspace";
import { rememberLink } from "@/app/_components/tutor-links";

function scoped(base: string) {
  const owner = currentWorkspace().owner;
  if (!owner) throw Error("Sign in before using the AI Tutor.");
  return base + ":" + owner;
}


const PENDING_ANALYSIS_KEY =
  "exam-pilot.pending-analysis.v1";

const ACTIVE_SESSION_KEY =
  "exam-pilot.active-session.v1";

const REQUEST_EXPIRY_MS =
  30 * 60 * 1000;

export interface PendingAnalysis {
  requestId: string;
  documentIds: string[];
  createdAt: string;
}

export function stageAnalysis(
  request: PendingAnalysis,
): void {
  if (
    !request.requestId ||
    request.documentIds.length === 0
  ) {
    throw new Error(
      "Cannot stage an empty analysis request.",
    );
  }


  const pending: PendingAnalysis = {
    requestId: request.requestId,

    documentIds: [
      ...new Set(request.documentIds),
    ],

    createdAt: new Date().toISOString(),
  };

  sessionStorage.setItem(
    scoped(PENDING_ANALYSIS_KEY),
    JSON.stringify(pending),
  );
}

export function getPendingAnalysis():
  PendingAnalysis | null {
  if (typeof window === "undefined") {
    return null;
  }

  if (!currentWorkspace().owner) return null;
  const raw = sessionStorage.getItem(
    scoped(PENDING_ANALYSIS_KEY),
  );


  if (!raw) {
    return null;
  }

  try {
    const parsed = JSON.parse(raw);

    if (
      typeof parsed.requestId !== "string" ||
      !Array.isArray(parsed.documentIds) ||
      parsed.documentIds.length === 0 ||
      !parsed.documentIds.every(
        (id: unknown) =>
          typeof id === "string" &&
          /^[a-f0-9]{64}$/.test(id),
      ) ||
      typeof parsed.createdAt !== "string"
    ) {
      clearPendingAnalysis();

      return null;
    }

    const createdAt = Date.parse(
      parsed.createdAt,
    );

    if (
      !Number.isFinite(createdAt) ||
      Date.now() - createdAt >
        REQUEST_EXPIRY_MS
    ) {
      clearPendingAnalysis();

      return null;
    }

    return parsed as PendingAnalysis;
  } catch {
    clearPendingAnalysis();

    return null;
  }
}

export function clearPendingAnalysis(
  expectedRequestId?: string,
): void {
  if (expectedRequestId) {
    const raw = sessionStorage.getItem(
      scoped(PENDING_ANALYSIS_KEY),
    );

    if (!raw) return;

    try {
      const pending = JSON.parse(raw);

      if (
        pending.requestId !==
        expectedRequestId
      ) {
        return;
      }
    } catch {
      // Remove invalid pending data.
    }
  }


  sessionStorage.removeItem(
    scoped(PENDING_ANALYSIS_KEY),
  );
}

export function rememberAgentSession(
  sessionId: string,
): void {
  if (
    typeof sessionId !== "string" ||
    sessionId.trim().length === 0
  ) {
    return;
  }

  const owner = currentWorkspace().owner;
  if (!owner) return;
  rememberLink(owner, sessionId);
  try { localStorage.setItem(scoped(ACTIVE_SESSION_KEY),sessionId); } catch { /* optional shortcut */ }
}

export function getRememberedSession():
  string | null {
  if (typeof window === "undefined") {
    return null;
  }

  if (!currentWorkspace().owner) return null;
  try { return localStorage.getItem(scoped(ACTIVE_SESSION_KEY)); } catch { return null; }
}

export function clearRememberedSession():
  void {
  localStorage.removeItem(
    scoped(ACTIVE_SESSION_KEY),
  );
}

export function getAgentSessionUrl():
  string {
  if (typeof window === "undefined") return "/s";
  if (!currentWorkspace().owner) return "/account";
  const sessionId = getRememberedSession();

  return sessionId
    ? `/s/${encodeURIComponent(sessionId)}`
    : "/s";
}
