// Legacy full-text digest. The live assistant retrieves bounded records from lib/chatbot instead of sending this string.
import { blogPosts } from "@/lib/blogs";
import {
  aboutPage,
  clientsPage,
  contactPage,
  home,
  homepageIndustries,
  industriesOverview,
  whyPage,
} from "@/lib/content";
import { crimpingPage, industryPages, productsPage } from "@/lib/pages";
import { addresses, emails, hours, phones, site } from "@/lib/site";

function bullets(items: readonly string[]) {
  return items.map((item) => `- ${item}`).join("\n");
}

export function buildChatKnowledge() {
  const industryBlocks = Object.values(industryPages)
    .map((page) => {
      const sections = page.sections
        .map((section) => {
          const heading = "heading" in section && section.heading ? `${section.heading}\n` : "";
          const paragraphs = section.paragraphs.join("\n");
          const list = "bullets" in section && section.bullets ? `\n${bullets(section.bullets)}` : "";
          const closing = "closing" in section && section.closing ? `\n${section.closing}` : "";
          return `${heading}${paragraphs}${list}${closing}`;
        })
        .join("\n\n");
      return `## ${page.heading} (${page.slug})\n${page.description}\n${sections}`;
    })
    .join("\n\n");

  const overview = industriesOverview.items
    .map(
      (item) =>
        `### ${item.title}\n${item.intro}\nApplications:\n${bullets(item.applications)}\nCapabilities:\n${bullets(item.capabilities)}`,
    )
    .join("\n\n");

  const products = productsPage.products.map((item) => `- ${item.title}`).join("\n");
  const blogIndex = blogPosts.map((post) => `- ${post.title}: ${post.summary}`).join("\n");

  return `
Company: ${site.legalName} (${site.name})
Tagline: ${site.tagline}
Website: ${site.url}
US site: https://vezewire.us
What we do: ${site.description}
${home.hero.heading}. ${home.hero.supporting}.

Headquarters:
${addresses.headquarters.lines.join("\n")}
Development center:
${addresses.development.lines.join("\n")}
US representation published on vezewire.us: 1780 Creekside Dr #1314, Folsom, CA 95630, USA

Phones:
${phones.map((phone) => `- ${phone.display}`).join("\n")}
WhatsApp: ${site.social.whatsapp}

Emails:
${emails.map((email) => `- ${email.label}`).join("\n")}

Hours: ${hours.weekly} ${hours.note}. Open today window shown on site: ${hours.openToday}.

Certifications and quality:
- ISO 13485:2016 (navbar and homepage badge)
- ISO 9001:2015 (homepage badge)
- A promoter/partner is a Certified IPC Trainer (CIT) in IPC/WHMA-A-620C
- Shop-floor practice is aligned to IPC-620 workmanship
- Published quality process: 100% continuity testing, visual and dimensional inspection
- Published US-site operating claims: 10,000+ units/month, 99.8% pass rate, 25+ countries served, typical 2–4 week lead time. Sales must confirm lead time, MOQ, and price for each order.

About:
${aboutPage.sections.map((section) => `${section.title}: ${section.body}`).join("\n")}
${clientsPage.about.join("\n")}
Clients named on the site include Health Cube and Techser.

Vision:
${home.vision.paragraphs.join("\n")}

Mission:
${home.mission.paragraphs.join("\n")}

Why us:
${home.whyUs.items.map((item) => `${item.title}: ${item.body}`).join("\n")}
${whyPage.items.map((item) => `${item.title}: ${item.body}`).join("\n")}

Homepage industries:
${homepageIndustries.map((item) => `- ${item.title} (${item.href})`).join("\n")}

Industries overview:
${industriesOverview.intro.join("\n")}
${overview}

Industry pages:
${industryBlocks}

Products:
Types: ${productsPage.types.join(", ")}
${products}

Specialized interconnects:
${productsPage.specialized.map((item) => `${item.title}: ${item.body}`).join("\n")}

Why choose VezeWire for harnessing:
${productsPage.whyItems.map((item) => `${item.title}: ${item.body}`).join("\n")}

Crimping:
${crimpingPage.heading}. Ring, fork, pin, flat, and compression lugs; crimped pin and spade terminals; custom crimped assemblies.

Contact page:
${contactPage.intro}
${contactPage.partnerBody}

Blog topics:
${blogIndex}

Quote process:
Ask for drawings or photos, application/industry, estimated volume, connectors, and timeline. Direct people to /contact-us, WhatsApp, or a phone number in chat. Do not invent prices, stock, certifications, or delivery dates.
`.trim();
}

export const CHAT_KNOWLEDGE = buildChatKnowledge();
