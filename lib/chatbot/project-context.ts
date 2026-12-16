import type {
  AssistantState,
  EnquirySubmission,
  EnquiryType,
  LeadRequirements,
  ProjectRecord,
  ProjectRequirement,
  QuickReply,
  RequirementKind,
} from "@/lib/chatbot/types";

const PROFILE_KEYS = ["name", "company", "email", "phone", "jobTitle", "customerLocation", "country"] as const;
const STOP_PROJECT_WORDS = new Set(["cable", "cables", "custom", "assemblies", "assembly", "project", "enquiry", "inquiry", "requirements", "requirement", "harness", "harnesses", "wire", "wiring", "separate", "equipment"]);

const LIGHT = new Set<EnquiryType>(["general", "availability", "technical", "callback", "partnership", "distributor", "support", "complaint"]);

export function isLightEnquiry(type: EnquiryType | undefined) {
  return Boolean(type && LIGHT.has(type));
}

function clean(value: string, max: number) {
  return value.replace(/[\u0000-\u001F<>]/g, "").replace(/\s+/g, " ").trim().slice(0, max);
}

function slug(value: string) {
  const id = value.toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "").slice(0, 48);
  return id || "requirement";
}

export function explicitProduct(message: string) {
  const custom = message.match(/\b(custom\s+(?:[A-Za-z0-9/+-]{1,24}\s+){0,8}(?:wiring|wire|cable)\s+(?:harness(?:es)?|assembl(?:y|ies)))\b/i);
  const plain = message.match(/\b((?:[A-Za-z0-9/+-]{1,24}\s+){0,4}(?:wiring|wire|cable)\s+(?:harness(?:es)?|assembl(?:y|ies))|(?:m250|drone|medical)\s+harness(?:es)?)\b/i);
  const raw = custom?.[1] ?? plain?.[1];
  if (!raw) return undefined;
  return clean(raw.replace(/^(?:(?:for|a|an|the|our|please|about|of|enquiry|inquiry|quotation|prepare|\d[\d,]*)\s+)+/i, ""), 120) || undefined;
}

function preferSpecific(current: string | null | undefined, next: string | undefined) {
  if (!next) return current ?? null;
  if (!current) return next;
  const left = current.toLowerCase();
  const right = next.toLowerCase();
  if (left.includes(right) && left.length > right.length) return current;
  return next;
}

function preferPlace(current: string | null | undefined, next: string | undefined) {
  if (!next) return current ?? undefined;
  if (!current) return next;
  if (/^(usa|united states|germany|india|france|spain|japan|italy|canada|australia)$/i.test(current) && !next.toLowerCase().includes(current.toLowerCase())) {
    return `${next}, ${/^usa$/i.test(current) ? "USA" : current}`;
  }
  if (current.toLowerCase().includes(next.toLowerCase()) && current.length > next.length) return current;
  return next;
}

function placePhrase(raw: string) {
  return clean(raw.replace(/^(?:the|our|a|an)\s+/i, "").replace(/[?.!]+$/g, ""), 80);
}

function withRegion(place: string, message: string) {
  if (/,/.test(place)) return place;
  const region = message.match(/\b(Germany|France|Spain|Italy|India|Japan|Canada|Australia|Netherlands|Belgium|Sweden|Norway|Singapore|United States|USA|United Kingdom|UAE)\b/i)?.[1];
  if (!region || place.toLowerCase().includes(region.toLowerCase())) return place;
  const label = /^usa$/i.test(region) ? "USA" : region.charAt(0).toUpperCase() + region.slice(1);
  return `${place}, ${label}`;
}

function namedPlace(message: string, pattern: RegExp) {
  const found = message.match(pattern)?.[1];
  if (!found || /^(me|us|you|them|sales|this|that|it|destination)$/i.test(found.trim())) return undefined;
  return withRegion(placePhrase(found), message);
}

