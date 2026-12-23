# Technical SEO audit

Audit date: 17 December 2026.  
Method: source review plus live requests. Word counts in the page audit are visible-text counts of the full HTML document, including navigation and footer, so the article body is shorter than the number.

Status key: PASS, PARTIAL, FAIL, NOT VERIFIED, NOT APPLICABLE.

## Architecture

| Check | Status | Evidence | Issue | Impact | Recommendation | Effort | Priority |
|---|---|---|---|---|---|---|---|
| Framework renders content without requiring the chat widget | PASS | Next.js 15 App Router. Live HTML contains H1 and body copy. `package.json` | None | Search engines receive HTML | Keep server-rendered pages. Do not move commercial copy into client-only components | — | — |
| metadataBase and canonical host | PASS | `lib/site.ts` line 5; `app/layout.tsx` lines 32–33 | Canonicals are absolute and use the apex host | Stable consolidation signal | Keep apex as the only canonical host | XS | P1 |
| Page routing matches sitemap | PASS | `app/sitemap.ts` lines 6–23 and `lib/blogs.ts` slugs. Live sitemap returned the same 32 URLs | None found | Complete coverage of built pages | Add new routes to the sitemap in the same change that publishes them | XS | P2 |
| Client-side islands | PARTIAL | `components/HeroSpecimen.tsx` is a client component and rotates the hero image. Navbar, chat, analytics, cookie banner, and the contact form are client components | Hero media depends on React. The hero H1 is still in the server HTML | Possible LCP and INP cost. Not measured | Keep the H1 in server HTML. Slide 0 already uses `priority`. Confirm LCP in PageSpeed after the 429 limit clears | S | P2 |
| Redirect map | FAIL | `next.config.ts` has security headers only. No `redirects` or `rewrites` | www is not redirected | Duplicate host | Add a 301 from www to apex at the host | S | P1 |
| Trailing slash | PASS | `https://vezewire.com/about-us/` and `/contact-us/` returned HTTP 308 to the non-slash URL | None | One URL per page | Keep non-slash canonicals | — | — |
| HTTP to HTTPS | PASS | `http://vezewire.com/` returned HTTP 308 to `https://vezewire.com/`. `http://www.vezewire.com/` 308s to `https://www.vezewire.com/` | www remains on www after HTTPS upgrade | A later apex 301 makes this one extra hop | After the www 301 exists, HTTP www should reach apex in as few hops as the host allows | S | P1 |
| HSTS | PASS | `strict-transport-security: max-age=63072000` on HTTPS responses | None | Protects the HTTPS preference | Keep | — | — |
| `X-Powered-By` | PASS | `poweredByHeader: false` in `next.config.ts` line 8 | None | Minor fingerprinting reduction | Keep | — | — |
| Security headers | PARTIAL | `X-Content-Type-Options` and `Referrer-Policy` only | No content-security policy in config | Not a ranking factor | Leave to a security pass. Do not let a future CSP block page CSS or images | M | P3 |

## Crawl and index

