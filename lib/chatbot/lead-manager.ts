import { firstPhoneNumber } from "@/lib/chat-phone";
import { absorbCustomerMessage, activeRequirements, canSubmitEnquiry, enquiryPurpose, isLightEnquiry, isolateProject, organizationName, rememberActiveProject } from "@/lib/chatbot/project-context";
import {
  emptyAssistantState,
  type AssistantState,
  type ChatIntent,
  type ConversationStage,
  type EnquirySubmission,
  type LeadRequirements,
  type QuotationEnquiry,
} from "@/lib/chatbot/types";

const EMAIL = /\b[A-Z0-9._%+-]+@[A-Z0-9.-]+\.[A-Z]{2,}\b/i;
const SENSITIVE = /\b(password|one-time password|otp|cvv|card number|aadhaar|pan card|social security)\b/i;
const CONSENT_YES = /\b(yes,? (please )?(contact|email|send|share)|you may (contact|email|share)|i (agree|consent)|please (send|email|share) (this|my details)|contact me|yes,?\s+submit)\b/i;
const CONSENT_NO = /\b(do not|don't) (contact|email|share|call|send)|no thanks|keep (this|it) private\b/i;
const DIRECT_YES = /^(?:yes|yeah|yep|yup|ok|okay|sure|i agree|agreed|please do|go ahead)(?:[.!]|\s*,?\s*please)?$/i;
export const CONSENT_REQUEST =
  "May we email your enquiry, the contact details you shared, and the relevant conversation in this chat to sales@vezewire.com? Reply yes to send them. Nothing is submitted until you agree.";

const COMMERCIAL = new Set<ChatIntent>([
  "REQUEST_FOR_QUOTATION",
  "SALES_ENQUIRY",
  "BULK_ORDER",
  "CUSTOM_MANUFACTURING",
  "QUALITY_COMPLAINT",
  "CUSTOMER_SUPPORT",
  "PARTNERSHIP",
  "SUPPLIER_ENQUIRY",
  "HUMAN_ASSISTANCE",
]);

export type LeadPlan = {
  state: AssistantState;
  action: "none" | "send" | "ask-consent";
  blockedSensitive: boolean;
};

function clean(value: string, max: number) {
  return value.replace(/[\u0000-\u001F]/g, "").trim().slice(0, max);
}

function explicitApplication(message: string) {
  const raw =
    message.match(/\bapplication is\s+([^.\n]{2,80})/i)?.[1] ??
    message.match(/\b(?:harness|assembly|cable|product|part|it|this) is for\s+([^.\n]{2,80})/i)?.[1] ??
    message.match(/\b(?:wire harness(?:es)?|wiring harness(?:es)?|cable harness(?:es)?|cable assembly|harness|assembly)\s+for\s+([^.\n]{2,80})/i)?.[1] ??
    message.match(/\bconnect(?:ing)?\s+our\s+([^.\n]{8,140})/i)?.[1] ??
    message.match(/\bfor use (?:in|on|with)\s+([^.\n]{2,80})/i)?.[1] ??
    message.match(/\bused (?:in|on|for)\s+([^.\n]{2,80})/i)?.[1] ??
    message.match(/\b((?:portable\s+)?diagnostic device|patient monitoring(?:\s+devices)?)\b/i)?.[1] ??
    message.match(/\bfor\s+((?:industrial automation|medical|aerospace|automotive|agricultural|defence|defense|solar|drone|marine|railway|telecom|robot(?:ic)?s?|energy)(?:\s+[A-Za-z]+){0,6})/i)?.[1];
  if (!raw) return undefined;
  const trimmed = raw.replace(/^(?:the|our|a|an)\s+/i, "").replace(/[?.!,]+$/g, "").trim();
  if (!trimmed || /\b(quote|quotation|price|pricing|samples?|shipping|production run)\b/i.test(trimmed)) return undefined;
  return trimmed;
}

function explicitIndustry(message: string) {
  const company = message.match(
    /\b((?:industrial|medical|aerospace|automotive|agricultural|marine|robotics|telecom|energy)(?:\s+[A-Za-z]+){0,3}\s+manufacturing)\b/i,
  )?.[1];
  if (company && /\b(?:we (?:are|build|make)|company|manufacturer)\b/i.test(message)) return company;
  return message.match(
    /\b((?:industrial automation|medical|aerospace|automotive|agricultural|defence|defense|solar|drone|marine|railway|robotics)(?:\s+[A-Za-z]+){0,3}\s+(?:equipment|devices?|industry|application|systems?))\b/i,
  )?.[1];
}

function capture(requirements: LeadRequirements, message: string): LeadRequirements & { product?: string } {
  const next = { ...requirements };
  const email = message.match(EMAIL)?.[0];
  const phone = firstPhoneNumber(message);
  const name = message.match(/\bmy name is\s+([A-Za-z][A-Za-z']+(?:\s+[A-Za-z][A-Za-z']+){0,3})/i)?.[1];
  const company = organizationName(message);
  const quantities = [...message.matchAll(/\b\d[\d,]{0,8}(?:\s+\w+){0,4}\s+(?:pcs|pieces|units|assemblies|prototypes|harnesses|nos|sets)(?:\s+per\s+month)?\b/gi)].map((match) => match[0]);
  if (email) next.email = email.toLowerCase();
  if (phone) next.phone = phone;
  if (name) next.name = clean(name, 80);
  if (company) next.company = clean(company, 80);
  const country = message.match(/\b(india|united states|usa|germany|france|japan|uae|united kingdom)\b/i)?.[1];
  const calendar = message.match(/\b(\d{1,2}\s+(?:January|February|March|April|May|June|July|August|September|October|November|December)\s+\d{4})\b/i)?.[1];
  const relative = message.match(/\b(?:in|within)\s+(?:\d+|one|two|three|four|five|six|seven|eight|nine|ten)\s+(?:days?|weeks?|months?)\b|\bby\s+[A-Za-z]+\s+\d{4}\b|\bnext month\b/i)?.[0];
  const application = explicitApplication(message);
  const product = message.match(/\b((?:custom\s+)?(?:(?:communication|sensor|medical|industrial|power|signal|data|control|automotive|aerospace|drone|solar)\s+){0,2}(?:wire harness(?:es)?|wiring harness(?:es)?|cable harness(?:es)?|cable assembly|m250 harness|drone harness|medical harness))\b/i)?.[1];
  const shipped = message.match(/\b(?:ship(?:ped|ping)?|deliver(?:ed)?|send|export)(?:\s+[a-z0-9]+){0,8}\s+to\s+([A-Za-z][A-Za-z.'-]{1,40}(?:,\s*[A-Za-z][A-Za-z.'-]{1,40})?)/i)?.[1];
  const aboutPlace = message.match(/^(?:what|how) about\s+(?!that\b|this\b|it\b|pricing\b|price\b|moq\b|samples?\b|connectors?\b)([A-Za-z][A-Za-z.' -]{2,40})\s*\??$/i)?.[1];
  if (quantities.length) {
    const addition = quantities.join(", then ");
    const prior = next.quantity ?? "";
    next.quantity = clean(prior && !quantities.every((item) => prior.includes(item)) ? `${prior}; ${addition}` : addition, 100);
  }
  if (/\bcalifornia\b/i.test(message)) next.country = "California, United States";
  else if (country) next.country = clean(country, 40);
  const place = shipped || aboutPlace;
  if (place && !/^(me|us|you|them|him|her|someone|sales)$/i.test(place.trim())) {
    next.destination = clean(place.replace(/[?.!,]+$/g, ""), 60);
  }
  if (calendar) next.timeline = clean(calendar, 40);
  else if (relative && !/\d{1,2}\s+[A-Za-z]+\s+\d{4}/.test(next.timeline ?? "")) next.timeline = clean(relative, 40);
  if (application) next.application = clean(application, 80);
  const industry = explicitIndustry(message);
  const statesCompany = /\b(?:we (?:are|build|make)|manufacturing company|our industry is)\b/i.test(message);
  if (industry && (!next.industry || statesCompany)) next.industry = clean(industry, 80);
  const sampleChange =
    message.match(/\b(?:change|update|revise|set) the sample quantity to\s+(\d[\d,]*)\b/i)?.[1] ??
    message.match(/\b(?:sample quantity|samples?|prototypes?)\b[\s\S]{0,40}?\bfrom\s+\d[\d,]*\s+to\s+(\d[\d,]*)/i)?.[1];
  const sample = sampleChange ?? message.match(/\b(\d[\d,]*)\s+(?:samples?|prototypes?|units?\s+for\s+testing)\b/i)?.[1];
  const production = message.match(/\b(\d[\d,]*)\s+units?\s+(?:per|every|a)\s+month\b/i)?.[1];
  if (sample) next.sampleQuantity = clean(`${sample.replace(/,/g, "")} units`, 40);
  if (production) next.productionQuantity = clean(`${production} units per month`, 40);
  const destinationChange = message.match(/\b(?:change|update|revise) the (?:shipping )?destination to\s+([A-Za-z][A-Za-z.,' -]{1,50})/i)?.[1];
  if (destinationChange) next.destination = clean(destinationChange.replace(/[?.!,]+$/g, ""), 60);
  const protocol =
    message.match(/\b(RS-?485|Ethernet|Modbus|USB|I2C|SPI|LIN)\b/i)?.[1] ??
    message.match(/\bCAN(?:[-\s]*bus)?\b/)?.[0] ??
    message.match(/\bcan[-\s]*bus\b/i)?.[0];
  if (protocol) next.protocol = clean(/^rs-?485$/i.test(protocol) ? "RS-485" : protocol, 40);
  if (/\bunshielded\b/i.test(message)) next.cableType = "Unshielded";
  else if (/\bshielded\b/i.test(message)) next.cableType = "Shielded";
  else if (/\btwisted pair\b/i.test(message)) next.cableType = "Twisted pair";
  const length = message.match(/\b(?:approximately\s+)?(\d+(?:\.\d+)?)\s*(metres?|meters?|mm|feet|ft)\b/i);
  if (length) next.length = clean(`${length[1]} ${length[2]}`, 40);
  const connector = message.match(/\b((?:locking|circular|waterproof|sealed)\s+connectors?)\b/i)?.[1];
  if (connector) next.connector = clean(connector, 60);
  const packaging = message.match(/\b((?:individual|protective|custom|bulk)(?:\s+[A-Za-z]+){0,4}\s+packaging)\b/i)?.[1];
  if (packaging) next.packaging = clean(packaging, 80);
  if (/\bnda\b/i.test(message)) next.drawings = "To be provided after an NDA is signed";
  else if (/\b(?:drawings?(?:\s+\w+){0,4}\s+later|provide the drawings later|drawings to follow)\b/i.test(message)) {
    next.drawings = "To be provided later";
  }
  if (/\b(moq|minimum order)\b/i.test(message)) next.moqRequest = "Confirm the minimum order quantity";
  if (/\b(price|pricing|cost per|per unit|approximate price)\b/i.test(message)) next.pricingRequest = "Confirm sample and production pricing";
  if (/\b(ship(?:ping|ment)?|freight)\b/i.test(message)) next.shippingRequest = "Confirm shipping arrangements";
  if (/\bcertif/i.test(message) && /\b(what|which|do you|confirm|understand)\b/i.test(message)) {
    next.certificationRequest = "Confirm which certifications apply to this project";
  }
  if (/\b(test every|before dispatch|tested before)\b/i.test(message)) {
    next.testingRequest = "Confirm whether every harness is tested before dispatch";
  }
  if (/\btest reports?\b/i.test(message)) next.reportRequest = "Confirm whether test reports can be provided";
  if (/\btraceability\b/i.test(message)) next.traceabilityRequest = "Confirm material traceability";
  return { ...next, product: product ? clean(product, 80) : undefined };
}

export type QuotationTurn = "prepare" | "review" | "revise" | "confirm" | "decline" | "discuss";

export function quotationTurn(message: string): QuotationTurn {
  if (/\b(?:do not|don't)\s+submit\b/i.test(message) && /\b(show|review|draft|prepare|enquiry|inquiry)\b/i.test(message)) return "review";
  if (/\bshow me the (?:complete|corrected|updated|full)\b[\s\S]{0,80}\b(?:enquiry|inquiry|draft|rfq)\b/i.test(message) && !/\b(prepare|put together|draw up)\b/i.test(message)) return "review";
  if (/\b(?:do not|don't)\s+submit\b|\bnot ready to (?:submit|send)\b|\bdo not send\b/i.test(message)) return "decline";
  if (/\bbefore submitting\b/i.test(message) && /\b(prepare|draft|review|show me)\b/i.test(message)) return "prepare";
  if (/\bplease submit\b|\bsubmit (?:it|this|the|my)\b|\bdo the submission\b|\bsend it to (?:your|the) team\b|\bplease forward my enquiry\b|\b(?:please )?(?:email|send|share) (?:this|it|my details)\b|\bcontact me\b|\bplease email\b/i.test(message)) {
    return "confirm";
  }
  if (/\byes,?\s+prepare it\b|\byes,?\s+please\s+prepare\b/i.test(message)) return "prepare";
  if (/\b(prepare|draft|put together|draw up)\b[\s\S]{0,120}\b(enquiry|inquiry|rfq|quotation)\b|\b(?:show me the complete enquiry|enquiry for review|draft an rfq)\b/i.test(message)) {
    return "prepare";
  }
  if (/\b(?:show me everything|review the (?:enquiry|draft|rfq)|what (?:will|would) you send)\b/i.test(message)) return "review";
  if (/\b(?:change|update|revise|set) the\b|\badd (?:an?|the)\b/i.test(message)) return "revise";
  return "discuss";
}

export function leadKey(requirements: LeadRequirements) {
  return requirements.phone || requirements.email || null;
}

export function acceptsPendingConsent(message: string, awaitingConsent: boolean) {
  if (CONSENT_NO.test(message)) return false;
  if (CONSENT_YES.test(message)) return true;
  return awaitingConsent && DIRECT_YES.test(message.trim());
}

function rememberContact(current: AssistantState, requirements: LeadRequirements, message: string, agreed: boolean) {
  const prior = current.sessionContact;
  const email = requirements.email?.toLowerCase();
  const phone = requirements.phone;
  if (!email && !phone && !prior) return undefined;
  const nextEmail = email || prior?.email;
  const nextPhone = phone || prior?.phone;
  if (!nextEmail && !nextPhone) return undefined;
  const statedName = requirements.name && /\s/.test(requirements.name) ? requirements.name : undefined;
  const declined = CONSENT_NO.test(message);
  const granted = agreed || CONSENT_YES.test(message);
  return {
    email: nextEmail,
    phone: nextPhone,
    name: statedName || prior?.name || requirements.name,
    ...(prior?.organization ? { organization: prior.organization } : {}),
    enquiryConsent: declined ? false : granted ? true : prior?.enquiryConsent === true,
  };
}

function conversationStage(input: {
  message: string;
  enquiryType: AssistantState["enquiryType"];
  turn: QuotationTurn;
  action: LeadPlan["action"];
  submission: EnquirySubmission;
  enquiryPhase: AssistantState["enquiryPhase"];
  hasProject: boolean;
}): ConversationStage {
  if (input.submission === "SMTP_ACCEPTED") return "submitted";
  if (input.submission === "FAILED" || input.submission === "DELIVERY_UNKNOWN") return "failed";
  if (input.action === "send" || input.submission === "SUBMITTING") return "processing";
  if (input.action === "ask-consent") return "confirmation";
  if (input.turn === "revise") return "revision";
  if (input.turn === "prepare" || input.turn === "review" || input.enquiryPhase === "draft") return "review";
  if (input.enquiryType === "support" || input.enquiryType === "complaint") return "support";
  if (input.enquiryType === "technical") return "technical";
  if (/\b(price|pricing|payment|shipping|freight|ddp|timeline|lead time)\b/i.test(input.message)) return "commercial";
  if (input.hasProject) return "qualification";
  return "discovery";
}

export function decideLead(state: AssistantState | undefined, message: string, intent: ChatIntent): LeadPlan {
  const current = state ?? emptyAssistantState();
  if (SENSITIVE.test(message)) {
    return { state: { ...current, intent }, action: "none", blockedSensitive: true };
  }

  let consent = current.consent;
  if (CONSENT_NO.test(message)) consent = "declined";
  else if (CONSENT_YES.test(message)) consent = "granted";

  const isolated = isolateProject(current, message);
  const captured = capture(isolated.requirements, message);
  const absorbed = absorbCustomerMessage(isolated, captured, captured.product ?? isolated.product, message);
  const requirements = absorbed.requirements;
  const awaitingConsent = isolated.submission === "AWAITING_CONSENT" || current.submission === "AWAITING_CONSENT";
  const agreed = acceptsPendingConsent(message, awaitingConsent);
  const sessionContact = rememberContact(current, requirements, message, agreed);
  const turn = quotationTurn(message);
  if (agreed) consent = "granted";
  else if (awaitingConsent && (CONSENT_NO.test(message) || /^(?:no|not now)(?:[.!]|\s|,|$)/i.test(message.trim()))) consent = "declined";
  let working = requirements;
  const storedKey = leadKey(requirements);
  const wantsDelivery = turn === "confirm" || agreed;
  const canUseStoredContact = Boolean(sessionContact && (sessionContact.email || sessionContact.phone) && consent !== "declined");
  if (wantsDelivery && canUseStoredContact && sessionContact?.enquiryConsent) {
    if (!storedKey) {
      working = {
        ...requirements,
        email: requirements.email || sessionContact.email,
        phone: requirements.phone || sessionContact.phone,
        name: requirements.name || sessionContact.name,
        company: requirements.company || sessionContact.organization,
      };
    }
    consent = "granted";
  } else if (wantsDelivery && canUseStoredContact && !storedKey && sessionContact) {
    working = {
      ...requirements,
      email: requirements.email || sessionContact.email,
      phone: requirements.phone || sessionContact.phone,
      name: requirements.name || sessionContact.name,
      company: requirements.company || sessionContact.organization,
    };
  }
  const key = leadKey(working);
  const acceptedAlready = isolated.submission === "SMTP_ACCEPTED";
  const draftRevision = isolated.draftRevision ?? 0;
  const sameRevision = isolated.acceptedRevision === undefined || isolated.acceptedRevision === draftRevision;
  const duplicate = Boolean(key && isolated.leadKey === key && acceptedAlready && sameRevision);
  const commercial = COMMERCIAL.has(intent) || Boolean(key);
  let action: LeadPlan["action"] = "none";
  let consentAsked = current.consentAsked;

  if (key && consent === "granted" && !duplicate) action = "send";
  else if (key && consent === "unknown" && !sessionContact?.enquiryConsent && (turn === "confirm" || (commercial && !consentAsked))) {
    action = "ask-consent";
    consentAsked = true;
  }

  const knownProduct = absorbed.product;
  let submission: EnquirySubmission = acceptedAlready ? "SMTP_ACCEPTED" : "NOT_SUBMITTED";
  let enquiryPhase = isolated.enquiryPhase ?? "collecting";
  let revision = draftRevision;
  if (turn === "prepare" || turn === "review" || turn === "revise" || turn === "decline") {
    if (action === "ask-consent") consentAsked = current.consentAsked;
    action = "none";
    if (turn === "decline") enquiryPhase = "declined";
    if (turn === "prepare" || turn === "review") enquiryPhase = "draft";
    if (turn === "revise") {
      revision += 1;
      if (acceptedAlready) submission = "NOT_SUBMITTED";
    }
  }
  if (!acceptedAlready) {
    if (action === "send") submission = "SUBMITTING";
    else if (action === "ask-consent") submission = "AWAITING_CONSENT";
    else if (!key && (knownProduct || requirements.quantity || requirements.destination || requirements.application || commercial)) submission = "AWAITING_INFORMATION";
    else if (current.submission === "FAILED" || current.submission === "DELIVERY_UNKNOWN") submission = current.submission;
  }

  const nextState: AssistantState = {
    ...isolated,
    intent,
    product: knownProduct,
    requirements: working,
    consent,
    consentAsked,
    submission,
    enquiryPhase,
    sessionContact,
    leadKey: isolated.leadKey,
    enquiryType: absorbed.enquiryType,
    items: absorbed.items,
    activeProjectId: absorbed.activeProjectId,
    draftRevision: revision,
    optionalDeclined: absorbed.optionalDeclined,
    projects: absorbed.projects ?? isolated.projects,
    stage: conversationStage({
      message,
      enquiryType: absorbed.enquiryType,
      turn,
      action,
      submission,
      enquiryPhase,
      hasProject: Boolean(knownProduct || working.purpose || working.destination || working.market || absorbed.items.some((item) => item.status === "active")),
    }),
  };
  return {
    state: { ...nextState, projects: rememberActiveProject(nextState) },
    action,
    blockedSensitive: false,
  };
}

export function markLeadResult(state: AssistantState, ok: boolean, key: string | null, submission?: EnquirySubmission): AssistantState {
  const next = submission ?? (ok ? "SMTP_ACCEPTED" : "FAILED");
  const accepted = next === "SMTP_ACCEPTED";
  const updated: AssistantState = {
    ...state,
    submission: next,
    stage: accepted ? "submitted" : next === "FAILED" || next === "DELIVERY_UNKNOWN" ? "failed" : state.stage,
    leadStatus: accepted ? "sent" : next === "FAILED" ? "failed" : "none",
    leadKey: accepted ? key : state.leadKey,
    acceptedRevision: accepted ? state.draftRevision ?? 0 : state.acceptedRevision,
  };
  return { ...updated, projects: rememberActiveProject(updated) };
}

function displayPhrase(value: string) {
  const trimmed = value.trim();
  return trimmed.charAt(0).toUpperCase() + trimmed.slice(1);
}

export function quantityForEnquiry(quantity: string | undefined) {
  if (!quantity?.trim()) return "Not provided";
  const counts = [...quantity.matchAll(/\b\d[\d,]*\b/g)].map((match) => match[0].replace(/,/g, ""));
  const unique = [...new Set(counts)];
  const countable = /\b(nos|pcs|pieces|units|sets|harnesses|assemblies|prototypes)\b/i.test(quantity);
  if (unique.length === 1 && countable) return `${unique[0]} units`;
  return quantity;
}

export function destinationForEnquiry(requirements: LeadRequirements) {
  const place = requirements.destination?.trim() || "";
  const country = requirements.country?.trim() || "";
  const usa = /\b(usa|united states)\b/i.test(`${place} ${country}`);
  if (!place) return "Not provided";
  if (place && usa && !/\b(usa|united states)\b/i.test(place)) return `${place}, USA`;
  if (place && country && !place.toLowerCase().includes(country.toLowerCase())) return `${place}, ${country}`;
  return place;
}

export function qualifiedEnquiry(state: AssistantState) {
  return canSubmitEnquiry(state);
}

export function quotationEnquiryFromState(
  state: AssistantState,
  input: { reference: string; submittedAt: string; testLabel?: boolean; transcript?: string },
): QuotationEnquiry {
  const person = [state.sessionContact?.name, state.requirements.name].filter((item): item is string => Boolean(item?.trim())).sort((left, right) => right.trim().length - left.trim().length)[0];
  const product = state.product?.replace(/\bharnesses\b/gi, "harness").replace(/\bassemblies\b/gi, "assembly");
  const light = isLightEnquiry(state.enquiryType);
  return {
    reference: input.reference,
    submittedAt: input.submittedAt,
    name: person?.trim() || "Not provided",
    email: state.requirements.email?.trim() || state.sessionContact?.email || "Not provided",
    phone: state.requirements.phone || state.sessionContact?.phone,
    product: product ? displayPhrase(product) : light ? enquiryPurpose(state) || "General business enquiry" : "Not provided",
    quantity: [state.requirements.sampleQuantity, state.requirements.productionQuantity].filter((item) => item?.trim()).join("; ") || quantityForEnquiry(state.requirements.quantity),
    application: state.requirements.application ? displayPhrase(state.requirements.application) : light ? "Not requested" : "Not provided",
    destination: light ? state.requirements.market || state.requirements.customerLocation || "Not requested" : destinationForEnquiry(state.requirements),
    requestedDelivery: state.requirements.timeline?.trim() || "Not provided",
    drawings: state.requirements.drawings?.trim() || "Not provided",
    consent: state.consent === "granted" ? "Yes" : "No",
    testLabel: input.testLabel,
    transcript: input.transcript,
    detailRows: [
      ["Organization", state.requirements.company || state.sessionContact?.organization],
      ["Job title", state.requirements.jobTitle],
      ["Industry", state.requirements.industry],
      ["Market of interest", state.requirements.market],
      ["Customer location", state.requirements.customerLocation],
      ["Enquiry purpose", state.requirements.purpose],
      ["Communication protocol", state.requirements.protocol],
      ["Cable type", state.requirements.cableType],
      ["Cable length", state.requirements.length],
      ["Connector type", state.requirements.connector],
      ["Initial sample quantity", state.requirements.sampleQuantity],
      ["Estimated production volume", state.requirements.productionQuantity],
      ["Packaging", state.requirements.packaging],
      ["MOQ", state.requirements.moqRequest],
      ["Pricing", state.requirements.pricingRequest],
      ["Shipping", state.requirements.shippingRequest],
      ["Certifications", state.requirements.certificationRequest],
      ["Testing", state.requirements.testingRequest],
      ["Test reports", state.requirements.reportRequest],
      ["Material traceability", state.requirements.traceabilityRequest],
      ...activeRequirements(state).map((item): [string, string] => [item.label, item.value]),
    ].flatMap((row) => {
      const value = row[1]?.trim();
      if (!value || /^0{2,}\b/.test(value) || /\b(initially|followed by approximately|to discuss technical requirements)\b/i.test(value)) return [];
      return [[row[0], value] as [string, string]];
    }),
    enquiryType: state.enquiryType,
    organization: state.requirements.company || state.sessionContact?.organization,
    purpose: enquiryPurpose(state) || undefined,
  };
}

function filled(label: string, value: string | undefined) {
  const text = value?.trim();
  if (!text || text === "Not provided") return "";
  return `- ${label}: ${text}`;
}

export function formatQuotationDraft(state: AssistantState) {
  const requirements = state.requirements;
  const emailOnFile = Boolean(state.sessionContact?.email) || state.onboarding === "registered";
  const email = requirements.email?.trim() ? requirements.email.trim() : emailOnFile ? "the email you provided for this session" : "";
  const timing = requirements.timeline?.trim() ? `${requirements.timeline.trim()}, subject to confirmation` : "";
  const light = isLightEnquiry(state.enquiryType);
  const requests = [
    requirements.moqRequest,
    requirements.pricingRequest,
    requirements.shippingRequest,
    requirements.certificationRequest,
    requirements.testingRequest,
    requirements.reportRequest,
    requirements.traceabilityRequest,
  ].filter((item): item is string => Boolean(item));
  const grouped = new Map<string, string[]>();
  const overviewText = [
    state.product,
    requirements.application,
    requirements.industry,
    requirements.cableType,
    requirements.packaging,
    requirements.protocol,
    requirements.connector,
    requirements.sampleQuantity,
    requirements.productionQuantity,
  ]
    .filter(Boolean)
    .join("\n")
    .toLowerCase();
  for (const item of activeRequirements(state)) {
    if (/\b(show me|corrected draft|before submission|organize all|remains unchanged|do not submit|do not include|you have missed|what would you recommend|we are developing)\b/i.test(item.value)) continue;
    if (overviewText.includes(item.value.toLowerCase())) continue;
    const list = grouped.get(item.category) ?? [];
    list.push(item.value);
    grouped.set(item.category, list);
  }
  const displayName = state.sessionContact?.name && state.sessionContact.name.length > (requirements.name?.length ?? 0) ? state.sessionContact.name : requirements.name;
  const customer = [
    filled("Name", displayName),
    filled("Organization", requirements.company || state.sessionContact?.organization),
    filled("Job title", requirements.jobTitle),
    email ? `- Email: ${email}` : "",
    filled("Phone", requirements.phone || state.sessionContact?.phone),
    filled("Customer location", requirements.customerLocation),
  ].filter(Boolean);
  const title = light ? "## Business enquiry for your review" : "## Quotation enquiry for your review";
  const intro = light
    ? "This is a draft for the sales team. No email has gone to the sales team."
    : "This is a draft for the sales team. It is not a price, a design approval, or a confirmed delivery date. No email has gone to the sales team.";
  const overview = light
    ? [
        filled("Purpose", requirements.purpose),
        filled("Industry", requirements.industry ? displayPhrase(requirements.industry) : undefined),
        filled("Market of interest", requirements.market),
        filled("Product", state.product ? displayPhrase(state.product) : undefined),
      ].filter(Boolean)
    : [
        filled("Industry", requirements.industry ? displayPhrase(requirements.industry) : undefined),
        filled("Product", state.product ? displayPhrase(state.product) : undefined),
        filled("Application", requirements.application ? displayPhrase(requirements.application) : undefined),
        filled("Communication protocol", requirements.protocol ? displayPhrase(requirements.protocol) : undefined),
        filled("Cable type", requirements.cableType ? displayPhrase(requirements.cableType) : undefined),
        filled("Cable length", requirements.length),
        filled("Connector type", requirements.connector ? displayPhrase(requirements.connector) : undefined),
        filled("Initial sample quantity", requirements.sampleQuantity),
        filled("Estimated production volume", requirements.productionQuantity),
        requirements.sampleQuantity || requirements.productionQuantity ? "" : filled("Quantity you stated", requirements.quantity),
        filled("Shipping destination", destinationForEnquiry(requirements) === "Not provided" ? undefined : destinationForEnquiry(requirements)),
        filled("Requested timing", timing),
        filled("Packaging", requirements.packaging ? displayPhrase(requirements.packaging) : undefined),
        filled("Drawings", requirements.drawings),
      ].filter(Boolean);
  const sections = [...grouped.entries()].flatMap(([category, values]) => [
    "",
    `### ${category === "general" ? "Additional requirements" : displayPhrase(category)}`,
    ...values.map((value) => `- ${value}`),
  ]);
  const requestSection = requests.length
    ? ["", "### Requests for the sales team", "These are questions for the team to confirm. They are not VezeWire commitments.", ...requests.map((item) => `- ${item}`)]
    : [];
  return [
    title,
    "",
    intro,
    "",
    "### Customer",
    ...(customer.length ? customer : ["- Contact details can be added before submission."]),
    ...(overview.length ? ["", light ? "### What you asked" : "### Requirements you stated", ...overview] : []),
    ...sections,
    ...requestSection,
    "",
    "Please review this draft. Tell me what to change, or confirm that I should submit it to the sales team.",
  ].filter((line) => line !== undefined).join("\n");
}

export function quotationSubmittedReply(enquiry: QuotationEnquiry) {
  const person = enquiry.name && enquiry.name !== "Not provided" ? enquiry.name.split(/\s+/)[0] : "";
  const thanks = person ? `Thank you, ${person}. ` : "Thank you. ";
  const timing = enquiry.requestedDelivery && !/not provided|not requested/i.test(enquiry.requestedDelivery)
    ? " The requested timing is your request, not a confirmed delivery."
    : "";
  return `${thanks}Your enquiry has been submitted to our sales team. Reference ${enquiry.reference}. Our team can review your requirements and contact you using the details you provided.${timing}`;
}

export function enquiryTranscript(
  messages: Array<{ role: string; content: string }>,
  state: AssistantState,
) {
  const others = (state.projects ?? []).filter((project) => project.id !== state.activeProjectId);
  const terms = (values: Array<string | null | undefined>) => values.filter((value): value is string => Boolean(value && value.trim().length > 4)).map((value) => value.toLowerCase());
  const otherTerms = others.flatMap((project) => terms([project.label, project.product, project.requirements.industry, project.requirements.destination, project.requirements.application]));
  const activeTerms = terms([state.product, state.requirements.industry, state.requirements.application, state.requirements.company, state.requirements.destination]);
  const relevant = messages.filter((item) => {
    if (item.role !== "user" && item.role !== "assistant") return false;
    if (!others.length) return true;
    const text = item.content.toLowerCase();
    const mentionsOther = otherTerms.some((term) => text.includes(term));
    const mentionsActive = activeTerms.some((term) => text.includes(term));
    const shared = /\b(my name|email|phone|consent|submit|yes)\b/i.test(item.content);
    return !mentionsOther || mentionsActive || shared;
  });
  return relevant.map((item) => `${item.role === "user" ? "Customer" : "VezeWire"}: ${item.content}`).join("\n\n");
}

export function requirementSummary(requirements: LeadRequirements) {
  return Object.entries(requirements)
    .filter((entry) => entry[1])
    .map(([key, value]) => `${key}: ${value}`)
    .join("\n");
}
