# AI search and answer-engine visibility

Audit date: 17 December 2026.  
This report does not promise citations in Google AI Overviews, AI Mode, ChatGPT, Perplexity, Copilot, or Bing.

## What those systems need, and what the site gives them

| Need | Current state |
|---|---|
| A stable entity name | Legal name is in the footer and in Organization schema |
| One official URL | Canonicals use https://vezewire.com, but www also returns 200. LinkedIn showcase points at www |
| One address and one hours statement | Two addresses are fine if labelled. Hours conflict with a third-party listing. Founding year conflicts across LinkedIn extracts |
| A plain description of the service | Exists, then gets mixed with “leading” and “major OEMs globally” |
| Specific, checkable facts | Connector family names and two logos are specific. Certificate scope, tests beyond one sentence, and process are not |
| Answers in the first screen | Industry H1s are labels. The selection guide does answer a question |
| Original technical detail | The selection guide is original enough to keep. The stubs are not original articles |
| Crawl access | HTML is server-rendered. robots allows the site. `/llms.txt` does not exist |
| Corroboration on other sites | Thin. Sister site, LinkedIn, one inconsistent directory |

## Practical changes

1. Put a five-sentence factual block on the about page: legal name, what is manufactured, the two labelled addresses, how to request a quote, and which qualifications are documented on `/quality`. No slogan in that block.
2. Make www redirect to apex so every profile can share one URL.
3. Align LinkedIn about-text with that block. Delete the founding year until it is chosen.
4. Expand the comparison article and the RFQ checklist so a question has a page that answers it in the first two paragraphs.
5. Add FAQ content only from real buyer questions, and mark it up only when it is visible.
6. If an `llms.txt` file is added, limit it to the same facts as the about block and the sitemap URL. Do not write promotional lines into it.
7. Keep the chatbot’s rule on the public site: unpublished prices, lead times, and certificates are not stated as facts.

## What not to do

- Do not add hidden text, prompt-shaped paragraphs, or fake statistics to attract an answer engine.
- Do not copy competitor machine lists.
- Do not mark the US site and the India site as the same page.

Visibility, if it comes, will come from pages a person can check. The 90-day plan already builds those pages. There is no separate AI-SEO workstream.
