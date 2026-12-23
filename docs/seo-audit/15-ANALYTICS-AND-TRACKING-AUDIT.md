# Analytics and tracking audit

Audit date: 17 December 2026.  
Authenticated GA4, Search Console, Bing, and Tag Manager access was not available.

## What is implemented

| System | Status | Evidence |
|---|---|---|
| GA4 | PARTIAL | Measurement ID `G-FQ6T6J0MH9` in `lib/site.ts`. Loaded from `components/Analytics.tsx` only after cookie accept. No events beyond the default config call |
| Google Tag Manager | NOT PRESENT | No container ID in the repository |
| Meta pixel | PARTIAL | Pixel `1008172397816042`, same consent gate, PageView only |
| Search Console verification | NOT VERIFIED | No verification meta tag in the homepage HTML |
| Bing Webmaster | NOT VERIFIED | No `msvalidate` meta tag |
| Consent Mode | NOT PRESENT | Consent is a localStorage flag, not a consent-mode update |
| Form submission | NOT TRACKED | `ContactForm.tsx` sets status to sent and does not call `gtag` |
| Phone, email, WhatsApp | NOT TRACKED | Plain links |
| Chat lead | NOT TRACKED in GA4 | The chat API stores leads for the business. That storage was not audited as an analytics source |
| Brochure download | NOT TRACKED | Ordinary file link |
| UTM | NOT IMPLEMENTED as a convention | No documentation in the repo |
| First-party page counter | NOT RUNNING | `VisitPing` is never mounted. GET `/api/traffic` returned zeros |
| Thank-you page | NOT PRESENT | Inline message only |

Cookie acceptance is a legitimate reason for GA4 to undercount. The fix is to record consent properly and to judge trends only after the implementation is stable, not to load tags before consent.

## Export checklist

Ask the person who owns the Google account to export the following. If a report is empty, save the empty export. Do not type estimated numbers into the SEO folder.

### Search Console, property `https://vezewire.com` (domain property if it exists, otherwise the apex URL prefix)

Last 90 days and last 12 months, each as its own file:

- Queries: query, clicks, impressions, CTR, position.
- Pages: landing page, clicks, impressions, CTR, position.
- Countries.
- Devices.
- Search appearance, if any rows exist.

Also:

- Page indexing report.
- Sitemaps report, showing the submitted sitemap and any errors.
- Core Web Vitals report for mobile and desktop, including “not enough data” if that is the status.
- Links report: top linking sites and top linked pages.

### GA4 property for `G-FQ6T6J0MH9`

Last 90 days:

- Organic search sessions, users, and engaged sessions.
- Organic landing page report.
- Conversions, even if the only rows are the default events. That documents the gap.
- Country and device split for organic traffic.

### Sales

- Count of enquiries for the same 90 days, by source if known.
- How many were RFQs with a drawing or a spec.
- How many were unqualified.
- This file can be a simple spreadsheet. It should not include customer drawings.

## How the exports change the plan

- Queries with impressions and a position worse than 20 on a commercial URL become the first on-page edits after day 60.
- Queries landing on a thin blog show that the noindex worked or that it has not been recrawled yet.
- Countries show whether the India site is being found by export buyers. They do not, by themselves, justify new country pages.
- A Core Web Vitals failure opens a performance ticket. A pass closes SEO-048.
- If Search Console shows no linking sites, the authority section stays conservative.
- Lead counts become the only business KPI. Traffic without leads does not extend a content cluster.

## Implementation notes for development

- Keep using the existing GA4 ID unless the account owner says it is the wrong property.
- Do not add a second GA4 property “for SEO”.
- Event names to implement: `generate_lead` with parameter `method` of `form`, `chat`, `phone`, `email`, or `whatsapp`.
- Event parameters may include `page_path` and `industry` if the visitor chose one. They must not include name, email, phone, or message.
- Mark `generate_lead` as a conversion in GA4 admin.
- After the www redirect, tag the apex host only.
