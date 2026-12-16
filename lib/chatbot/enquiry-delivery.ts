import { opaqueLeadReference } from "@/lib/chatbot/onboarding";
import { enquiryTranscript, leadKey, quotationEnquiryFromState, quotationSubmittedReply } from "@/lib/chatbot/lead-manager";
import { rememberActiveProject } from "@/lib/chatbot/project-context";
import type { AssistantState, EnquirySubmission } from "@/lib/chatbot/types";
import { sendQuotationEnquiryEmail, type MailDeliveryResult } from "@/lib/mail";

export async function submitQuotationEnquiry(
  state: AssistantState,
  deps: {
    send?: typeof sendQuotationEnquiryEmail;
    now?: () => Date;
    testLabel?: boolean;
    messages?: Array<{ role: string; content: string }>;
  } = {},
): Promise<{
  submission: EnquirySubmission;
  confirmation: string | null;
  result: MailDeliveryResult | null;
  state: AssistantState;
}> {
  if (state.consent !== "granted") {
    return { submission: "AWAITING_CONSENT", confirmation: null, result: null, state: { ...state, submission: "AWAITING_CONSENT" } };
  }
  if (!state.requirements.email && !state.requirements.phone) {
    return { submission: "AWAITING_INFORMATION", confirmation: null, result: null, state: { ...state, submission: "AWAITING_INFORMATION" } };
  }

  const reference = state.enquiryReference || opaqueLeadReference();
  const submittedAt = (deps.now ?? (() => new Date()))().toISOString();
  const enquiry = quotationEnquiryFromState(state, {
    reference,
    submittedAt,
    testLabel: deps.testLabel,
    transcript: deps.messages ? enquiryTranscript(deps.messages, state) : undefined,
  });
  const send = deps.send ?? sendQuotationEnquiryEmail;
  const result = await send(enquiry);
  const submission = result.state;
  const accepted = submission === "SMTP_ACCEPTED";
  const next = {
    ...state,
    enquiryReference: reference,
    submission,
    leadStatus: accepted ? "sent" as const : submission === "FAILED" ? "failed" as const : "none" as const,
    leadKey: accepted ? leadKey(state.requirements) : state.leadKey,
    acceptedRevision: accepted ? state.draftRevision ?? 0 : state.acceptedRevision,
  };
  return {
    submission,
    confirmation: accepted ? quotationSubmittedReply(enquiry) : null,
    result,
    state: { ...next, projects: rememberActiveProject(next) },
  };
}