| Check | Status | Evidence | Issue | Impact | Recommendation | Effort | Priority |
|---|---|---|---|---|---|---|---|
| robots.txt | PARTIAL | `app/robots.ts` lines 4–12. Live file allows `/`, disallows `/404`, and lists the apex sitemap | Disallowing `/404` does not control the real not-found response. `/api/` is allowed | Low. API JSON can be fetched if linked | Disallow `/api/`. Keep the sitemap line on the apex host | XS | P2 |
| XML sitemap | PARTIAL | `app/sitemap.ts`. Live sitemap is XML with 32 `<loc>` values, priorities 1 / 0.8 / 0.6 | No `lastmod`. Every static page shares priority 0.8. Two blog slugs include `%7C` | Weaker recrawl hints. Ugly URLs | Add `lastmod` from real content dates. Replace pipe slugs. Do not treat priority as a ranking lever | S | P2 |
| Sitemap versus live | PASS | Every sitemap URL returned HTTP 200 on 17 December 2026 | None | — | — | — | — |
| Index status | NOT VERIFIED | A sitemap URL is not proof of indexing | Unknown which URLs Google keeps | Coverage is unknown | Search Console pages report | S | P1 |
| noindex on important pages | PASS | No `noindex` on the 32 sitemap URLs | Thin posts are indexable | Quality risk | Noindex thin posts until rewritten, or replace the body first | S | P0 |
| 404 behaviour | PASS | `/not-a-real-page-seo-audit` returned HTTP 404. The response head included `noindex`. It is not a soft 404 | Document title falls back to the homepage title because `app/not-found.tsx` sets no metadata | Minor | Set a “Page not found” title. Keep the 404 status and noindex | XS | P3 |
| X-Robots-Tag | NOT APPLICABLE | Header was absent on HTML 200 responses | None | Canonical tags are the control in use | No change required | — | — |
| Canonical consistency | PARTIAL | Inner pages self-canonical to apex. `https://www.vezewire.com/about-us` canonical is `https://vezewire.com/about-us` | Both hosts return 200 with the same document | Google can consolidate, but both hosts remain crawlable. The LinkedIn showcase links to www | 301 www to apex | S | P1 |
| URL parameters | PASS | No indexable parameter URLs in the sitemap or nav | None found | — | Keep filters out of URLs until they are real pages | — | — |
| Orphan routes | PARTIAL | Clients is in the footer and sitemap, not the primary nav | Discoverable, under-exposed | Trust page is easy to miss | Link Clients from About or Why | XS | P3 |
| Crawl depth | PASS | Industries and products are in the header and footer | Commercial URLs are one click from the homepage | Good | Preserve this when the nav is cleaned up | — | — |
| Broken internal links in chrome | PASS | Footer and nav hrefs match live 200 URLs | None in the primary chrome | — | Re-check after new pages ship | XS | P2 |
| Encoded pipe slugs | FAIL | Two slugs in `lib/blogs.ts` contain `%7C` and are live | Pipe characters in the path | Easy to share incorrectly | 301 to pipe-free slugs when those posts are rewritten. Do not leave both versions live | S | P1 |
| API exposure | PARTIAL | GET `/api/chat` and GET `/api/traffic` returned HTTP 200 JSON. GET `/api/leads` returned HTTP 405 | Not in the sitemap. Still fetchable | Low SEO risk | Disallow `/api/` in robots. Do not link these URLs | XS | P2 |
| JavaScript rendering | PASS | Main copy is in the initial HTML | Chat and cookie banner are extra | Search does not need the chat to read the offer | Keep | — | — |
| Resource blocking | PASS | robots does not block CSS, JS, or images | None | — | — | — | — |

## Metadata

| Check | Status | Evidence | Issue | Impact | Recommendation | Effort | Priority |
|---|---|---|---|---|---|---|---|
| HTML titles | PARTIAL | Unique titles on all 32 URLs. Lengths in the crawl run from 42 to 89 characters | Several titles are labels, and several blog titles over-claim | Snippet and intent match | Use the replacements in the page audit | S | P1 |
| Meta descriptions | PARTIAL | Present on all 32 URLs | `/why-vezewire` repeats the title (51 characters). `/crimping-assembly` is 30 characters. Several industry descriptions are 60–78 characters. One blog description is 228 characters | Weak snippets | Write descriptions of about 140–160 characters that name the offer, Bengaluru, and the next step | S | P1 |
| H1 | PARTIAL | Exactly one H1 on each of the 32 URLs | Industry H1s are category labels. The clients H1 is “Thank you so much for your business” | Missed query match | Rewrite H1s in the page audit. Keep a single H1 | S | P1 |
| Heading order | PARTIAL | Homepage and the long article use real H2s. Thin posts have two H2s: “Recent Posts” and “Categories” | The outline is chrome, not the subject | Thin-content signal | Add real H2s only when the article is rewritten | M | P1 |
| Open Graph | FAIL | Live `/about-us`, `/wire-harness-assembly`, and the long article all send `og:url` `https://vezewire.com` plus the homepage title and description. Source: `app/layout.tsx` lines 37–44. Child pages set `title` and `description` only | Shares show the homepage for every URL | Wrong discovery snippet | Set Open Graph URL, title, and description on each page | S | P1 |
| Twitter cards | FAIL | Homepage correctly emits `summary_large_image`. The same three inner URLs still emit the homepage Twitter title and description | Root social object is reused | Same as Open Graph | Override Twitter title, description, and image per page | S | P1 |
| Social image | PARTIAL | Shared `og:image` is `/images/hero-poster.jpg` | One image for every URL | Generic shares | Use page images after the social-tag fix | S | P2 |
| html lang | PASS | `app/layout.tsx` line 53: `lang="en-IN"` | Correct for the India site | Clear language hint | Do not copy `lang="en"` from the US site onto this domain | — | — |
| hreflang | NOT APPLICABLE | Absent from the homepage HTML | .com and .us pages are not equivalents | Adding hreflang now would be wrong | Do not add hreflang until a page pair is actually the same content for two markets | — | — |
| Viewport | PASS | Pages include the Next.js viewport meta | None | Mobile rendering | Keep | — | — |

