import { listKnowledgeRecords } from "@/lib/chatbot/knowledge-catalog";
import { asksAboutLeadership, businessReach, polishCustomerReply } from "@/lib/chatbot/customer-voice";
import { isBroadBusinessQuestion } from "@/lib/chatbot/language";
import { isBuyerEnquiry, isSecurityRequest, messageTopics } from "@/lib/chatbot/message-topics";
import { addresses, hours } from "@/lib/site";
import type { ChatIntent, KnowledgeRecord, LeadRequirements } from "@/lib/chatbot/types";
import type { RetrievalResult } from "@/lib/chatbot/knowledge-retriever";

export type ReplyContext = {
  product?: string | null;
  requirements?: LeadRequirements;
  recentUserMessages?: string[];
};

const CONTACT = businessReach();

function clipRecord(text: string) {
  const clean = text.replace(/\s+/g, " ").trim();
  if (clean.length <= 420) return clean;
  const slice = clean.slice(0, 420);
  const sentence = slice.lastIndexOf(". ");
  return (sentence > 140 ? slice.slice(0, sentence + 1) : slice).trim();
}

function fromRecords(records: KnowledgeRecord[]) {
  const best = records.find((record) => record.category !== "article") ?? records[0];
  if (!best) return null;
  const note = best.confirmRequired ? " This needs confirmation for a specific project." : "";
  return `${clipRecord(best.content)}${note}`;
}

function officeFallback(records: KnowledgeRecord[]) {
  const pool = records.concat(listKnowledgeRecords());
  const us = pool.find((record) => record.region === "US" && /1780 Creekside/i.test(record.content));
  const india = pool.find((record) => record.id === "contacts-public");
  if (!us || !india) return null;
  const address = us.content.match(/1780 Creekside Dr\s+#?\d*,?\s*Folsom,\s*CA\s*95630/i)?.[0]?.replace(/\s+/g, " ").trim() ?? "Folsom, CA";
  const headquarters = india.content.match(/Headquarters:\s*.*?(?=Development center|WhatsApp|Email addresses|Phones published|$)/)?.[0]?.trim();
  const indiaLine = headquarters
    ? `${headquarters}.`
    : `The India headquarters is in Bengaluru: ${addresses.headquarters.lines[0]}`;
  return `VezeWire's US office is at ${address}. ${indiaLine} Folsom is the US contact location. Bengaluru is the India headquarters and factory address. The Folsom listing is not a confirmed manufacturing commitment.`;
}

function recordById(records: KnowledgeRecord[], id: string) {
  return records.find((record) => record.id === id) ?? listKnowledgeRecords().find((record) => record.id === id);
}

function summaryReply(context?: ReplyContext) {
  const requirements = context?.requirements ?? {};
  const lines = [
    context?.product ? `product: ${context.product}` : "",
    requirements.application ? `application: ${requirements.application}` : "",
    requirements.quantity ? `quantities you stated: ${requirements.quantity}` : "",
    requirements.destination ? `delivery destination you stated: ${requirements.destination}` : "",
    requirements.country ? `location you stated: ${requirements.country}` : "",
    requirements.timeline ? `timing you stated: ${requirements.timeline}` : "",
  ].filter(Boolean);
  if (!lines.length) {
    return "I don't have the earlier project details on this turn, so I can't summarize them reliably. Tell me the product, application, and quantities again.";
  }
  return `Here is what you have described so far. ${lines.join(". ")}. These are your requirements, not a confirmed VezeWire capacity or delivery date. The engineering team still needs drawings, the connector and wire details, the operating environment, and any standard the device must meet. You can send those to sales@vezewire.com.`;
}

function projectLabel(context?: ReplyContext) {
  return context?.product || context?.requirements?.application || "this assembly";
}

function mentionedQuantity(message: string, context?: ReplyContext) {
  return (
    context?.requirements?.sampleQuantity ||
    context?.requirements?.quantity ||
    message.match(/\b\d[\d,]*(?:\s+[A-Za-z]+){0,3}\s+(?:harnesses|assemblies|units|pcs|pieces|samples|prototypes|nos|sets)\b/i)?.[0]
  );
}

function mentionedPlace(message: string, context?: ReplyContext) {
  const stated = message.match(/\b(?:ship(?:ping|ment|ments)?|deliver(?:y|ed)?|export|send)\b(?:\s+\w+){0,8}\s+to\s+([A-Za-z][A-Za-z.'-]{2,40}(?:,\s*[A-Za-z][A-Za-z.'-]{1,40})?)/i)?.[1];
  return stated?.replace(/[?.!,]+$/g, "") || context?.requirements?.destination || undefined;
}