function categoryOf(text: string) {
  if (/\b(nda|non-disclosure)\b/i.test(text)) return "nda";
    if (/\b(payment|pricing|price|contract|agreement|commercial|moq)\b/i.test(text)) return "commercial";
  if (/\b(ddp|exw|fob|cif|shipping|freight|incoterm|logistics|customs)\b/i.test(text)) return "logistics";
  if (/\b(traceab|certif|compliance|quality|defect|corrective|standard)\b/i.test(text) || /\b[A-Z]{2,}(?:\s*-?\s*\d{2,})?\b/.test(text)) return "quality";
  if (/\b(validat|engineering|design|develop|feasib|capacity)\b/i.test(text)) return "engineering";
  if (/\b\d+\s*v\b|voltage|current|\bawg\b/i.test(text)) return "electrical";
  if (/\b(temperature|humidity|waterproof|environment|salt spray)\b/i.test(text) || /\bIP\d{2}\b/i.test(text)) return "environmental";
  if (/\b(drawing|document|report|packag)\b/i.test(text)) return "documentation";
  if (/\b(cable|shield|vibration|temperature|material|sensor|connector|voltage|harness|test|biocompat|traceab)\b/i.test(text)) return "technical";
  return "general";
}

function kindOf(text: string): RequirementKind {
  if (/\?/.test(text) || /^(?:what|which|can you|do you|how)\b/i.test(text)) return "question";
  if (/\b(prefer|ideally|if possible)\b/i.test(text)) return "preference";
  return "requirement";
}

function listFragments(message: string) {
  const found: string[] = [];
  const sentences = message.split(/(?<=[.!?])\s+|\n/);
  for (const sentence of sentences) {
    const conversational = /^(?:hi|hello|please|show me|yes|keep this|there are several|everything else|let's|lets)\b/i.test(sentence.trim());
    const asking = sentence.includes("?");
    const stating = /\b(need|require|including|include|withstand|provide|confirm)\b/i.test(sentence);
    if (conversational || (!asking && !stating)) continue;
    if (/\b(show me|prepare the|prepare a|prepare an|for review|before submission|everything else|can your team|corrected draft|do not submit|do not include|organize all|remains unchanged|what would you recommend|we are developing)\b/i.test(sentence)) continue;
    if (/\bwant to discuss\b/i.test(sentence)) continue;
    const parts = asking ? [sentence.replace(/\?+$/, "")] : sentence.split(/,|\band\b/i);
    for (const part of parts) {
      const text = clean(
        part
          .replace(/^.*\b(?:we need|i need|we require|we also require|need|require|including|include|looking for|please confirm|confirm)\b/i, "")
          .replace(/^(?:a|an|the|our|also|initially|followed by|approximately)\s+/i, "")
          .replace(/[?.!]+$/g, "")
          .trim(),
        140,
      );
      if (text.length < 3) continue;
      if (/^(?:yes|no|please|thanks|hello|hi|samples?|prototypes?|units?|initially|also)$/i.test(text)) continue;
      if (/^(?:to discuss|followed by|approximately)\b/i.test(text)) continue;
      if (/\brevised to\b|\bfrom\s+\d[\d,]*\s+to\s+\d/i.test(text)) continue;
      if (/\b\d[\d,]*\s+(?:prototypes?|samples?)\b/i.test(text)) continue;
      if (/\b\d[\d,]*\s+units?\s+(?:per|every|a)\s+month\b/i.test(text)) continue;
      if (/^\d[\d,]*\s+units?$/i.test(text)) continue;
      if (/\b(?:quotation|enquiry|inquiry|draft|submission)\b/i.test(text) && text.length < 48) continue;
      const words = text.split(/\s+/).filter(Boolean);
      if (words.length < 2 && !/\b(?:rohs|reach|ppap|apqp|ddp|exw|fob|cif|nda)\b/i.test(text) && !/\b[A-Z]{2,}\s*\d/.test(text)) continue;
      found.push(text);
    }
  }
  const cadence = message.match(/\b\d[\d,]*\s+units?\s+(?:per|every|a)\s+(?:quarter|year|week|batch)\b/i)?.[0];
  if (cadence && !found.some((item) => item.toLowerCase() === cadence.toLowerCase())) found.push(clean(cadence, 80));
  const term = message.match(/\b(EXW|FOB|CIF|CIP|DAP|DDP|FCA)\b/i)?.[1];
  if (term && !found.some((item) => item.toUpperCase().includes(term.toUpperCase()))) found.push(`${term.toUpperCase()} terms`);
  return found;
}

export function organizationName(message: string) {
  const match = message.match(
    /\b(?:my org(?:anization)? is|org(?:anization) is|our company(?: name)? is|i work for|company(?: name)? is|a company called|company called)\s+([A-Z][A-Za-z0-9&'’-]*(?:\s+[A-Z][A-Za-z0-9&'’-]*){0,6})/,
  );
  return match?.[1]?.replace(/[.,]+$/, "");
}

