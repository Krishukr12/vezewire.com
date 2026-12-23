# Keyword mapping

Audit date: 17 December 2026.  
Companion file: [04-KEYWORD-RESEARCH.csv](04-KEYWORD-RESEARCH.csv) (122 rows).

## Rules

- Search volume, keyword difficulty, and Google rank are `N/A` for every row. No rank tracker or keyword-planner export was available.
- Google Suggest (`gl=in`, 17 December 2026) was used only to confirm that some phrases are real query stems. A suggestion is not a volume.
- Where the web-search tool returned vezewire.com for a query, the CSV says “appeared in audit search tool; rank not verified”. That is not a position.
- One primary URL per intent. The India site does not target US-domestic manufacturing queries. Those stay with vezewire.us.
- Commercial value is High, Medium, or Low as a buying-intent judgment, not a revenue model.

## How the rows split

| Cluster | Rows | Role in 90 days |
|---|---:|---|
| Core manufacturing | 18 | Homepage and `/wire-harness-assembly` |
| Geographic India and Bengaluru | 14 | Homepage, about, and contact |
| Procurement and OEM partnership | 12 | Contact page and the future RFQ guide |
| Crimping and connector families | 10 | Crimping page and product page |
| Informational | 10 | One existing guide, two rewrites, the rest later |
| Medical | 8 | Medical page |
| Quality and testing | 8 | Future quality and testing pages |
| Drone and UAV | 6 | Drone page |
| Aerospace | 6 | Aerospace page, after the claim review |
| Defence | 6 | Defence page |
| EV and automotive | 5 | No new .com landing page until sales confirms programmes. The US site already has automotive and EV URLs |
| Industrial, robotics, electronics | 4 | Product page or the US robotics URL. Not a thin new page |
| Solar | 3 | Solar page |
| Agriculture | 3 | Agriculture page |
| Power and panels | 3 | Power-panel page. Skip UPS unless it is a real programme |
| Rail | 2 | No new URL unless sales approves the programmes |
| Branded | 4 | Homepage and about. No doorway pages |

## Primary URL map

| URL | Primary phrase | Supporting phrases | Do not also target |
|---|---|---|---|
| `/` | wire harness manufacturer in Bengaluru | wire harness manufacturer in India; cable harness manufacturer Bangalore | Top-10 listicles; USA manufacturing |
| `/wire-harness-assembly` | custom wire harness assembly manufacturer | custom cable assembly manufacturer; FRC cable assembly; OEM wire harness supplier | A separate EV page’s primary term |
| `/crimping-assembly` | crimped terminal assembly manufacturer | wire crimping assembly Bengaluru | The main harness head term |
| `/drone-wiring-harness` | drone wiring harness manufacturer | UAV wiring harness; drone cable assembly | Generic harness head term |
| `/aerospace-industry` | aerospace wire harness manufacturer in India | aircraft wire harness supplier India | “FAA approved wire harness” until legal clears it |
| `/defence-wiring-harness` | defence wiring harness manufacturer India | military cable assembly manufacturer India | US defence-contractor head terms |
| `/medical-wiring-harness` | medical wire harness manufacturer India | medical cable assembly manufacturer | IEC 60601 certification queries |
| `/solar-panel-wire-harness` | solar wire harness manufacturer India | solar cable assembly manufacturer | Consumer solar-kit queries |
| `/agriculture-wire-harness` | agricultural machinery wire harness | tractor wire harness manufacturer India | Consumer tractor repair queries |
| `/power-panel-harness` | power panel wire harness manufacturer | control panel wiring harness | Electrician how-to queries |
| `/industries-we-serve` | wire harness solutions by industry | No single head term | EV, rail, and robotics as if they had pages |
| `/contact-us` | request a wire harness quote | wire harness RFQ India | Informational definitions |
| `/blogs-1/f/how-to-identify-a-reliable-wire-harness-manufacturer` | how to identify a reliable wire harness manufacturer | wire harness supplier selection | The homepage’s primary phrase |
| Future `/quality` | wire harness quality standards manufacturer | ISO 13485 wire harness — only with the real scope | Invented certificate numbers |
| Future `/testing` | wire harness testing methods | continuity testing cable assembly | Unpublished hi-pot limits |
| Future comparison article, same slug once rewritten | wire harness vs cable assembly | difference between cable assembly and wire harness | A second URL on the same question |
| vezewire.us, not .com | wire harness manufacturer USA; US OEM cable assembly | Folsom contact queries | Do not canonicalise these to .com |

## Phrases deliberately deprioritised

| Phrase pattern | Why |
|---|---|
| wire harness manufacturers in Pune, Noida, Chennai, Gujarat, Faridabad, Hyderabad | Google Suggest shows them. VezeWire does not publish a plant in those cities. Chasing them would be doorway content |
| custom wire harness kit; custom automotive wiring harness as a consumer product | Different intent. Suggest results included kit and US company names |
| wire harness machine manufacturers | Suggest result. VezeWire sells harnesses, not harness machines |
| automotive wire harness manufacturers in India as a head term | IATF-focused competitors and no dedicated, evidenced automotive page on .com |
| top 10 cable harness manufacturers | Existing stubs make the claim with no list. Do not revive the format |
| Rolls-Royce M250 | Trademark and customer-relationship risk. The live title is a one-line post |

## What to do when Search Console arrives

Replace the `Existing ranking` column with average position for the last 28 days. Promote a row from Medium to High only when it already has impressions and the landing page matches this map. Demote any query that lands on a thin blog. That file, not this judgment, becomes the rank baseline.
