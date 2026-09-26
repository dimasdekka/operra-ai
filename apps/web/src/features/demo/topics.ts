export const topics = {
  collect: { label: "Collect / Finance", title: "Understand the blocker.\nAgree the next step.", description: "Review invoices, record payment commitments and send follow-ups with staff oversight.", points: ["Invoice follow-up", "Payment commitments", "Human review"], question: "Show me Collect and explain the implemented finance workflow and its limitations." },
  sales: { label: "Sales", title: "A clearer conversation.\nA qualified next step.", description: "Review leads, capture discovery notes and prepare follow-ups for staff review.", points: ["Lead discovery", "AI-assisted notes", "Reviewed follow-ups"], question: "Show me Sales and explain its implemented discovery and follow-up workflow and limitations." },
  overview: { label: "Meet Operra", title: "A conversation.\nA useful next step.", description: "Specialist voice agents for the people who keep your company moving.", points: ["One company workspace", "Context for each department", "People approve important decisions"], question: "Give me a short introduction to Operra." },
  care: { label: "Customer care", title: "Less explaining.\nMore resolving.", description: "Care checks the order, explains the refund and knows when your team should step in.", points: ["Customers join without an account", "Answers use company records", "Support requests reach the staff queue"], question: "Show me how Care helps a customer and what is really implemented." },
  knowledge: { label: "Company knowledge", title: "Your company.\nYour context.", description: "Published company guidance gives Care the context for each conversation.", points: ["Edit company-specific guidance", "Review and publish changes", "Keep business records behind scoped tools"], question: "How do I give the AI knowledge about my company?" },
  teams: { label: "Agent settings", title: "Your agent.\nYour guidelines.", description: "Configure how Care represents your company and when a person should step in.", points: ["Company-specific instructions", "Review changes before publishing", "Separate settings for each client"], question: "Show me the agent settings and explain what I can configure." },
} as const;
export type Topic = keyof typeof topics;

export function conversationShortcuts(question: string, answer: string, currentTopic: Topic = "overview") {
  const text = question.toLowerCase();
  const response = answer.toLowerCase();
  const section: Topic = /collect|finance|invoice|payment/.test(text) ? "collect"
    : /sales|lead|discovery/.test(text) ? "sales"
    : /knowledge|publish|guidance/.test(text) ? "knowledge"
    : /setting|configure/.test(text) ? "teams"
    : /care|customer|refund|support/.test(text) ? "care" : currentTopic;
  const choices: Record<Topic, string[]> = {
    collect: ["How do I record a payment commitment?", "How do I track a payment blocker?", "What must staff approve in Collect?", "What can Collect not do yet?"],
    sales: ["How do I capture discovery notes?", "What must staff approve in Sales?", "How do I prepare a sales follow-up?", "Does Sales sync to a CRM?"],
    care: ["How does Care check a refund?", "When does Care hand off to a person?", "What can customers access without login?"],
    knowledge: ["How do I publish company guidance?", "How does Care use published knowledge?", "Can I review changes before publishing?"],
    teams: ["Which agent settings can I change?", "How do I configure human handoff?", "How are settings separated by company?"],
    overview: ["Show me the Care workflow", "Show me Collect invoice follow-up", "Show me Sales discovery"],
  };
  // Ground these UI prompts in the conversation, not a static navigation menu.
  const offered = section === "overview" ? choices.overview.filter(value => response.includes(value.includes("Care") ? "care" : value.includes("Collect") ? "collect" : "sales")) : choices[section];
  const candidates = (offered.length ? offered : choices[section]).filter(value => value.toLowerCase() !== text.trim());
  const relevance = (value: string) => value.toLowerCase().split(/\W+/).filter(word => word.length > 4 && response.includes(word)).length;
  return candidates.sort((a, b) => relevance(b) - relevance(a)).slice(0, 3);
}