function profileOf(requirements: LeadRequirements): LeadRequirements {
  const profile: LeadRequirements = {};
  for (const key of PROFILE_KEYS) {
    if (requirements[key]) profile[key] = requirements[key];
  }
  return profile;
}

function projectSlice(requirements: LeadRequirements): LeadRequirements {
  const next = { ...requirements };
  for (const key of PROFILE_KEYS) delete next[key];
  return next;
}

function mergeRequirements(profile: LeadRequirements, project: LeadRequirements): LeadRequirements {
  return { ...project, ...profile };
}

function projectLabel(requirements: LeadRequirements, product: string | null, id: string) {
  return requirements.industry || product || `Project ${id.replace("project-", "")}`;
}

export function projectsFromState(state: AssistantState): ProjectRecord[] {
  if (state.projects?.length) return state.projects.map((project) => ({ ...project, requirements: { ...project.requirements }, items: [...project.items] }));
  return [
    {
      id: state.activeProjectId || "project-1",
      label: projectLabel(state.requirements, state.product, state.activeProjectId || "project-1"),
      product: state.product,
      requirements: projectSlice(state.requirements),
      items: [...(state.items ?? [])],
      enquiryType: state.enquiryType,
      enquiryPhase: state.enquiryPhase,
      draftRevision: state.draftRevision ?? 0,
      acceptedRevision: state.acceptedRevision,
      submission: state.submission,
      enquiryReference: state.enquiryReference,
      leadKey: state.leadKey,
    },
  ];
}

function commitProject(projects: ProjectRecord[], state: AssistantState, id: string) {
  const current = projects.find((project) => project.id === id);
  const record: ProjectRecord = {
    id,
    label: projectLabel(state.requirements, state.product, id),
    product: state.product,
    requirements: projectSlice(state.requirements),
    items: (state.items ?? []).filter((item) => item.projectId === id),
    enquiryType: state.enquiryType,
    enquiryPhase: state.enquiryPhase,
    draftRevision: state.draftRevision ?? 0,
    acceptedRevision: state.acceptedRevision,
    submission: state.submission,
    enquiryReference: state.enquiryReference,
    leadKey: state.leadKey,
  };
  if (!current) return [...projects, record];
  return projects.map((project) => (project.id === id ? record : project));
}

function loadProject(state: AssistantState, project: ProjectRecord): AssistantState {
  return {
    ...state,
    product: project.product,
    requirements: mergeRequirements(profileOf(state.requirements), project.requirements),
    items: project.items,
    activeProjectId: project.id,
    enquiryType: project.enquiryType,
    enquiryPhase: project.enquiryPhase ?? "collecting",
    draftRevision: project.draftRevision,
    acceptedRevision: project.acceptedRevision,
    submission: project.submission,
    enquiryReference: project.enquiryReference,
    leadKey: project.leadKey,
    projects: state.projects,
  };
}

function blankProject(state: AssistantState, id: string): AssistantState {
  return {
    ...state,
    product: null,
    requirements: profileOf(state.requirements),
    items: [],
    activeProjectId: id,
    enquiryType: undefined,
    enquiryPhase: "collecting",
    leadStatus: "none",
    draftRevision: 0,
    acceptedRevision: undefined,
    submission: "NOT_SUBMITTED" as EnquirySubmission,
    enquiryReference: null,
    leadKey: null,
    projects: state.projects,
  };
}

export function selectProject(message: string, projects: ProjectRecord[]) {
  if (/\b(?:first|original)\s+project\b/i.test(message)) return projects[0];
  let best: { project: ProjectRecord; score: number } | undefined;
  for (const project of projects) {
    const words = `${project.label} ${project.requirements.industry ?? ""}`
      .toLowerCase()
      .split(/[^a-z0-9]+/)
      .filter((word) => word.length > 4 && !STOP_PROJECT_WORDS.has(word));
    const score = new Set(words.filter((word) => message.toLowerCase().includes(word))).size;
    if (score > 0 && (!best || score > best.score)) best = { project, score };
  }
  return best && best.score > 0 ? best.project : undefined;
}

