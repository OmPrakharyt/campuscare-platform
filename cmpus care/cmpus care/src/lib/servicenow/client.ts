const DEFAULT_TIMEOUT_MS = 8000;

function getConfig() {
  const baseUrl = (process.env.FLASK_API_URL || "http://127.0.0.1:5000").replace(/\/+$/, "");
  const apiKey = (process.env.INTERNAL_API_KEY || "").trim();
  return { baseUrl, apiKey };
}

async function flaskFetch(path: string, init: RequestInit = {}) {
  const { baseUrl, apiKey } = getConfig();
  const headers = new Headers(init.headers || {});
  if (apiKey) {
    headers.set("X-API-Key", apiKey);
  }
  if (init.body && !headers.has("Content-Type")) {
    headers.set("Content-Type", "application/json");
  }

  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), DEFAULT_TIMEOUT_MS);
  try {
    const res = await fetch(`${baseUrl}${path}`, {
      ...init,
      headers,
      signal: controller.signal,
      cache: "no-store",
    });
    const data = await res.json().catch(() => ({}));
    return { ok: res.ok, status: res.status, data };
  } finally {
    clearTimeout(timer);
  }
}

export async function checkFlaskHealth(): Promise<{ online: boolean; status: string }> {
  try {
    const res = await flaskFetch("/health", { method: "GET" });
    return { online: res.ok && res.data?.status === "ok", status: res.data?.status || "unknown" };
  } catch {
    return { online: false, status: "unreachable" };
  }
}

export async function syncTicketToServiceNow(payload: {
  external_ref: string;
  category: string;
  module: string;
  description: string;
  intent: string;
  student_id?: string | null;
}) {
  return flaskFetch("/api/sync-ticket", {
    method: "POST",
    body: JSON.stringify(payload),
  });
}

export async function resolveServiceNowTicket(sysId: string, resolutionSummary: string) {
  return flaskFetch(`/api/student-request/${encodeURIComponent(sysId)}/resolve`, {
    method: "PATCH",
    body: JSON.stringify({ resolution_summary: resolutionSummary }),
  });
}

export async function fetchServiceNowRequests(limit = 15) {
  return flaskFetch(`/api/student-request?limit=${limit}`, { method: "GET" });
}

export async function fetchStudent360View(studentId: string) {
  return flaskFetch(`/api/student-360/${encodeURIComponent(studentId)}`, { method: "GET" });
}