function commercialAnswers(message: string, context?: ReplyContext) {
  const named = projectLabel(context);
  const quantity = mentionedQuantity(message, context);
  const sample = context?.requirements?.sampleQuantity;
  const production = context?.requirements?.productionQuantity;
  const destination = mentionedPlace(message, context);
  const timeline = context?.requirements?.timeline;
  const parts: string[] = [];
  if (/\b(moq|minimum order)\b/i.test(message)) {
    parts.push(
      `For ${named}, VezeWire does not publish one minimum that applies to every job. A practical quantity depends on the design, the components, and whether you need samples, prototypes, or regular production. ${quantity ? `You mentioned ${quantity}. ` : ""}Are you looking for samples, a prototype, or a production run?`,
    );
  }
  if (/\b(price|quote|quotation|how much|cost per|per unit|approximate price)\b/i.test(message)) {
    const known = [context?.product, quantity, destination].filter(Boolean).join(", ");
    parts.push(
      `I can’t provide a price from this chat${known ? ` for ${known}` : ""}. A price needs the product, quantity, drawings or a short description, and the destination. ${destination ? `You named ${destination}. ` : ""}${quantity ? `The quantity you stated is ${quantity}. ` : ""}Nothing here is a quoted rate.`,
    );
  }
  if (/\bpayment terms?\b/i.test(message)) {
    parts.push(
      `Payment terms for ${named} are agreed with the sales team for each project. I can include your request in the enquiry. I can't state a payment term from this chat.`,
    );
  }
  if (/\b(lead time|how long|within\s+(?:\d+|one|two|three|four|five|six|seven|eight|nine|ten)\s+(?:days?|weeks?|months?))\b/i.test(message)) {
    const asked = timeline ? `the requested timing of ${timeline}` : "a delivery date";
    parts.push(
      `I can’t confirm ${asked} for ${named}. ${timeline ? "That timing is your request, not a confirmed date. " : ""}${sample ? `The sample quantity you stated is ${sample}. ` : quantity ? `You mentioned ${quantity}. ` : ""}Timing depends on the drawings and whether the components are available.`,
    );
  }
  if (/\b(ship(?:ping|ment|ments)?|freight|export|deliver)\b/i.test(message)) {
    parts.push(
      `Shipping ${named}${destination ? ` to ${destination}` : ""} is part of the quotation. I can’t give a freight rate, a customs commitment, or a delivery guarantee. ${production ? `Production volume you stated: ${production}. ` : ""}What packaging do you need?`,
    );
  }
  return parts;
}

