# Executive summary

Audit date: 17 December 2026.  
Site audited: https://vezewire.com/  
Repository: this Next.js application. Live HTML titles, descriptions, canonicals, and the Organization schema match the source that was reviewed.

## Current SEO health

VezeWire already has the skeleton of a commercial site: a crawlable Next.js App Router build, one H1 per audited URL, self-referencing canonicals, a sitemap of 32 URLs, HTTPS, and industry URLs for drones, aerospace, defence, medical, power panels, solar, and agriculture.

The site is not yet built to win procurement searches. Fifteen of the sixteen blog URLs are a title, a date, and one short paragraph. Several indexable sentences make strong claims — FAA-approved harnesses, patented devices, a global OEM supply position, and a Rolls-Royce M250 headline — without a certificate, customer permission, or supporting page on vezewire.com. Social sharing tags on inner pages still describe the homepage. `https://vezewire.com` and `https://www.vezewire.com` both return HTTP 200.

Qualified enquiry capture exists (contact form, phone, email, WhatsApp, chat). None of those actions is measured as a conversion.

## Assessed SEO score

| | Points |
|---|---:|
| Earned on assessed checks | 41 |
| Assessed maximum | 77 |
| Unassessed (no lab CWV, no rank data, no backlink index, no GBP confirmation, no analytics export) | 23 |
| Nominal scorecard maximum | 100 |

41 / 77 is about 53% of the checks that could be completed. Do not read this as 41 out of 100. Withheld points were not scored as zero. Detail is in [17-SEO-SCORECARD.md](17-SEO-SCORECARD.md).

## Coverage

| Item | Count |
|---|---:|
| Indexable sitemap URLs audited | 32 |
| Static commercial and company URLs | 16 |
| Blog URLs | 16 |
| Blog URLs with a full article body | 1 |
| Master gap-register rows | 50 |
| P0 blockers | 2 |
| P1 improvements | 21 |
| Keyword rows in the research file | 122 |
| Keyword rows with a verified search volume | 0 |

Additional probes: HTTP and HTTPS, apex and www, trailing slashes, a deliberately missing URL, privacy and terms URLs, `/api/chat`, `/api/leads`, `/api/traffic`, and the vezewire.us sitemap.

## Critical blockers

1. **SEO-001.** Indexable copy asserts FAA approval, patented devices, global OEM leadership, and a Rolls-Royce M250 product story. None of those claims is backed by a certificate or named, approved case on vezewire.com. Scaling SEO on this copy creates buyer and trust risk.
2. **SEO-002.** Fifteen blog URLs are thin pages with commercial titles such as “Top 10” manufacturer lists. They are in the sitemap and are indexable. They compete with the real commercial pages and with each other.

## Top 10 highest-impact improvements

1. Freeze unverified claims. Publish only what quality and management approve, with scope and evidence.
2. Noindex or rewrite the 15 thin posts before building more blog URLs. Keep and expand `how-to-identify-a-reliable-wire-harness-manufacturer`.
3. 301 `www.vezewire.com` to `https://vezewire.com` (the host already used in canonicals). Do not switch the canonical host to www.
4. Give every indexable URL its own title, meta description, Open Graph URL, and Twitter title.
5. Add quality, testing, manufacturing-process, and facility pages using approved facts. Competitors in Bengaluru already publish this proof.
6. Stop sending EV, railway, robotics, and industrial-automation intent to `/wire-harness-assembly` alone. Give supported industries their own URL or clearly narrow the claim.
7. Rewrite the seven industry pages so the H1 matches the search and the body answers an OEM engineer, not a brochure heading such as “DRONE INDUSTRY”.
8. Install Search Console and Bing Webmaster Tools, then export the baseline in [15-ANALYTICS-AND-TRACKING-AUDIT.md](15-ANALYTICS-AND-TRACKING-AUDIT.md) before any traffic target is set.
9. Record form, chat, phone, email, and WhatsApp leads as separate events. Use a real thank-you state that analytics can see.
10. Publish a privacy policy. The contact form and chat collect personal data, and the cookie banner has no policy URL.

## Biggest keyword opportunities

Volumes and difficulties are **N/A**. Opportunities below are clusters the site can honestly pursue because a related page or capability statement already exists.

- Wire harness manufacturer in Bengaluru / Bangalore, and the India variant.
- Custom wire harness manufacturer and custom cable assembly manufacturer.
- Drone and UAV wiring harness manufacturer.
- Medical cable assembly / medical wiring harness manufacturer in India.
- Solar and agriculture wire harness manufacturer.
- Defence and aerospace wiring harness supplier in India, after claims are approved.
- Commercial-investigation queries: how to identify a reliable wire harness manufacturer; wire harness vs cable assembly; what to include in a harness RFQ.
- IPC/WHMA-A-620 workmanship, only if the plant’s current training status is confirmed. The clients page describes a CIT associated with a promoter and training at a previous company. That is not the same as a published VezeWire process certification.

Automotive, EV, and “manufacturer in the USA” terms are poor 90-day bets for vezewire.com. vezewire.us already has automotive, EV battery, robotics, and prototype URLs. Head terms dominated by IATF 16949 specialists should not be the India site’s first target.

## Biggest competitor advantages

From pages reviewed on 17 December 2026, Bengaluru and India competitors more often publish:

