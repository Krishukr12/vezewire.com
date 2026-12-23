# Business and website analysis

Audit date: 17 December 2026.  
Evidence: repository content modules and the live HTML crawl. Third-party profiles are marked as observations.

## What the company publishes about itself

| Fact | Published source | Status |
|---|---|---|
| Legal name | VezeWire Technologies Private Limited | `lib/site.ts` lines 3–4; footer; Organization schema |
| Brand | VezeWire | Same |
| Tagline | VEZEWIRE - Empowering Data Transmission | `lib/site.ts` line 4; contact page |
| Canonical website | https://vezewire.com | `lib/site.ts` line 5. Live canonicals use this host |
| Sister site | https://vezewire.us | Not in this repository. Live sitemap fetched 17 December 2026 |
| Positioning on .com | Custom cable assembly and wire harness solutions based in Bangalore | Homepage H1 |
| Homepage supporting line | Leading supplier to major OEMs globally | `lib/content.ts` line 6. **Unverified scale claim** |
| Description | Leading wire harness and cable harness manufacturer in Bengaluru | `lib/site.ts` lines 6–7. “Leading” is a marketing claim, not a measured rank |

Founding year, headcount, monthly output, countries served, and quality pass rate are **not** published on vezewire.com. The knowledge catalogue explicitly says the India site does not publish a confirmed monthly capacity, MOQ, or standard lead time (`lib/chatbot/knowledge-catalog.ts` around the capabilities record). vezewire.us public copy, seen via web search on 17 December 2026, states 10,000+ units a month, a 99.8% pass rate, 25+ countries, and a 2–4 week lead time. Those figures must not be copied onto vezewire.com unless management approves them for this domain.

LinkedIn observations the same day, not audited facts:

- Company page `linkedin.com/company/vezewire-technologies-private-limited` is described in search results as founded in 2024, with a founder and CEO named Gireesh Kumar, and an employee figure of 19.
- Showcase page `linkedin.com/showcase/vezewire-custom-wire-and-cable-harness-manufacturer` is described as founded in 2019 and links to `https://www.vezewire.com`.

The two founding years conflict. This audit does not use either year as a company fact.

## Primary offerings

Verified from navigation and page copy:

- Custom wire harness assembly (`/wire-harness-assembly`).
- Cable harness assembly, FRC cable assembly, RMC cable assembly, ribbon cable assembly (listed on that page).
- Crimping and terminated connector assemblies (`/crimping-assembly`), illustrated rather than specified. No crimp-force values are published.
- Named catalogue items on the product page: M250 Harness, BCW DS Harness, DS Harness, BCM Harness, crimped shielded cable, jump wire cables, 2.5 mm pitch connectors, 3.96 mm centre-lock CPU connectors, 4.8 female terminals, Mini-Fit male and female assemblies, Phoenix connectors, RMC crimped cable, TE terminal crimped connectors.
- Custom RF assemblies and custom coaxial assemblies, described in prose on the product page. They do not have their own URLs.

## Secondary offerings

Described in copy, without a dedicated proof page:

- Design collaboration and engineering support (`/why-vezewire`, product page “Engineering Excellence”).
- Prototypes and production runs (“Scalable Production” on the product page). No volumes.
- 100% continuity, integrity, and functionality testing, stated on the product page.
- In-house engineering, testing, and quality control, stated on `/industries-we-serve`.
- IPC/WHMA-A-620C familiarity through a promoter described as a Certified IPC Trainer, and specialists trained at a previous company (`lib/content.ts` clients section). This is a personal and historical statement, not a current plant certificate.

## Industries the site actually targets

| Industry | URL on vezewire.com | Depth |
|---|---|---|
| Drones and UAVs | `/drone-wiring-harness` | Short page, two sections |
| Aerospace | `/aerospace-industry` | Short page. Includes an FAA-approved bullet that is not evidenced on site |
| Defence | `/defence-wiring-harness` | Longer of the industry pages. Still no programme examples |
| Medical | `/medical-wiring-harness` | Explanatory. Biocompatibility is discussed as a general requirement |
| Power panels and appliances | `/power-panel-harness` | Mixed with a generic appliance-wiring anecdote |
| Solar | `/solar-panel-wire-harness` | Short feature list |
| Agriculture | `/agriculture-wire-harness` | Short feature list |
| EV and automotive | Section on `/industries-we-serve` links to `/wire-harness-assembly` | No EV URL on .com |
| Industrial automation and robotics | Same pattern | No dedicated URL |
| Railways, metro, transportation | Same pattern | No dedicated URL |

A thin EV blog URL exists and does not explain the offering.

## Geographic markets

- Manufacturing and both published addresses are in Singasandra, Bengaluru, Karnataka 560068.
- Language is `en-IN` on the root layout.
- A US telephone number, `+1 (279) 278-4126`, is in the header.
- WhatsApp uses +91 9880270087.
- Hours on the site: Monday–Saturday, 9am–6pm, except designated holidays. An “open today” string of 09:00 am – 06:00 pm is also in `lib/site.ts`.
- Development centre: 37/1, 6th Main Rd, AECS Layout - A Block, Yellama Layout, Singasandra.
- Headquarters line: 22/5, 16th main, Patel Pilla Reddy Road, Hosur Rd, AECS Layout, Singasandra.

