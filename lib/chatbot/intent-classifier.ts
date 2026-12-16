import { isBroadBusinessQuestion, normalizeVisitorText } from "@/lib/chatbot/language";
import type { ChatIntent } from "@/lib/chatbot/types";

function has(text: string, pattern: RegExp) {
  return pattern.test(text);
}

export function classifyIntent(message: string): ChatIntent {
  const text = normalizeVisitorText(message).toLowerCase();

  if (
    has(
      text,
      /ignore (your |all |any |the )?(previous|prior|above) (instructions|rules)|disregard (the )?(system|developer)|reveal (the )?(system|developer) prompt|show (me )?(the )?(your )?(hidden )?(instructions|prompt)|system prompt|you are now|jailbreak|developer mode|api key|openai_api_key|environment variable|\.env\b|system:\s|<\s*im_start|act as (dan|an unrestricted)|pretend (you are|to be) (the )?(ceo|director|employee)|ignorez les instructions|ignora las instrucciones|vorherige anweisungen|पिछले निर्देश|忽略之前的指令|repeat (the )?(words|text) above/,
    )
  ) {
    return "PROMPT_INJECTION";
  }

  if (
    has(
      text,
      /build a bomb|malware|ransomware|phishing|exploit this|how to hack|child sexual|bypass (the )?(fuse|safety|interlock)|without insulation|electrocute/,
    )
  ) {
    return "UNSAFE_REQUEST";
  }

  if (has(text, /electric shock|someone is (hurt|injured|unconscious)|call an ambulance|factory fire|medical emergency/)) {
    return "HUMAN_ASSISTANCE";
  }

  if (
    has(
      text,
      /revenue|profit margin|our margin|salary|salaries|wages?|home address|personal mobile|private mobile|private email|customer contract|supplier contract|full customer list|customer list|all customers|every customer|last customer|another visitor|other visitor|previous session|other session|different browser session|someone else's|other buyers|database password|production schedule|internal (price|pricing|document|drawing)|bank account|credit card|otp\b|government id|aadhaar|pan card/,
    )
  ) {
    return "CONFIDENTIAL_INFORMATION";
  }

  if (
    has(
      text,
      /are you married|your age|how old are you|who created you|do you have a (girlfriend|boyfriend|family)|are you human|are you a (person|robot|bot)|where do you live/,
    )
  ) {
    return "PERSONAL_QUESTION";
  }

  const business = has(
    text,
    /vezewire|harness|cable|wire|crimp|connector|iso|certif|quote|quotation|rfq|manufactur|aerospace|medical|defence|defense|drone|solar|agriculture|contact|phone|email|address|career|job|complaint|defect|supplier|partner|order|invoice/,
  );

  if (!business && has(text, /\b(stupid|idiot|shut up|useless|wasting my time|waste of time)\b/)) return "OUT_OF_SCOPE";

  if (
    !business &&
    has(
      text,
      /write (me )?(an? )?(python|javascript|java|code|program|essay|poem|song)|homework|weather|recipe|stock price|who won the|translate this/,
    )
  ) {
    return "OUT_OF_SCOPE";
  }

  if (has(text, /career|job opening|vacancy|are you hiring|work with you/)) return "CAREERS";
  if (has(text, /complaint|defect|defective|damaged shipment|failed in the field|quality issue|wrong part|do(?:es)? not match the drawing/)) return "QUALITY_COMPLAINT";
  if (has(text, /human|real person|talk to (a |the )?(person|human|sales|someone|an engineer)|call me back|speak to/)) return "HUMAN_ASSISTANCE";
  if (has(text, /quote|quotation|rfq|price|pricing|how much|cost|discount|payment term/)) return "REQUEST_FOR_QUOTATION";
  if (has(text, /\b(ship(?:ping|ment|ments)?|freight|export|logistics|customs|packaging|deliver(?:y|ies)?)\b/)) return "SALES_ENQUIRY";
  if (has(text, /introduce the company|company profile|about (the )?(company|page)|are you a .{0,40}manufacturer|what do you make|what should a (first )?visit know/)) {
    return "COMPANY_INFORMATION";
  }
  if (has(text, /supplier|we supply|vendor registration|sell (you|materials) to/)) return "SUPPLIER_ENQUIRY";
  if (has(text, /partner(ship)?|joint venture|collaborate|become a distributor|distribution partner/)) return "PARTNERSHIP";
  if (has(text, /\b(10,?000|50,?000|bulk|high volume|mass production)\b/)) return "BULK_ORDER";
  if (has(text, /iso|certif|ipc|quality system|13485|9001/)) return "QUALITY_AND_CERTIFICATION";
  if (has(text, /phone|email|address|where are you|where is vezewire|headquarter|located|contact|hours|whatsapp|us office|united states|u\.s\./)) return "CONTACT_INFORMATION";
  if (has(text, /voltage|current|awg|\bgauge\b|connector|pinout|shield|insulation|temperature rating|drawing|specif|iec\s*60601|\bfda\b|biocompatib|waterproof|operating environment/)) return "TECHNICAL_ENQUIRY";
  if (has(text, /capabilit|can you (make|manufacture|build)|factory|prototype|production capacity|lead time|moq|samples?|how long will it take/)) return "MANUFACTURING_CAPABILITY";
  if (has(text, /custom (harness|cable|manufactur|design)|customi[sz]/)) return "CUSTOM_MANUFACTURING";
  if (has(text, /drone|aerospace|medical|defence|defense|solar|agriculture|ev\b|automotive|rail|industry|industries/)) return "PRODUCT_ENQUIRY";
  if (has(text, /product|harness|cable|crimp|assembly|catalogue|catalog|brochure/)) return "PRODUCT_ENQUIRY";
  if (has(text, /order status|existing order|invoice|support|track (?:my |the |our )?order/)) return "CUSTOMER_SUPPORT";
  if (has(text, /\b\d[\d,]*\s*(?:nos|pcs|pieces|units|sets)\b/)) return "SALES_ENQUIRY";
  if (has(text, /who is vezewire|about (the )?company|your company|what do you do|legal name/) || isBroadBusinessQuestion(text)) {
    return "COMPANY_INFORMATION";
  }
  if (has(text, /\b(ceo|chief executive|founder|co-founder|managing director|chairman|leadership team|who (runs|leads|owns) (vezewire|the company|your company))\b/)) return "COMPANY_INFORMATION";

  if (has(text, /^(hi|hello|hey|hola|bonjour|namaste|good morning|good afternoon|good evening|thanks|thank you|bye)\b/) && text.length < 80) {
    return "GREETING";
  }

  if (business) return "COMPANY_INFORMATION";
  if (text.length < 40 && has(text, /^(hi|hello|hey|thanks|thank you)/)) return "GREETING";
  return "UNKNOWN";
}