export function isolateProject(state: AssistantState, message: string): AssistantState {
  const projects = projectsFromState(state);
  const activeId = state.activeProjectId || projects[0]?.id || "project-1";
  const saved = commitProject(projects, { ...state, projects, activeProjectId: activeId }, activeId);
  const creating = /\b(?:another|new|second|separate)\s+(?:completely\s+)?(?:separate\s+)?project\b|\bcompletely separate\b|\bseparate requirement\b/i.test(message);
  const switching = /\b(?:return to|go back to|back to|switch to)\b/i.test(message);
  if (creating) {
    const nextNumber = saved.reduce((max, project) => Math.max(max, Number(project.id.replace("project-", "")) || 1), 1) + 1;
    const id = `project-${nextNumber}`;
    return blankProject({ ...state, projects: saved }, id);
  }
  if (switching) {
    const target = selectProject(message, saved);
    if (target && target.id !== activeId) return loadProject({ ...state, projects: saved }, target);
  }
  return { ...state, projects: saved, activeProjectId: activeId };
}

export function rememberActiveProject(state: AssistantState): ProjectRecord[] {
  const projects = state.projects?.length ? state.projects : projectsFromState(state);
  const id = state.activeProjectId || projects[0]?.id || "project-1";
  return commitProject(projects, state, id);
}

function revisedNumber(message: string, pattern: RegExp) {
  const values = [...message.matchAll(pattern)].map((match) => match[1].replace(/,/g, ""));
  return values.at(-1);
}

export function classifyEnquiry(message: string, current: EnquiryType | undefined, requirements: LeadRequirements, product: string | null): EnquiryType | undefined {
  if (/\b(quality complaint|complaint about|failed in the field|defective (?:parts|goods|harnesses|cables) (?:we |that we )?received)\b/i.test(message)) {
    return "complaint";
  }
  if (/\b(call me|callback|phone call|speak with|talk to)\b/i.test(message)) return "callback";
  if (/\b(distributor|reseller|resell|distribute your)\b/i.test(message)) return "distributor";
  if (/\b(partnership|partner with|collaboration)\b/i.test(message)) return "partnership";
  if (/\b(existing order|my order|order status|delivery status|invoice)\b/i.test(message)) return "support";
  const manufacturing = Boolean(
    requirements.sampleQuantity ||
      requirements.productionQuantity ||
      requirements.quantity ||
      product ||
      /\b(prototype|per month|quotation|rfq|quote)\b/i.test(message),
  );
  const availability = /\b(available in|availability|can i get (?:the |your )?product|get the product in|do you supply|are you available)\b/i.test(message);
  if (manufacturing && /\b(harness|cable|assembly|prototype|quotation|rfq|quote|per month)\b/i.test(`${message} ${product ?? ""}`)) return "rfq";
  if (availability && !requirements.sampleQuantity && !requirements.productionQuantity) return "availability";
  if (/\b(engineering support|feasibility|help (?:us |me )?develop|technical requirements)\b/i.test(message) && !requirements.productionQuantity) {
    return current === "rfq" ? "rfq" : "technical";
  }
  if (/\b(prepare an enquiry|enquiry for (?:your|the) team|discuss something|what (?:all )?(?:the )?products)\b/i.test(message)) {
    if (current === "rfq" || (manufacturing && current !== "availability")) return "rfq";
    if (current === "availability" || availability) return "availability";
    return current && isLightEnquiry(current) ? current : "general";
  }
  return current;
}