## Structured data

Full review: [10-STRUCTURED-DATA-AUDIT.md](10-STRUCTURED-DATA-AUDIT.md).

Summary: one Organization node sitewide. That object is valid enough to keep. The system is only partial, because articles, breadcrumbs, and the contact page have no specific types. Do not add review stars, prices, or `availability`.

## Performance and Core Web Vitals

| Check | Status | Evidence | Notes |
|---|---|---|---|
| Lab LCP, INP, CLS, FCP, TBT | NOT VERIFIED | PageSpeed Insights API returned HTTP 429 | Do not invent scores |
| Field CrUX | NOT VERIFIED | The PSI response was never received, so field data was not read | Use the Search Console Core Web Vitals report |
| TTFB sample | Observed, not a lab metric | One GET from this audit environment to the homepage: about 148 ms to first byte. One HEAD: about 158 ms. A single sample is not a median | Encouraging only |
| Compression | PASS | GET `content-encoding: br` | Brotli is enabled |
| HTML caching | PASS for this stack | `cache-control: public, max-age=0, must-revalidate` | Normal for this Next.js response. Not treated as a defect |
| Image pipeline | PARTIAL | `next.config.ts` lines 9–22 enable AVIF and WebP. Components use `next/image`. `public/images` contains PNGs over 1 MB. The largest blob PNG was not referenced by the homepage | Delivered bytes were not measured |
| Lazy loading | PARTIAL | Non-priority `next/image` elements lazy-load. Hero slide 0 uses `priority`. The other four slides are in the initial client render at opacity 0 | Confirm whether hidden slides download immediately |
| Fonts | PASS | `next/font/google` in `app/layout.tsx` lines 14–30. `display` is not set. The Next.js font default is `swap` | No second font CDN in the document head |
| Third parties | PARTIAL | GA4 `G-FQ6T6J0MH9` and Meta pixel `1008172397816042` load only after cookie accept | Good for performance. Incomplete for measurement |
| CDN | Observed | `server: Vercel` | Edge cache behaviour was not measured |
| Mobile versus desktop lab split | NOT VERIFIED | PSI unavailable | Run both strategies for `/`, `/wire-harness-assembly`, and `/contact-us` |

## Mobile

| Check | Status | Evidence | Recommendation |
|---|---|---|---|
| Responsive layout | PARTIAL | Tailwind breakpoints are used. A device lab was not run for this audit | Check 390 px and 1280 px when the pages are edited |
| Mobile navigation | PASS in code | The navbar has an open state and locks body scroll | Confirm tap targets during that QA |
| Content parity | PASS | There is no separate mobile HTML | Keep one URL |
| Enquiry on mobile | PARTIAL | The form becomes one column below the `sm` breakpoint. Every business field is required | Offer a shorter first enquiry: name, company, email, requirement |
| Popups | PASS | The cookie notice is a bottom bar, not a full-screen interstitial | Do not add a modal newsletter |
| Layout shift | NOT VERIFIED | The hero reserves an aspect box. The cookie bar appears after hydration and can cover the footer | Measure CLS |

## Accessibility notes that affect discovery

This is not a WCAG audit.

- Logo alt is “Veze Wire” while the brand is VezeWire.
- Hero slide 0 alt says “manufactured by VezeWire USA” on the India site (`components/HeroSpecimen.tsx` lines 7–9).
- Homepage product titles, filenames, and alt text disagree. In `lib/content.ts` lines 114–123, an automotive title points at a railway filename, and the railway title points at an agriculture filename.
- Some industry images are weakly related file names, including a tank wallpaper and `robotic-surgery-and-medical-malpractice.jpg`.
- Contact fields use labels and error text. That is a sound base.
- Blog category chips are `<span>` elements, not links.
- Contrast was not measured.

## Analytics from a technical view

No Google Tag Manager, no Search Console meta tag, and no Bing verification meta tag. GA4 and Meta run only after `localStorage` key `vw-cookies` is `accepted`. `components/VisitPing.tsx` is never mounted, so the first-party `/api/traffic` counter does not run.

## Deployment comparison

Live titles and canonicals match the source modules. There is no sign of an older public theme still being served. Apex and www returned the same homepage size (147,406 bytes). That is one Vercel deployment reached by two hostnames.

## Technical priority order

1. Thin URLs and unsafe claims (content quality of indexable HTML).
2. www 301, per-page social tags, and metadata rewrites.
3. Search Console, Bing, and lead events.
4. Sitemap dates, `/api/` in robots, slug cleanup, and a real performance run.
