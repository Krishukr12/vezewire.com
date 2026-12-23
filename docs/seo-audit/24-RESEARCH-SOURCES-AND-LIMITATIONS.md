# Research sources and limitations

Audit date: 17 December 2026. All live checks were made that day unless a source says otherwise.

## Primary evidence

| Source | What it supported |
|---|---|
| This repository, especially `app/`, `lib/site.ts`, `lib/content.ts`, `lib/pages.ts`, `lib/blogs.ts`, `components/JsonLd.tsx`, `components/Analytics.tsx`, `components/HeroSpecimen.tsx`, `next.config.ts` | Implementation and claims |
| Live HTTPS responses from vezewire.com | Status codes, titles, descriptions, canonicals, H1s, word counts, Open Graph, Twitter, JSON-LD, robots, sitemap |
| Live HTTPS responses from www.vezewire.com | Duplicate host |
| HTTP requests | 308 to HTTPS |
| Trailing-slash requests | 308 to the non-slash URL |
| A nonexistent path | HTTP 404, homepage title, noindex in the head |
| GET `/api/chat`, `/api/traffic`, `/api/leads` | API behaviour |
| GET `https://vezewire.us/sitemap.xml` and homepage | Sister-site IA. US page copy was not fully re-crawled page by page |
| One homepage GET timing | About 148 ms to first byte, Brotli. A single sample |
| `public/` file sizes | Source image weights, not delivered weights |

## External sources

| Source | Used for | Limit |
|---|---|---|
| Google Suggest `https://suggestqueries.google.com/complete/search` with `gl=in`, 17 December 2026 | Query stems in the keyword file | Not search volume |
| Web search tool on 17 December 2026 | Competitor URLs and a presence note for vezewire.com | Not a Google rank, not a full SERP archive |
| Pages fetched or extracted that day: Shreyaas, Elarya, Race Electronics, Magdaus, Star Automations, INDIC, TEDLinx, Questaero, HICAL, YY Harness, RFNT, Karkhana, VayuConnect PDF | Competitor observations | Marketing claims on those sites were not independently audited |
| LinkedIn company and showcase URLs as returned by search | Entity inconsistency | Employee counts, growth rates, and founding years are third-party text. They are not VezeWire facts in this audit |
| Computers1000 listing URL | NAP conflict | The listing can change. It was not edited |
| vezewire.us public pages surfaced in search, including about and certifications | What must not be copied blindly | The US site was out of scope except for conflict |
| PageSpeed Insights API | Attempted for lab data | HTTP 429. No Lighthouse scores |

## Not used

- Ahrefs, Semrush, Moz, Majestic, or Similarweb.
- Google Keyword Planner.
- An authenticated Search Console or GA4 property.
- A rank tracker.
- A backlink crawl.
- A phone call to the company.
- Any change to a business listing.

## Limitations to remember when reading the numbers

- Document word counts include the header and footer.
- “Appeared in the audit search tool” is not position 1.
- A sitemap URL is not an indexed URL.
- Competitor certificate numbers are reported as what those pages display. This audit did not call the certification bodies.
- The scorecard’s unassessed points are intentional.
- Recommendations that mention ISO, IPC, FAA, customers, capacity, or lead time are conditional on the management sheet.

## Reproduction

A later reviewer can repeat the live checks with curl against the sitemap, the www host, one inner page’s Open Graph tags, and a missing URL. The repository paths in the technical report are the source of truth for implementation until the code changes.