export function absorbCustomerMessage(
  state: AssistantState,
  requirements: LeadRequirements,
  product: string | null,
  message: string,
  now = new Date().toISOString(),
) {
  const next = { ...requirements };
  delete (next as { product?: string }).product;
  const organization = organizationName(message);
  if (organization) next.company = clean(organization, 80);
  const title = message.match(/\b(?:i am|i'm)\s+an?\s+([A-Za-z][A-Za-z /-]{2,40}?)(?:\s+at|\s+for|[.,]|$)/i)?.[1];
  if (title && !/\b(looking|interested|based)\b/i.test(title)) next.jobTitle = clean(title, 60);

  const based = namedPlace(message, /\b(?:based in|located in|we are in|our office is in)\s+([A-Za-z][A-Za-z.'-]+(?:,\s*[A-Za-z][A-Za-z.'-]+)?)/i);
  if (based) next.customerLocation = based;
  const shipping = /\b(ship|deliver|export|destination|send)\b/i.test(message);
  const availability = /\b(available|availability|get the product|office|presence)\b/i.test(message);
  const shipped =
    namedPlace(message, /\b(?:ship(?:ped|ping)?|deliver(?:ed|y)?|export|send)\s+(?:[\w]+\s+){0,5}to\s+([A-Za-z][A-Za-z.'-]+(?:,\s*[A-Za-z][A-Za-z.'-]+)?)/i) ||
    namedPlace(message, /\b(?:delivery location is|ship(?:ping)? to)\s+([A-Za-z][A-Za-z.'-]+(?:,\s*[A-Za-z][A-Za-z.'-]+)?)/i) ||
    namedPlace(message, /\bdestination(?:\s+is|\s+to)\s+([A-Za-z][A-Za-z.'-]+(?:,\s*[A-Za-z][A-Za-z.'-]+)?)/i);
  const market = namedPlace(
    message,
    /\b(?:available in|availability in|get the product in|products? in)\s+([A-Za-z][A-Za-z.'-]+(?:,\s*[A-Za-z][A-Za-z.'-]+)?)/i,
  );
  if (shipped && (shipping || /\bdelivery location\b/i.test(message))) next.destination = preferPlace(next.destination, shipped);
  else if (market && availability && !shipping) next.market = preferPlace(next.market, market);
  if (!next.destination && next.customerLocation && /\b(ship|ddp|deliver)\b/i.test(message)) next.destination = next.customerLocation;
  if (next.destination && next.market && next.destination.toLowerCase() === next.market.toLowerCase() && !shipping) {
    next.destination = requirements.destination;
  }

  const platform = message.match(/\b(\d+\s*V\s+(?:[A-Za-z]+\s+){0,6}(?:platform|system|battery|pack))\b/i)?.[1];
  if (platform) next.application = clean(platform, 80);
  const foundProduct = explicitProduct(message);
  const nextProduct = preferSpecific(product, foundProduct);

  const prototypes = revisedNumber(message, /\b(\d[\d,]*)\s+prototypes?\b/gi);
  const revisedPrototype = message.match(/\bprototypes?\b[\s\S]{0,80}?\brevised to\s+(\d[\d,]*)/i)?.[1];
  const sample = revisedPrototype || prototypes;
  if (sample && /\bprototype|sample\b/i.test(message)) next.sampleQuantity = clean(`${sample.replace(/,/g, "")} units`, 40);
  const monthly = revisedNumber(message, /\b(\d[\d,]*)\s+units?\s+(?:per|every|a)\s+month\b/gi);
  const revisedMonthly = message.match(/\b(?:per|every|a)\s+month\b[\s\S]{0,60}?\brevised to\s+(\d[\d,]*)/i)?.[1];
  if (revisedMonthly || monthly) next.productionQuantity = clean(`${(revisedMonthly || monthly || "").replace(/,/g, "")} units per month`, 40);

  const relative = message.match(
    /\b(?:within|in)\s+(?:\d+|one|two|three|four|five|six|seven|eight|nine|ten)[-\s]?(?:day|week|month)s?\b|\b(?:\d+|one|two|three|four|five|six|seven|eight|nine|ten)[-\s](?:day|week|month)s?\b/i,
  )?.[0];
  if (relative && !/\d{1,2}\s+[A-Za-z]+\s+\d{4}/.test(next.timeline ?? "")) {
    next.timeline = clean(relative.replace(/-/g, " ").replace(/\s+/g, " "), 40);
  }
  const purposeSentence = message
    .split(/(?<=[.!?])\s+/)
    .find((item) => item.length > 24 && item.length < 240 && !/\b(show me|prepare|draft|submit|before submission)\b/i.test(item) && /\b(partner|work together|manufactur|available|product|discuss)/i.test(item));
  if (purposeSentence && (!next.purpose || (purposeSentence.length > next.purpose.length && /\b(partner|manufactur|work together)/i.test(purposeSentence)))) {
    next.purpose = clean(purposeSentence, 240);
  }
  if (/\bmultiple industries\b/i.test(message) && !next.industry) next.industry = "Multiple industries";

  const projectId = state.activeProjectId || "project-1";
  let items = [...(state.items ?? [])];
  const removed = message.match(/\b(?:remove|drop|delete)\s+(?:the\s+)?([^.\n]{2,80})/i)?.[1];
  if (removed) {
    const needle = removed.toLowerCase();
    items = items.map((item) =>
      item.projectId === projectId && item.status === "active" && (item.value.toLowerCase().includes(needle) || item.label.toLowerCase().includes(needle))
        ? { ...item, status: "removed", updatedAt: now }
        : item,
    );
  }
  const covered = [nextProduct, next.application, next.sampleQuantity, next.productionQuantity, next.destination, next.timeline, next.market]
    .filter(Boolean)
    .map((value) => value!.toLowerCase());
  for (const fragment of listFragments(message)) {
    if (covered.some((value) => value.includes(fragment.toLowerCase()) || fragment.toLowerCase().includes(value))) continue;
    if (EMAIL_LIKE.test(fragment)) continue;
    const id = `${projectId}:${slug(fragment)}`;
    const category = categoryOf(fragment);
    const label = category === "quality" ? "Quality requirement" : category === "commercial" ? "Commercial requirement" : category === "logistics" ? "Logistics requirement" : category === "engineering" ? "Engineering requirement" : category === "technical" ? "Technical requirement" : category === "nda" ? "NDA" : "Requirement";
    items = items.map((item) =>
      item.projectId === projectId && item.status === "active" && item.id !== id && fragment.toLowerCase().includes(item.value.toLowerCase()) && fragment.length > item.value.length
        ? { ...item, status: "superseded", updatedAt: now }
        : item,
    );
    const existing = items.find((item) => item.id === id);
    const record: ProjectRequirement = {
      id,
      projectId,
      category,
      label: existing?.label || label,
      value: fragment,
      source: clean(message.replace(/\b[A-Z0-9._%+-]+@[A-Z0-9.-]+\.[A-Z]{2,}\b/gi, "[email]"), 180),
      kind: kindOf(fragment),
      status: "active",
      updatedAt: now,
    };
    items = existing ? items.map((item) => (item.id === id ? record : item)) : [...items, record];
  }

  const enquiryType = classifyEnquiry(message, state.enquiryType, next, nextProduct);
  const optionalDeclined = state.optionalDeclined || /\b(no (?:more|further) details|don't have (?:a |the )?(?:drawing|spec)|do not have (?:a |the )?(?:drawing|spec)|skip that|that is all i have)\b/i.test(message);
  const projects = rememberActiveProject({
    ...state,
    requirements: next,
    product: nextProduct,
    items,
    enquiryType,
    activeProjectId: projectId,
  });
  return { requirements: next, product: nextProduct, items, enquiryType, activeProjectId: projectId, optionalDeclined, projects };
}

