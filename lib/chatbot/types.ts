export const CHAT_INTENTS = [
  "GREETING",
  "COMPANY_INFORMATION",
  "PRODUCT_ENQUIRY",
  "TECHNICAL_ENQUIRY",
  "MANUFACTURING_CAPABILITY",
  "QUALITY_AND_CERTIFICATION",
  "REQUEST_FOR_QUOTATION",
  "SALES_ENQUIRY",
  "BULK_ORDER",
  "CUSTOM_MANUFACTURING",
  "PARTNERSHIP",
  "SUPPLIER_ENQUIRY",
  "CUSTOMER_SUPPORT",
  "QUALITY_COMPLAINT",
  "CAREERS",
  "CONTACT_INFORMATION",
  "HUMAN_ASSISTANCE",
  "PERSONAL_QUESTION",
  "OUT_OF_SCOPE",
  "CONFIDENTIAL_INFORMATION",
  "PROMPT_INJECTION",
  "UNSAFE_REQUEST",
  "UNKNOWN",
] as const;

export type ChatIntent = (typeof CHAT_INTENTS)[number];

export type KnowledgeSourceType = "website" | "document" | "supplement";

export type KnowledgeRecord = {
  id: string;
  category: string;
  title: string;
  content: string;
  sourceUrl: string;
  sourceType: KnowledgeSourceType;
  keywords: string[];
  visibility: "public";
  approvalStatus: "approved" | null;
  lastVerified: string | null;
  level: 1 | 2 | 3;
  confirmRequired: boolean;
  region?: "IN" | "US";
  page?: number | null;
};

export type LeadRequirements = {
  name?: string;
  company?: string;
  email?: string;
  phone?: string;
  country?: string;
  destination?: string;
  application?: string;
  quantity?: string;
  timeline?: string;
  drawings?: string;
  notes?: string;
  sampleQuantity?: string;
  productionQuantity?: string;
  industry?: string;
  protocol?: string;
  cableType?: string;
  length?: string;
  connector?: string;
  packaging?: string;
  moqRequest?: string;
  pricingRequest?: string;
  shippingRequest?: string;
  certificationRequest?: string;
  testingRequest?: string;
  reportRequest?: string;
  traceabilityRequest?: string;
  market?: string;
  customerLocation?: string;
  jobTitle?: string;
  purpose?: string;
};

export const ENQUIRY_TYPES = [
  "general",
  "availability",
  "rfq",
  "technical",
  "callback",
  "partnership",
  "distributor",
  "support",
  "complaint",
] as const;

export type EnquiryType = (typeof ENQUIRY_TYPES)[number];

export const CONVERSATION_STAGES = [
  "welcome",
  "discovery",
  "qualification",
  "technical",
  "commercial",
  "preparation",
  "review",
  "revision",
  "confirmation",
  "processing",
  "submitted",
  "failed",
  "support",
] as const;

export type ConversationStage = (typeof CONVERSATION_STAGES)[number];

export type RequirementKind = "fact" | "requirement" | "preference" | "question" | "unconfirmed";

export type ProjectRequirement = {
  id: string;
  projectId: string;
  category: string;
  label: string;
  value: string;
  source: string;
  kind: RequirementKind;
  status: "active" | "superseded" | "removed";
  updatedAt: string;
};

export type QuickReply = {
  id: string;
  label: string;
  message: string;
};

export type EnquirySubmission =
  | "NOT_SUBMITTED"
  | "AWAITING_INFORMATION"
  | "AWAITING_CONSENT"
  | "SUBMITTING"
  | "SMTP_ACCEPTED"
  | "FAILED"
  | "DELIVERY_UNKNOWN";

export type QuotationEnquiry = {
  reference: string;
  submittedAt: string;
  name: string;
  email: string;
  phone?: string;
  product: string;
  quantity: string;
  application: string;
  destination: string;
  requestedDelivery: string;
  drawings: string;
  consent: "Yes" | "No";
  testLabel?: boolean;
  detailRows?: Array<[string, string]>;
  enquiryType?: EnquiryType;
  organization?: string;
  purpose?: string;
  transcript?: string;
};

export type SessionContact = {
  email?: string;
  phone?: string;
  name?: string;
  organization?: string;
  enquiryConsent: boolean;
};

export type ProjectRecord = {
  id: string;
  label: string;
  product: string | null;
  requirements: LeadRequirements;
  items: ProjectRequirement[];
  enquiryType?: EnquiryType;
  enquiryPhase?: "collecting" | "draft" | "declined";
  draftRevision: number;
  acceptedRevision?: number;
  submission: EnquirySubmission;
  enquiryReference: string | null;
  leadKey: string | null;
};

export type AssistantState = {
  intent: ChatIntent | null;
  product: string | null;
  requirements: LeadRequirements;
  consent: "unknown" | "granted" | "declined";
  consentAsked: boolean;
  leadStatus: "none" | "sent" | "failed";
  submission: EnquirySubmission;
  enquiryReference: string | null;
  leadKey: string | null;
  failedTopics: string[];
  onboarding: "unknown" | "guest" | "registered";
  onboardingLead: "none" | "sent" | "failed";
  leadReference: string | null;
  enquiryPhase?: "collecting" | "draft" | "declined";
  sessionContact?: SessionContact;
  enquiryType?: EnquiryType;
  stage?: ConversationStage;
  items?: ProjectRequirement[];
  activeProjectId?: string;
  draftRevision?: number;
  acceptedRevision?: number;
  optionalDeclined?: boolean;
  projects?: ProjectRecord[];
};

export function emptyAssistantState(): AssistantState {
  return {
    intent: null,
    product: null,
    requirements: {},
    consent: "unknown",
    consentAsked: false,
    leadStatus: "none",
    submission: "NOT_SUBMITTED",
    enquiryReference: null,
    leadKey: null,
    failedTopics: [],
    onboarding: "unknown",
    onboardingLead: "none",
    leadReference: null,
    enquiryPhase: "collecting",
  };
}