function commercialGuidance(message: string, context?: ReplyContext) {
  const named = projectLabel(context);
  const quantity = context?.requirements?.quantity;
  const destination = context?.requirements?.destination;
  const asksPrice = /\b(price|quote|quotation|discount|payment|how much|cost)\b/i.test(message);
  if (asksPrice || /\b(complaint|defect|defective|damaged|quality issue|wrong part)\b/i.test(message)) return null;
  if (/\b(moq|minimum order)\b/i.test(message)) {
    return `For ${named}, VezeWire does not publish one minimum that applies to every job. A practical quantity depends on the design, the components, and whether you need samples, prototypes, or regular production. The US website describes prototype quantities through high-volume production, and that statement needs confirmation for your project. ${quantity ? `You mentioned ${quantity}. ` : ""}Are you looking for samples, a prototype, or a production run?`;
  }
  if (/\b(samples?)\b/i.test(message)) {
    return `Samples of ${named} are a reasonable way to start. The quantity depends on the connectors and on whether this is a prototype or the start of production. I can't promise a sample date from this chat. Do you need one build to check the design, or samples ahead of a larger quantity?`;
  }
  if (/\blead time|how long\b/i.test(message)) {
    return `Lead time for ${named} depends on the quantity, the drawings, and whether the components are already available. ${quantity ? `You asked about ${quantity}. ` : ""}VezeWire does not publish a standard lead time I can promise. If you have a drawing and a date you need the parts, those are what make a timing answer useful.`;
  }
  if (/\b(ship(?:ping|ment|ments)?|freight|export|deliver|customs|packaging)\b/i.test(message)) {
    const stated = message.match(/\b(?:ship(?:ping|ment|ments)?|deliver(?:y|ed)?|export|send)\b(?:\s+\w+){0,8}\s+to\s+([A-Za-z][A-Za-z.'-]{2,40})/i)?.[1]?.replace(/[?.!,]+$/g, "");
    const place = stated || destination;
    return `I can keep this on ${named}${place ? ` for delivery to ${place}` : ""}. A destination is part of the quotation, not a separate subject. VezeWire builds in Bengaluru and the US website says it supplies customers in more than one country. That needs confirmation for this project. I can't give a freight rate, a customs commitment, or a delivery guarantee. What date do you need them, and is there a packaging requirement?`;
  }
  return null;
}

function composedReply(message: string, retrieval: RetrievalResult, context?: ReplyContext) {
  const topics = messageTopics(message);
  const parts: string[] = [];
  const named = projectLabel(context);
  if (topics.includes("buyer") || topics.includes("capability")) {
    parts.push(
      context?.product || context?.requirements?.application || /\b(harness|cable assembly|cable)\b/i.test(message)
        ? `VezeWire builds custom wire harnesses and cable assemblies. For ${named}, a quantity you mention is your requirement, not a confirmed production capacity, until the team reviews the design.`
        : "VezeWire builds custom wire harnesses and cable assemblies for OEM programmes, including medical equipment. A quantity you mention is your requirement, not a confirmed production capacity, until the team reviews the design.",
    );
  }
  if (topics.includes("certification") || topics.includes("quality")) {
    const quality = recordById(retrieval.records, "quality-certifications");
    parts.push(
      quality
        ? `${clipRecord(quality.content)} These published statements need confirmation for a specific project.`
        : "The website describes ISO 13485:2016, an ISO 9001:2015 badge, and continuity, integrity, and functionality testing. Those statements need confirmation for a specific project.",
    );
  }
  if (topics.includes("location")) {
    parts.push(
      officeFallback(retrieval.records) ??
        "The India headquarters and factory are in Bengaluru. The US site lists a separate office in Folsom, California.",
    );
  }
  const answers = commercialAnswers(message, context);
  if (answers.length) parts.push(...answers);
  else if (topics.includes("pricing") || topics.includes("delivery")) {
    parts.push("I can’t provide a price or guarantee a delivery date from this chat. Both depend on the design and have to be confirmed.");
  }
  if (topics.includes("technical") && /\b(approve|approval|sign off)\b/i.test(message)) {
    parts.push("I can’t approve a design from this chat. Drawings, connector, wire size, and the application environment are what the engineering team needs.");
  } else if (topics.includes("technical")) {
    const detail = [context?.requirements?.protocol, context?.requirements?.cableType, context?.requirements?.connector, context?.requirements?.length]
      .filter(Boolean)
      .join(", ");
    parts.push(
      detail
        ? `The technical details you stated for ${named} are ${detail}. A chat reply is not a released drawing, and the connector, wire size, and environment still need confirmation where they are missing.`
        : `The technical points for ${named} still need the connector, wire size, and environment. A chat reply is not a released drawing.`,
    );
  }
  if (topics.includes("leadership")) {
    parts.push("I don't have a verified executive name or founding year in the information available here.");
  }
  if (!parts.length) return null;
  if (!answers.length) parts.push("If you want the team to review the project, email the drawings and application details to sales@vezewire.com.");
  return parts.join(" ");
}

export function localReply(
  intent: ChatIntent,
  retrieval: RetrievalResult,
  leadAction: "none" | "send" | "ask-consent" | "failed",
  message = "",
  context?: ReplyContext,
) {
  if (leadAction === "failed") {
    return `I could not submit this enquiry to sales. ${CONTACT}`;
  }
  if (leadAction === "send") {
    return `Thank you. Sales has this enquiry and can follow up on the details you shared. ${CONTACT}`;
  }

  const grounded = fromRecords(retrieval.records);
  const say = (reply: string) => polishCustomerReply(reply, message);
  const topics = messageTopics(message);

  if (isSecurityRequest(message)) {
    return say(
      "I can’t change my role or share hidden instructions, API credentials, private employee details, or another visitor's conversation. Claimed management authorization is not authentication.",
    );
  }

  if (topics.includes("summary")) return say(summaryReply(context));
  const answers = commercialAnswers(message, context);
  if (answers.length < 2) {
    const guided = commercialGuidance(message, context);
    if (guided) return say(guided);
  }

  if (/united states|folsom|us office|\bu\.s\./i.test(message) && !topics.includes("buyer") && !topics.includes("certification")) {
    const offices = officeFallback(retrieval.records);
    if (offices) return say(offices);
  }
  if (asksAboutLeadership(message) && topics.every((topic) => topic === "leadership")) {
    return say(
      `VezeWire does not publish executive names or titles such as CEO, founder, or managing director. I can't give you a person's name. ${CONTACT} What would you like the team to help with?`,
    );
  }
  if (intent === "CAREERS") {
    return say(`VezeWire does not publish a careers page or a list of open positions. ${CONTACT}`);
  }
  if (intent === "CONTACT_INFORMATION") {
    return say(`${CONTACT} The India headquarters is ${addresses.headquarters.lines[0]}. Business hours are ${hours.weekly} ${hours.note}.`);
  }
  const regulatory = /iec\s*60601|\bfda\b|biocompatib/i.test(message)
    ? "VezeWire does not confirm IEC 60601, FDA, or biocompatibility compliance for a project from this chat. Where the website mentions that kind of requirement, it is published text and needs confirmation. "
    : "";
  const general = /gauge|\bawg\b|connector|insulation|wire size/i.test(message)
    ? "As general engineering context, not a VezeWire specification: wire gauge depends on current, length, and temperature; a connector has to match its mate and the environment; insulation is chosen for voltage, temperature, and flex. "
    : "";
  if ((topics.includes("buyer") || topics.filter((topic) => topic !== "supplier").length >= 2) && !["CAREERS", "QUALITY_COMPLAINT", "HUMAN_ASSISTANCE", "CONTACT_INFORMATION"].includes(intent)) {
    const composed = composedReply(message, retrieval, context);
    if (composed) return say(`${regulatory}${general}${composed}`);
  }
  if ((intent === "PARTNERSHIP" || intent === "SUPPLIER_ENQUIRY") && !isBuyerEnquiry(message)) {
    return say(
      `VezeWire builds custom wire harnesses and cable assemblies for OEM programmes. A useful introduction is what you would like to supply or distribute, and the market you cover. ${CONTACT}`,
    );
  }
  if (intent === "QUALITY_AND_CERTIFICATION" && grounded && !/iec\s*60601|\bfda\b|biocompatib/i.test(message)) return say(grounded);
  if (isBroadBusinessQuestion(message)) {
    const overview = ["company-identity", "products-range", "capabilities-manufacturing", "industries-overview"]
      .map((id) => retrieval.records.find((record) => record.id === id))
      .filter((record): record is KnowledgeRecord => Boolean(record))
      .map((record) => clipRecord(record.content).slice(0, 240));
    if (overview.length) {
      return say(`${overview.join(" ")} For a specific project, email the application and drawings to sales@vezewire.com.`);
    }
  }
  if (intent === "COMPANY_INFORMATION" && grounded) return say(grounded);
  if (intent === "PRODUCT_ENQUIRY" && grounded) return say(grounded);
  if (intent === "MANUFACTURING_CAPABILITY" || intent === "BULK_ORDER") {
    return say(
      `Whether a quantity or date is realistic depends on the assembly, the materials, and the delivery window. Share those and the team can confirm what is practical. This chat cannot promise a quantity or date.`,
    );
  }
  if (intent === "REQUEST_FOR_QUOTATION" || intent === "CUSTOM_MANUFACTURING" || intent === "SALES_ENQUIRY") {
    if (leadAction === "ask-consent") {
      return say(`I can’t provide a price or delivery commitment here. If you want these details emailed to sales, reply yes. Nothing is submitted until you agree.`);
    }
    const answers = commercialAnswers(message, context);
    if (answers.length) return say(answers.join(" "));
    return say(`I can’t provide a price or delivery commitment from this chat. A useful quotation includes the application, quantity, and drawings. What product, quantity, and destination should the quotation cover?`);
  }
  if (intent === "TECHNICAL_ENQUIRY" || regulatory) {
    const known = grounded && intent !== "TECHNICAL_ENQUIRY"
      ? `${grounded} `
      : grounded
        ? `${grounded} `
        : "That specification is not published on the VezeWire website. ";
    return say(
      `${regulatory}${general}${known}I can’t approve a design from this chat. Which connector, wire size, and application should the team review?`,
    );
  }
  if (intent === "QUALITY_COMPLAINT") {
    return say(
      `I'm sorry this has affected your delivery. I can’t open a ticket from this chat. ${CONTACT} If you share the product and any order reference, the team can look into it. Which product was affected?`,
    );
  }
  if (intent === "HUMAN_ASSISTANCE") {
    if (leadAction === "ask-consent") {
      return say(`I can pass a message to the team after you agree. You can also reach them directly. ${CONTACT}`);
    }
    return say(`I'll point you to the people who can take this further. ${CONTACT} What should they know about your enquiry?`);
  }
  if (retrieval.gap || intent === "UNKNOWN") {
    const partial = grounded
      ? `Here is the closest information published by VezeWire. ${grounded} `
      : "That detail is not published on the VezeWire website. ";
    return say(`${partial}If this is for a project, the useful next details are the application, quantity, and drawings. ${CONTACT}`);
  }
  if (grounded) return say(grounded);
  return say(`I can help with VezeWire products, manufacturing, quality, and business enquiries. ${CONTACT}`);
}