const EMAIL_LIKE = /@/;

export function activeRequirements(state: AssistantState) {
  const projectId = state.activeProjectId || "project-1";
  return (state.items ?? []).filter((item) => item.status === "active" && item.projectId === projectId);
}

export function enquiryPurpose(state: AssistantState) {
  return state.requirements.purpose || state.requirements.notes || state.requirements.market || state.requirements.company || state.product || "";
}

export function canSubmitEnquiry(state: AssistantState) {
  const contact = Boolean(state.requirements.email || state.requirements.phone || state.sessionContact?.email || state.sessionContact?.phone);
  if (!contact) return false;
  if (isLightEnquiry(state.enquiryType)) return Boolean(enquiryPurpose(state) || state.requirements.destination || state.requirements.market);
  return Boolean(state.product || state.requirements.application || state.requirements.quantity || state.requirements.destination || activeRequirements(state).length);
}

const WELCOME: QuickReply[] = [
  { id: "explore-products", label: "Explore products", message: "What products does VezeWire manufacture?" },
  { id: "request-quotation", label: "Request a quotation", message: "I would like to request a quotation." },
  { id: "technical", label: "Discuss technical requirements", message: "I want to discuss technical requirements." },
  { id: "connect-sales", label: "Connect with sales", message: "I would like to connect with your sales team." },
  { id: "partnership", label: "Business partnership", message: "I want to discuss a business partnership." },
];

