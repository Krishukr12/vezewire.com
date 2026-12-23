# Conversion optimisation

Audit date: 17 December 2026.  
Goal: qualified RFQs and engineering conversations, not newsletter signups.

## Paths that exist

| Path | Where | Friction | Tracking |
|---|---|---|---|
| Contact form | `/contact-us` | Name, company, email, country, phone, and message are required. That is reasonable for B2B. There is no drawing, quantity, or application field | Inline thank-you. No event |
| Phones | Header and footer `tel:` links | Low | No click event |
| Email | `mailto:` sales, giri, mp | Low. Three addresses may confuse who receives the RFQ | No click event |
| WhatsApp | `wa.me/919880270087` and the thank-you panel | Low | No click event |
| Chat | Root layout widget | A second conversation that can collect a lead | Not in GA4 |
| Brochure | Clients page PDF | File text was not extractable | No download event |
| Blog signup | Mailto form on `/blogs-1` | Pretends to be a list | Remove |
| Homepage CTAs | Contact and about | Clear | Untracked |

There is no modal popup. The cookie bar is not an interstitial. Mobile layout of the form is a single column. A device lab was not run.

The form’s honeypot field `website` silently shows success if it is filled. That is a spam control, not a conversion issue, as long as real users never see the field. The source does not render it as a visible input in the portion reviewed. Confirm it stays hidden.

A reCAPTCHA sentence exists in `lib/content.ts` and is not rendered. The live homepage HTML contained no recaptcha string. Do not advertise a control that is not on the page.

## Recommended form

Keep the current required identity fields. Add:

- Application or industry (select, using the industries the company will actually quote).
- Stage: prototype, repeat order, or not sure.
- Drawing: “I will send a drawing” yes/no. File upload can wait until sales confirms a safe inbox.

Do not add a price estimator.

Primary button: `Request a quote`.  
The thank-you state should include a reference if the API already creates one for chat leads. The contact API path should be checked by development when events are added. Do not invent a reference in the page if the API does not return one.

Success can stay inline if the event fires on `status === "sent"`. A separate `/thank-you` URL is optional and easier to measure. If it is added, noindex it.

## Trust next to the form

- The approved NAP and hours.
- One sentence on what happens next, written by sales. Do not promise “within 24 hours” unless that is the real rule. The US site’s public FAQ mentions 24–48 hours. That sentence is not approved for .com by this audit.
- Link to `/quality` after it exists.
- Link to the privacy page.

## Lead types to separate in reporting

| Lead type | How to recognise it |
|---|---|
| Qualified RFQ | Company, application, and a drawing or a clear spec |
| OEM partnership | Message asks for an ongoing supply relationship |
| Engineering consultation | Prototype or design-review stage |
| Product-specific | Industry page or product page was the landing URL, passed as a hidden field or document referrer |
| General contact | Missing application and spec |

Store the landing path on the lead record. Do not rely on memory.

## Measurement

Defined in the analytics report. Organic conversion rate is qualified leads from organic sessions divided by organic sessions, once both numbers exist. Until then the KPI stays “pending baseline”.
