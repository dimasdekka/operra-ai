import type {
  ActivityEvent,
  AuditEntry,
  AuthResponse,
  CareFlowResponse,
  CareDashboard,
  CareHandoff,
  CareSession,
  CareChannel,
  DemoAccountsResponse,
  PublicCareSession,
  PublicCareTenant,
} from "@operra/contracts";

const API_URL = process.env.NEXT_PUBLIC_API_URL ?? "/api";

async function request<T>(path: string, init?: RequestInit): Promise<T> {
  let response: Response;
  try {
    response = await fetch(`${API_URL}${path}`, {
      ...init,
      credentials: "include",
      headers: {
        "Content-Type": "application/json",
        ...init?.headers,
      },
    });
  } catch {
    throw new Error(
      "Operra API is not reachable. Make sure the API is running on port 8000.",
    );
  }
  if (!response.ok) {
    const payload = (await response.json().catch(() => null)) as {
      detail?: string;
    } | null;
    throw new Error(payload?.detail ?? `Request failed with ${response.status}`);
  }
  return response.json() as Promise<T>;
}

export function getDemoAccounts(): Promise<DemoAccountsResponse> {
  return request<DemoAccountsResponse>("/v1/auth/demo-accounts");
}

export function login(email: string, password: string): Promise<AuthResponse> {
  return request<AuthResponse>("/v1/auth/login", {
    method: "POST",
    body: JSON.stringify({ email, password }),
  });
}

export function getCurrentUser(): Promise<AuthResponse> {
  return request<AuthResponse>("/v1/auth/me");
}

export async function logout(): Promise<void> {
  const response = await fetch(`${API_URL}/v1/auth/logout`, {
    method: "POST",
    credentials: "include",
  });
  if (!response.ok && response.status !== 204) {
    throw new Error("Could not sign out");
  }
}

export function createCareSession(): Promise<CareSession> {
  return request<CareSession>("/v1/care/sessions", {
    method: "POST",
    body: JSON.stringify({ voice_adapter: "browser-demo", channel: "voice" }),
  });
}

export function runCareFlow(
  sessionId: string,
  transcript: string,
): Promise<CareFlowResponse> {
  return request<CareFlowResponse>(
    `/v1/care/sessions/${sessionId}/respond`,
    {
      method: "POST",
      body: JSON.stringify({ transcript }),
    },
  );
}

export function getAuditLog(sessionId: string): Promise<AuditEntry[]> {
  return request<AuditEntry[]>(`/v1/care/sessions/${sessionId}/audit`);
}

export function resetCareDemo(): Promise<{ status: string }> {
  return request<{ status: string }>("/v1/care/demo/reset", {
    method: "POST",
  });
}

export function getPublicCareTenant(
  tenantSlug: string,
): Promise<PublicCareTenant> {
  return request<PublicCareTenant>(`/v1/public/care/${tenantSlug}`);
}

export function createPublicCareSession(
  tenantSlug: string,
  input: {
    channel: CareChannel;
    surface: "standalone" | "embedded";
  },
): Promise<PublicCareSession> {
  return request<PublicCareSession>(`/v1/public/care/${tenantSlug}/sessions`, {
    method: "POST",
    body: JSON.stringify({ ...input, voice_adapter: "browser-demo" }),
  });
}

export function identifyPublicCareCustomer(
  tenantSlug: string,
  session: PublicCareSession,
  input: { name: string; reference: string },
): Promise<PublicCareSession> {
  return request<PublicCareSession>(
    `/v1/public/care/${tenantSlug}/sessions/${session.session_id}/identify`,
    {
      method: "POST",
      headers: { "X-Care-Session-Token": session.access_token },
      body: JSON.stringify(input),
    },
  );
}

export function runPublicCareFlow(
  tenantSlug: string,
  session: PublicCareSession,
  transcript: string,
): Promise<CareFlowResponse> {
  return request<CareFlowResponse>(
    `/v1/public/care/${tenantSlug}/sessions/${session.session_id}/respond`,
    {
      method: "POST",
      headers: { "X-Care-Session-Token": session.access_token },
      body: JSON.stringify({ transcript }),
    },
  );
}

export function getPublicHandoffStatus(
  tenantSlug: string,
  session: PublicCareSession,
  handoffId: string,
): Promise<CareHandoff> {
  return request<CareHandoff>(
    `/v1/public/care/${tenantSlug}/sessions/${session.session_id}/handoffs/${handoffId}`,
    { headers: { "X-Care-Session-Token": session.access_token } },
  );
}

export function getCareDashboard(): Promise<CareDashboard> {
  return request<CareDashboard>("/v1/care/dashboard");
}

export function acceptCareHandoff(handoffId: string): Promise<CareHandoff> {
  return request<CareHandoff>(`/v1/care/handoffs/${handoffId}/accept`, {
    method: "POST",
  });
}

export function resolveCareHandoff(handoffId: string): Promise<CareHandoff> {
  return request<CareHandoff>(`/v1/care/handoffs/${handoffId}/resolve`, {
    method: "POST",
  });
}

export function subscribeToCareDashboard(
  onEvent: (event: ActivityEvent) => void,
  onConnectionChange: (connected: boolean) => void,
): () => void {
  const source = new EventSource(`${API_URL}/v1/care/dashboard/events`, {
    withCredentials: true,
  });
  source.onopen = () => onConnectionChange(true);
  source.onerror = () => onConnectionChange(false);
  const listener = (message: Event) => {
    const event = message as MessageEvent<string>;
    onEvent(JSON.parse(event.data) as ActivityEvent);
  };
  source.addEventListener("care.activity", listener);
  return () => {
    source.removeEventListener("care.activity", listener);
    source.close();
    onConnectionChange(false);
  };
}

const EVENT_TYPES: ActivityEvent["type"][] = [
  "conversation.started",
  "customer.identified",
  "transcript.final",
  "tool.started",
  "tool.executed",
  "tool.failed",
  "assistant.response",
  "conversation.completed",
  "conversation.escalated",
  "handoff.assigned",
  "handoff.resolved",
];

export function subscribeToActivity(
  sessionId: string,
  onEvent: (event: ActivityEvent) => void,
  onConnectionChange: (connected: boolean) => void,
): () => void {
  const source = new EventSource(
    `${API_URL}/v1/care/sessions/${sessionId}/events`,
    { withCredentials: true },
  );
  source.onopen = () => onConnectionChange(true);
  source.onerror = () => onConnectionChange(false);

  const listeners = EVENT_TYPES.map((eventType) => {
    const listener = (message: Event) => {
      const event = message as MessageEvent<string>;
      onEvent(JSON.parse(event.data) as ActivityEvent);
    };
    source.addEventListener(eventType, listener);
    return { eventType, listener };
  });

  return () => {
    for (const { eventType, listener } of listeners) {
      source.removeEventListener(eventType, listener);
    }
    source.close();
    onConnectionChange(false);
  };
}
