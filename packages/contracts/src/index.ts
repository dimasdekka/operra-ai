export type VoiceAdapterKind = "browser-demo" | "assemblyai";
export type CareChannel = "chat" | "voice";
export type CareSurface = "standalone" | "embedded" | "operator-demo";

export type DepartmentId =
  | "customer_service"
  | "recruitment"
  | "finance"
  | "procurement"
  | "sales";

export type RoleId =
  | "executive"
  | "care_manager"
  | "hr_manager"
  | "finance_manager"
  | "procurement_manager"
  | "sales_manager";

export interface AuthUser {
  id: string;
  name: string;
  email: string;
  role: RoleId;
  role_label: string;
  company_id: string;
  company_name: string;
  departments: DepartmentId[];
}

export interface AuthResponse {
  user: AuthUser;
}

export interface DemoAccountSummary {
  name: string;
  email: string;
  role: RoleId;
  role_label: string;
  departments: DepartmentId[];
}

export interface DemoAccountsResponse {
  password: string;
  accounts: DemoAccountSummary[];
}

export interface CareSession {
  session_id: string;
  agent_id: "care";
  tenant_id: string;
  customer_id: string;
  customer_name: string;
  channel: CareChannel;
  surface: CareSurface;
  voice_adapter: VoiceAdapterKind;
  suggested_utterance: string;
}

export interface PublicCareTenant {
  tenant_id: string;
  tenant_slug: string;
  company_name: string;
  support_name: string;
  agent_name: "Operra Care";
  channels: CareChannel[];
  embed_enabled: boolean;
  demo_mode: boolean;
  demo: {
    customer_name: string;
    customer_reference: string;
    order_reference: string;
    resolved_prompt: string;
    escalation_prompt: string;
  };
}

export interface PublicCareSession {
  session_id: string;
  agent_id: "care";
  tenant_id: string;
  customer_id: string | null;
  customer_name: string | null;
  channel: CareChannel;
  surface: "standalone" | "embedded";
  voice_adapter: VoiceAdapterKind;
  suggested_utterance: string;
  next_prompt: string;
  access_token: string;
}

export type CareToolName =
  | "verify_customer"
  | "get_customer"
  | "get_order"
  | "get_refund_status"
  | "create_ticket"
  | "escalate_to_human";

export interface ToolCallResult {
  call_id: string;
  name: CareToolName;
  status: "succeeded";
  result: Record<string, unknown>;
  cached: boolean;
}

export interface CareFlowResponse {
  session_id: string;
  transcript: string;
  tool_results: ToolCallResult[];
  response_text: string;
  outcome: "resolved" | "escalated" | "active";
  handoff: {
    handoff_id: string;
    status: "waiting" | "assigned" | "resolved";
    priority: "high" | "urgent";
    queue: string;
  } | null;
}

export interface ActivityEvent {
  id: string;
  type:
    | "conversation.started"
    | "customer.identified"
    | "transcript.final"
    | "tool.started"
    | "tool.executed"
    | "tool.failed"
    | "assistant.response"
    | "conversation.completed"
    | "conversation.escalated"
    | "handoff.assigned"
    | "handoff.resolved";
  tenant_id: string;
  session_id: string;
  agent_id: "care";
  timestamp: string;
  data: Record<string, unknown>;
}

export interface AuditEntry {
  call_id: string;
  tool_name: string;
  status: "succeeded" | "failed";
  arguments: Record<string, unknown>;
  result: Record<string, unknown> | null;
  error: string | null;
  duration_ms: number;
}

export interface CareDashboardConversation {
  id: string;
  customer_id: string;
  customer_name: string;
  channel: CareChannel;
  surface: CareSurface;
  status: "open" | "resolved" | "escalated";
  severity: "normal" | "high" | "urgent";
  summary: string;
  updated_at: string;
}

export interface CareHandoff {
  id: string;
  conversation_id: string;
  customer_id: string;
  customer_name: string;
  channel: CareChannel;
  status: "waiting" | "assigned" | "resolved";
  priority: "high" | "urgent";
  reason: string;
  assigned_user_name: string | null;
  created_at: string;
  accepted_at: string | null;
}

export interface CareCustomer {
  id: string;
  name: string;
  email: string;
  phone: string;
  segment: string;
}

export interface CareDashboard {
  tenant_id: string;
  company_name: string;
  conversations_total: number;
  ai_resolved: number;
  waiting_handoffs: number;
  audited_tool_executions: number;
  customers_total: number;
  conversations: CareDashboardConversation[];
  handoffs: CareHandoff[];
  customers: CareCustomer[];
}