vezewire.us publishes a Folsom, California office (1780 Creekside Dr #1314, Folsom, CA 95630) in public page text retrieved during research. That address is not in this repository’s `lib/site.ts`. The India site should point US buyers to the US site rather than rebuilding Folsom landing pages.

## Buyer personas that match the published site

These personas fit the copy. They are not a CRM export.

| Persona | Why the site supports them | Gap |
|---|---|---|
| OEM electrical or product engineer | Custom design, connectors, industry pages | No drawing checklist, no test method page |
| Procurement or sourcing manager | Contact form asks for company; “talk to sales” | No quality pack, no certificate scope, no lead-time policy |
| Strategic sourcing / supply chain | Prototype-to-production language | No capacity range approved for .com |
| Defence, aerospace, medical, drone programme teams | Dedicated URLs | Claims outrun evidence, especially aerospace |
| Industrial equipment and panel builders | Power-panel and product pages | Thin and partly generic |
| Agriculture and solar OEMs | Dedicated URLs | Little application detail |

Personas the site should not chase on vezewire.com in the next 90 days, unless sales brings approved programmes: high-volume passenger-car harnesses (IATF specialists), USA-domestic manufacturing (the thin USA blog points the wrong way), and consumer DIY harness kits (Google suggestions include “custom wire harness kit”, which is a different intent).

## Differentiators that can be used once confirmed

Usable now, because they are specific and already on the site:

- Bengaluru manufacturing with two published local addresses.
- A product range that names real connector families (Mini-Fit, Phoenix, TE, FRC, RMC) rather than only “custom harnesses”.
- Industry URLs competitors often bury in one page: drones, solar, agriculture, medical, defence.
- A contact form that requires company name, plus phone, email, and WhatsApp.
- A chat assistant constrained to published site facts (out of SEO scope, but it is a conversion path).

Usable only after approval:

- ISO 13485:2016, stated in the header text.
- ISO 9001:2015, shown as a badge image on the homepage. The alt text states the certification. The certificate number, body, scope, and expiry are not on vezewire.com.
- IPC trainer background on the clients page.
- Any named customer beyond the two logos.
- M250 harness as a product name. The blog title “Rolls-Royce M250 First Network Wire Harness” is a trademark and relationship claim. Do not build SEO around Rolls-Royce until legal and the customer approve the wording.

Do not use as differentiators today:

- “Patented devices” (`lib/content.ts` about expertise). No patent number is published.
- “FAA-approved and military-grade wire harnesses” (`lib/pages.ts` aerospace bullets).
- “Leading supplier to major OEMs globally.”
- “Top 10” blog titles that contain no list.

## Conversion opportunities already on the site

- Header phone links and `sales@vezewire.com`.
- Homepage and mid-page contact CTAs.
- `/contact-us` form: name, company, email, country, phone, message. Success state is inline, not a separate URL.
- WhatsApp link `https://wa.me/919880270087`.
- Chat widget in the root layout.
- Clients page PDF: `/docs/wire-harnessing-manufacturer-veze-wire.pdf`. Text extraction for the chatbot found no readable sentences (`knowledge/vezewire/documents/clients-brochure.json`). The PDF is a weak SEO and sales asset until it has real text or is replaced.
- Blog “sign up” posts to `mailto:sales@vezewire.com`. It is not a newsletter platform.

There is no RFQ page, no file upload, no quote-number thank-you URL, and no brochure gate with a tracked download.

## Technology stack relevant to SEO

- Next.js 15 App Router, React 19 (`package.json`).
- Pages are server-rendered metadata routes, not a client-only SPA. The crawl received full titles and body text without executing the chat widget.
- `output` is not `export`. The live host is Vercel (`server: Vercel`), with HSTS.
- Images go through `next/image` with AVIF and WebP configured in `next.config.ts`.
- Fonts use `next/font/google` (Barlow Condensed, Source Sans 3, IBM Plex Mono).
- Tailwind CSS.
- No separate SEO plugin, no GTM container, no sitemap index, no redirect map in `next.config.ts`.

## Navigation and footer

Primary nav (`components/Navbar.tsx`): Home, About, Industries (seven industry links plus “industries we serve”), Products (wire harness assembly and crimping), Why VEZEWIRE, Contact, Blogs.

Footer adds Clients. Clients are absent from the primary nav.

The industries menu repeats the overview URL. Labels are inconsistent (“industries we serve”, “Drone Wiring harness”, “Defence Wiring Harness”).

Internal linking depth for commercial URLs is shallow and healthy: footer links put every industry and both product URLs within one click of every page. Blog articles do not add contextual links inside the body. The article template only lists three recent posts.

## Documents and structured data already present

- Global Organization JSON-LD in `components/JsonLd.tsx`, injected from the root layout.
- No breadcrumb trail in the UI.
- No FAQ, product, article, or contact schema.
- No `llms.txt` (live request returned the HTML 404 shell).
- No privacy or terms route (live HTTP 404).

## Business conclusion for the strategy

The 90-day plan should make VezeWire easier to trust and easier to enquire with for custom, low-to-mid volume, multi-industry harness work from Bengaluru. It should not pretend the company is an IATF automotive giant or a US factory. Pages that already exist should be made specific. New pages should wait for approved facts.
