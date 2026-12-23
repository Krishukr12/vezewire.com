# Structured data audit

Audit date: 17 December 2026.

## What is live

Every HTML page includes one JSON-LD block from `components/JsonLd.tsx`, rendered in `app/layout.tsx`.

Observed fields:

- `@type`: Organization
- `name`: VezeWire Technologies Private Limited
- `url`: https://vezewire.com
- `logo`: https://vezewire.com/images/logo.png
- `email`: array of three addresses
- `telephone`: array of three numbers
- `address`: PostalAddress for the headquarters in Bengaluru, 560068, IN
- `sameAs`: Facebook, Instagram, LinkedIn company page, and `https://www.x.com/vezewire`

This is valid enough to keep. It is not a rich-result programme. Organization logo and name can help entity understanding. They do not create stars, prices, or sitelinks by themselves.

## Checks

| Type | Status | Notes |
|---|---|---|
| Organization | PASS with fixes | Add `contactPoint` for sales. Confirm each `sameAs` profile. Logo should be the real logo, which the path is. The ISO badge must not be submitted as the logo |
| WebSite | NOT APPLICABLE until site search exists | Do not add `SearchAction` for a search box the site does not have |
| WebPage | OPTIONAL | Low value if titles are already correct |
| BreadcrumbList | FAIL to implement yet | Add only with a visible trail. SEO-026 |
| Product | DO NOT ADD | No public price, SKU, or availability. Photos are not offers |
| Service | RECOMMENDED on the pillar | Custom wire harness manufacturing as a service |
| Article / BlogPosting | MISSING | Add on the selection guide and, later, on rewritten guides. Do not mark stubs as articles worth rich results |
| ContactPage | MISSING | Add on `/contact-us` |
| AboutPage | OPTIONAL | Can be added on `/about-us` after the page is expanded |
| LocalBusiness | OPTIONAL and risky until NAP is stable | Prefer Organization plus a consistent address. If LocalBusiness is added, use one official location, not two conflicting listings, and do not invent `geo` coordinates |
| FAQPage | NOT YET | Only after real questions are visible. Google’s FAQ rich result is limited. The markup is still useful for consistency if the questions are real |
| Review / AggregateRating | DO NOT ADD | No review system exists. Do not invent ratings |

## Recommended JSON-LD examples

These are proposals. They are not implemented.

Contact page:

```json
{
  "@context": "https://schema.org",
  "@type": "ContactPage",
  "name": "Request a wire harness quote",
  "url": "https://vezewire.com/contact-us",
  "about": {
    "@type": "Organization",
    "name": "VezeWire Technologies Private Limited",
    "url": "https://vezewire.com"
  }
}
```

Service on the product page, after the copy is approved:

```json
{
  "@context": "https://schema.org",
  "@type": "Service",
  "name": "Custom wire harness and cable assembly manufacturing",
  "serviceType": "Wire harness manufacturing",
  "provider": {
    "@type": "Organization",
    "name": "VezeWire Technologies Private Limited",
    "url": "https://vezewire.com"
  },
  "areaServed": {
    "@type": "Country",
    "name": "India"
  },
  "url": "https://vezewire.com/wire-harness-assembly"
}
```

Do not add `offers`, `priceRange`, or `aggregateRating` to this object.

BlogPosting, only for a full article:

```json
{
  "@context": "https://schema.org",
  "@type": "BlogPosting",
  "headline": "How to Identify a Reliable Wire Harness Manufacturer?",
  "datePublished": "2026-05-21",
  "dateModified": "2026-05-21",
  "mainEntityOfPage": "https://vezewire.com/blogs-1/f/how-to-identify-a-reliable-wire-harness-manufacturer",
  "author": {
    "@type": "Organization",
    "name": "VezeWire",
    "url": "https://vezewire.com"
  },
  "publisher": {
    "@type": "Organization",
    "name": "VezeWire Technologies Private Limited",
    "url": "https://vezewire.com",
    "logo": {
      "@type": "ImageObject",
      "url": "https://vezewire.com/images/logo.png"
    }
  }
}
```

Use a person as `author` only after that person agrees. Update `dateModified` only when the article actually changes.

Breadcrumb example for the drone page, matching a visible trail:

```json
{
  "@context": "https://schema.org",
  "@type": "BreadcrumbList",
  "itemListElement": [
    {"@type": "ListItem", "position": 1, "name": "Home", "item": "https://vezewire.com/"},
    {"@type": "ListItem", "position": 2, "name": "Industries", "item": "https://vezewire.com/industries-we-serve"},
    {"@type": "ListItem", "position": 3, "name": "Drone wiring harnesses", "item": "https://vezewire.com/drone-wiring-harness"}
  ]
}
```

## Rich results versus valid markup

Valid schema is not a promise of a Google rich result. For this site the realistic outcomes are a cleaner entity, correct breadcrumbs if the UI exists, and an article identity on real posts. Sitelinks, stars, and product snippets should not be a goal this quarter.
