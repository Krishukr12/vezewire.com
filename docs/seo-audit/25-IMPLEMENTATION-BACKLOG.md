# Implementation backlog

Audit date: 17 December 2026.  
These tickets are for after management approves the work. This audit did not implement them.

Order is the recommended sequence. Effort is provisional and matches the gap register.

## Sprint A — decisions and access

| Ticket | Gap IDs | Work | Owner | Effort |
|---|---|---|---|---|
| A1 Claim sheet | SEO-001, SEO-020, SEO-021 | Record delete or evidence for each unsafe sentence | Management, quality | M |
| A2 Accounts | SEO-004, SEO-045 | Verify Search Console and Bing on the apex host. Grant the SEO owner access to GA4 | SEO, account owner | S |
| A3 NAP sheet | SEO-015, SEO-049 | One address, one hours line, one profile decision | Management | S |
| A4 Social sameAs | SEO-042 | Confirm or remove each profile URL | Social | XS |

## Sprint B — crawl and measurement

| Ticket | Gap IDs | Work | Owner | Effort |
|---|---|---|---|---|
| B1 www 301 | SEO-003 | 301 www to https://vezewire.com for HTTP and HTTPS | Development | S |
| B2 robots | SEO-023, SEO-025 | Disallow `/api/`. Remove the `/404` rule | Development | XS |
| B3 Social tags | SEO-007 | Per-page Open Graph and Twitter URL, title, description, image | Development | S |
| B4 Lead events | SEO-005, SEO-006, SEO-038 | Consent state, `generate_lead` events, no personal data | Development | M |
| B5 404 title | SEO-041 | Unique title, keep 404 and noindex | Development | XS |
| B6 Stub noindex | SEO-002, SEO-013, SEO-043 | Noindex 15 stubs, drop them from the sitemap, 301 only when a destination is clean. M250 URL must not forward to a Rolls-Royce page | Development | S |

## Sprint C — existing pages

| Ticket | Gap IDs | Work | Owner | Effort |
|---|---|---|---|---|
| C1 Metadata | SEO-008, SEO-009, SEO-044 | Titles, descriptions, H1s from the page audit, after A1 | Content, development | M |
| C2 Homepage honesty | SEO-019, SEO-029, SEO-036 | Fix alts, hero alt, self-link | Content | S |
| C3 Company pages | SEO-018, SEO-032 | About, why, clients | Content | M |
| C4 Privacy | SEO-014 | Publish policy and link it | Management, development | M |
| C5 Form | SEO-022 | Application, stage, drawing yes/no | Development, sales | M |
| C6 Blog chrome | SEO-027, SEO-028 | Remove fake filters and the mailto signup | Development | XS |
| C7 Breadcrumbs | SEO-016, SEO-026 | Visible trail and matching BreadcrumbList | Development | M |
| C8 Sitemap dates | SEO-024 | `lastmod` from real dates | Development | S |
| C9 US link | SEO-017 | Footer link to vezewire.us. No hreflang | Development | XS |
| C10 Clients in nav | SEO-037 | One header link | Development | XS |

## Sprint D — new proof, then industries, then guides

| Ticket | Gap IDs | Work | Owner | Effort |
|---|---|---|---|---|
| D1 Quality and testing | SEO-010, SEO-021, SEO-034 | New URLs from the workshops | Quality, content | L |
| D2 Process and facility | SEO-010, SEO-032 | New URLs from the workshops | Engineering, content | L |
| D3 Industry rewrites | SEO-011, SEO-033 | Seven pages and the hub | Content, engineering | L |
| D4 Guides | SEO-012, SEO-040 | Comparison rewrite, selection-guide expansion, RFQ checklist, FAQ | Content, sales, engineering | L |
| D5 Brochure | SEO-031 | Replace the PDF or remove the link | Content | M |
| D6 Case study | SEO-050 | Publish only with written approval, otherwise skip | Sales | M |
| D7 Performance | SEO-030, SEO-048 | Measure, then ticket only failures | SEO, development | S |
| D8 Links export | SEO-046, SEO-047 | File the exports. Update the keyword file’s rank column where impressions exist | SEO | S |

## Done means

A ticket is done when its gap-register acceptance criteria is true on the live site or in the saved export. A merged pull request is not enough if www still returns 200 or the stub is still indexable.

## Out of scope

- Rewriting the chatbot.
- Cloning vezewire.us pages.
- Buying directory packages.
- Adding review stars.
- Changing environment variables.
- Any edit made as part of this audit. None was made outside `docs/seo-audit/`.