- Certificate numbers, bodies, and validity dates (Magdaus, Elarya).
- Facility size, machines, and test methods (Magdaus, Race Electronics, Star Automations, HICAL, INDIC).
- IPC/WHMA-A-620 class or alignment, and in some cases IATF 16949 or AS9100 (Shreyaas, YY Harness, RFNT, TEDLinx, INDIC).
- A clear RFQ or “send the drawing” path.
- Separate quality, testing, and process URLs (vezewire.us has these; vezewire.com does not).

VezeWire’s advantage is a modern indexable site with distinct industry URLs, a working enquiry form, phone and WhatsApp routes, and a US sister site. That advantage is unused while the articles are stubs and the proof pages are missing.

## Biggest content gaps

- Quality management, testing, process, and facility pages on the India domain.
- Dedicated pages for railways and metro, industrial automation, and robotics, if sales confirms those programmes.
- A real wire-harness versus cable-assembly article. The URL exists and the body does not.
- An RFQ checklist for OEM engineers.
- Approved case studies. Two logos are published: Health Cube and Techser.
- Privacy policy and terms.
- FAQ blocks written from real sales questions.

## Quick wins in seven working days

Assuming the next working block starts Monday 21 December 2026 and skips 25 December if the plant is closed:

1. Export or create Google Search Console and Bing properties for `https://vezewire.com`.
2. Decide the canonical host (recommended: apex) and specify the www 301. Development implements it only after approval.
3. List every indexable claim that quality and management must confirm or remove. Do not publish new pages until that list exists.
4. Draft replacement titles and meta descriptions for the 16 static URLs (copy is in the page audit). Do not deploy until approved.
5. Decide noindex versus rewrite for the 15 thin posts.
6. Add `/api/` to the robots disallow list in the specification.
7. Confirm whether a Google Business Profile exists, and which address and hours are official.
8. Specify GA4 events for form submit, chat lead, phone click, email click, and WhatsApp click.

## Month 1 — foundation

Weeks of 21 December 2026, 28 December 2026, 4 January 2027, and 11 January 2027.

Resolve host consolidation, measurement, claim control, metadata, and the thin-blog decision. Rewrite the homepage, product page, crimping page, contact page, and clients page in draft. Do not start a publishing cadence of new posts.

## Month 2 — proof and commercial pages

Weeks of 18 January 2027 through 14 February 2027.

Publish approved quality, testing, process, and facility pages. Expand the seven industry pages. Add internal links from the one strong article and from industry pages into those proof pages. Start association and directory outreach only with accurate NAP.

## Month 3 — guides, conversion, and review

Weeks of 15 February 2027 through 20 March 2027.

Publish two full buyer guides, an RFQ checklist, and FAQs sourced from sales. Improve the enquiry form for drawings and programme stage. Read Search Console after it has had time to collect data. Set the next quarter from queries and landing pages, not from forecasts made today.

## Estimated resources

| Role | Month 1 | Month 2 | Month 3 |
|---|---|---|---|
| Development | 4–6 days | 3–4 days | 2–3 days |
| SEO / content | 8–10 days | 12–15 days | 10–12 days |
| Engineering and quality reviewers | 2 days | 4–6 days | 2 days |
| Sales | 1 day | 2 days | 2 days |
| Management | 1 day for claim approval | 1 day | 1 day for the quarter review |
| Design | 2 days for facility and process photos | 2 days | 1 day |

This is a part-time plan for the current team. It is not a daily full-time SEO hire. Effort labels in the gap register are provisional.

## Information required from management

Certificate scope for ISO 9001:2015 and ISO 13485:2016, IPC trainer status, whether FAA or military qualifications may be stated, which customer names and the M250 programme may be named, official address and hours, whether the US capacity figures on vezewire.us apply to public India-site copy, and access to Search Console. The full list is in [23-MANAGEMENT-INFORMATION-REQUIRED.md](23-MANAGEMENT-INFORMATION-REQUIRED.md).

## External tools or data required

Google Search Console, Bing Webmaster Tools, GA4 admin access, a PageSpeed Insights or CrUX export after the PSI rate limit lifts, and one backlink export (Ahrefs, Majestic, or Search Console links). None of these were available with authenticated access during this audit. PageSpeed Insights returned HTTP 429.

## Research limitations

No keyword volumes, no rank tracking, no backlink index, no field Core Web Vitals, and no confirmation that a URL is indexed in Google merely because it is in the sitemap. Competitor notes are page observations, not traffic estimates. LinkedIn employee counts and founding years conflict across two public LinkedIn URLs and are not treated as company facts.

## Generated reports

All 27 files listed in [README.md](README.md), in `docs/seo-audit/`.

## Recommended implementation sequence

1. Management claim and NAP decisions.
2. Measurement access and event specification.
3. Host redirect and robots specification.
4. Metadata and social-tag fixes.
5. Thin URL noindex or rewrite.
6. Proof pages, then industry expansions.
7. Two buyer guides and the RFQ checklist.
8. Legitimate citations and directory corrections.
9. Day-60 and day-90 Search Console review.

## Source-code confirmation

This audit added files only under `docs/seo-audit/`. No application route, component, config, or environment file was changed. Nothing was deployed, committed, or pushed.
