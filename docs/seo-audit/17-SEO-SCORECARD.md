# SEO scorecard

Audit date: 17 December 2026.  
This is an internal audit score. It is not a Google ranking score and it is not a Lighthouse score.

## Method

Each category has a maximum. Points were awarded only for checks that were completed against the repository or a live response.

Where a check could not be run, its points were removed from the assessed maximum. They were not scored as zero. That is why the earned total is 41 out of 77 assessed points, with 23 points unassessed, inside a 100-point frame.

Judgment calls, such as “6 out of 15 for on-page”, are explained by the deductions below. They are still judgments. Another reviewer with Search Console data should rescore keyword performance and backlinks rather than defend these numbers.

## Category scores

| Category | Maximum | Assessed maximum | Earned | Unassessed |
|---|---:|---:|---:|---:|
| Technical SEO | 20 | 20 | 14 | 0 |
| On-page SEO | 15 | 15 | 6 | 0 |
| Content quality and topical authority | 15 | 15 | 5 | 0 |
| Performance and Core Web Vitals | 10 | 4 | 3 | 6 |
| Keyword targeting | 10 | 5 | 4 | 5 |
| Backlinks and authority | 10 | 0 | — | 10 |
| E-E-A-T and trust | 5 | 5 | 2 | 0 |
| Local and international SEO | 5 | 4 | 2 | 1 |
| Conversion optimisation | 5 | 5 | 3 | 0 |
| Analytics and measurement | 5 | 4 | 2 | 1 |
| Total | 100 | 77 | 41 | 23 |

Assessed coverage: 77 of 100 points. Result on the assessed portion: 41 / 77, about 53 percent.

## Technical SEO — 14 / 20

Evidence: App Router HTML, 32-URL sitemap, self-canonicals, HTTPS 308, trailing-slash 308, HSTS, Brotli, real HTTP 404s, `lang="en-IN"`.

Deductions:

- www also returns 200 (−2).
- Open Graph and Twitter on inner pages are the homepage (−2).
- Pipe slugs and a sitemap without `lastmod` (−1).
- API routes fetchable (−1).

A crawl block would have scored much lower. The site is crawlable.

90-day potential: 18 / 20 if the redirect, social tags, robots, and slug cleanup ship. The last two points stay off until index coverage is clean in Search Console.

## On-page SEO — 6 / 15

Evidence: unique titles and one H1 on all 32 URLs. Descriptions exist.

Deductions:

- Label H1s and slogan H1s on commercial pages (−4).
- Short or duplicate descriptions (−3).
- Mismatched alts and a USA alt on the India hero (−2).

90-day potential: 12 / 15 after the page-audit rewrites. The last points need query data to prove the titles match demand.

## Content — 5 / 15

Evidence: real industry URLs and one substantial article. Fifteen stubs. No quality, testing, or process URL.

Deductions are the thin blog set (−6) and the missing proof pages (−4).

90-day potential: 10 / 15 if the proof pages and two guides publish and the stubs are noindexed. Fifteen full articles in 90 days is not the target and would not, by itself, raise this score.

## Performance — 3 / 4 assessed, 6 unassessed

Evidence for the 4 assessed points: `next/image` with AVIF/WebP configured, `next/font`, Brotli, and a single TTFB sample near 150 ms. One point was withheld inside this subset because the hero is a client-side carousel and delivered image weight was not measured.

The other 6 points are LCP, INP, and CLS for mobile and desktop. PageSpeed Insights returned HTTP 429. No number is implied.

90-day potential: the unassessed points can be scored only after a lab and a field report. A passing field report would put this category near 8 or 9. A failing LCP would not.

## Keyword targeting — 4 / 5 assessed, 5 unassessed

The 5 assessed points are on-site alignment: commercial titles exist for the real services and industries. One point is off because EV, rail, and several blog titles target phrases the body does not serve.

The 5 unassessed points are rank and volume. They stay blank until Search Console has impressions.

90-day potential: 5 / 5 on the on-site half by fixing the map. The rank half should be reported as positions, not folded into a fake score.

## Backlinks — unassessed, 10 points

No referring-domain count is available. Scoring this category 0 would pretend a measurement happened. It did not.

90-day potential: still mostly unproven. A realistic outcome is a handful of accurate citations plus an export. That might justify 2 or 3 points later. It is not a target to hit by buying links.

## E-E-A-T — 2 / 5

Evidence: legal name, addresses, phones, and two logos. Deductions: unsupported qualifications (−2) and missing privacy, author, and certificate scope (−1).

90-day potential: 4 / 5 if `/quality` publishes real scope and the unsafe sentences are gone. The fifth point needs an external mention the company does not control, which may not happen this quarter.

## Local and international — 2 / 4 assessed, 1 unassessed

Evidence: en-IN, Bengaluru address, no incorrect hreflang. Deductions: NAP conflicts and an unmanaged overlap with vezewire.us (−2).

The unassessed point is the Google Business Profile, which was not confirmed.

90-day potential: 4 / 5 if NAP is aligned and the profile question is answered. hreflang should still be absent.

## Conversion — 3 / 5

Evidence: form, phones, email, WhatsApp, and chat. Deductions: no RFQ fields and no measured success state (−2).

90-day potential: 4 / 5. The last point depends on sales confirming that better fields produced better enquiries.

## Analytics — 2 / 4 assessed, 1 unassessed

Evidence: GA4 and Meta IDs exist and respect a consent gate. Deductions: no events and no webmaster verification (−2).

The unassessed point is the actual traffic. It cannot be scored from the source code.

90-day potential: 4 / 5 once events and Search Console exist. The data point is a report, not a code change.

## How to use this in a management meeting

Lead with 41 / 77 assessed, then with the two P0 items. Do not convert 41 into a percentage of 100. Rescore after day 90 using the same deductions, and fill the unassessed rows with exports rather than with estimates.