export function sanitizeQuickReplies(value: unknown): QuickReply[] {
  if (!Array.isArray(value)) return [];
  const replies: QuickReply[] = [];
  for (const item of value) {
    if (!item || typeof item !== "object") continue;
    const record = item as Record<string, unknown>;
    const id = typeof record.id === "string" ? record.id : "";
    const label = typeof record.label === "string" ? record.label : "";
    const message = typeof record.message === "string" ? record.message : "";
    if (!/^[a-z0-9-]{1,40}$/.test(id)) continue;
    if (!label.trim() || label.length > 60 || message.length > 200 || message.length < 2) continue;
    if (/https?:|javascript:|<|\{/.test(`${label} ${message}`)) continue;
    replies.push({ id, label: label.trim(), message: message.trim() });
    if (replies.length === 5) break;
  }
  return replies;
}

export function quickRepliesFor(state: AssistantState, reply = ""): QuickReply[] {
  const text = reply.toLowerCase();
  if (state.submission === "SMTP_ACCEPTED") {
    return sanitizeQuickReplies([
      { id: "another-enquiry", label: "Start another enquiry", message: "I want to start another project." },
      { id: "explore-products", label: "Explore products", message: "What products does VezeWire manufacture?" },
      { id: "continue-discussion", label: "Continue discussing", message: "I have another question about this enquiry." },
    ]);
  }
  const lastQuestion = reply.split(/(?<=\?)\s+/).filter((part) => part.includes("?")).at(-1)?.toLowerCase() ?? "";
  if (/prepare/.test(lastQuestion) && /enquir|inquir/.test(lastQuestion)) {
    return sanitizeQuickReplies([
      { id: "prepare-enquiry", label: "Yes, prepare my enquiry", message: "Yes, please prepare my enquiry and show it before submitting." },
      { id: "more-questions", label: "I have more questions", message: "I have more questions before an enquiry." },
      { id: "add-requirements", label: "Add more requirements", message: "I want to add more requirements." },
      { id: "not-now", label: "Not right now", message: "Not right now." },
    ]);
  }
  if (state.submission === "AWAITING_CONSENT" || /reply yes to send/.test(text)) {
    return sanitizeQuickReplies([
      { id: "consent-send", label: "Yes, submit my enquiry", message: "Yes, submit my enquiry." },
      { id: "consent-decline", label: "No, not now", message: "No, not now. Please do not send it yet." },
    ]);
  }
  if (state.enquiryPhase === "draft" || /review this draft|corrected draft/.test(text) || reply.trimStart().startsWith("## ")) {
    return sanitizeQuickReplies([
      { id: "submit-enquiry", label: "Submit enquiry", message: "Please submit the enquiry." },
      { id: "edit-enquiry", label: "Edit requirements", message: "I want to edit the requirements before submitting." },
      { id: "continue-discussion", label: "Continue discussing", message: "Let's continue discussing before submitting." },
    ]);
  }
  if (/drawing/.test(lastQuestion)) {
    return sanitizeQuickReplies([
      { id: "drawings-ready", label: "Yes, drawings are ready", message: "Yes, our drawings are ready." },
      { id: "drawings-developing", label: "Still developing them", message: "Our drawings are still being developed." },
      { id: "engineering-support", label: "Need engineering support", message: "We need engineering support to develop the drawings." },
      { id: "drawings-nda", label: "Share after NDA", message: "We can share the drawings after an NDA." },
    ]);
  }
  if (/prototype/.test(text) && /production|sample/.test(text) && /\?/.test(reply)) {
    return sanitizeQuickReplies([
      { id: "prototypes", label: "Prototypes", message: "We are looking for prototypes." },
      { id: "production", label: "Mass production", message: "We are looking for regular production." },
      { id: "both-quantities", label: "Both", message: "We need prototypes and regular production." },
      { id: "not-decided", label: "Not decided yet", message: "We have not decided between prototypes and production yet." },
    ]);
  }
  if (!reply.trim() && !(state.items?.length || state.product || state.requirements.purpose)) return sanitizeQuickReplies(WELCOME);
  return [];
}

export function shouldAnnounceSessionEnd(input: { expired: boolean; suppressUntil: number; now: number }) {
  return input.expired && input.now >= input.suppressUntil;
}
