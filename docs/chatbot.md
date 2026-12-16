# VezeWire chatbot

The public chat assistant answers from published VezeWire material. It uses the OpenAI Responses API with the model named in `OPENAI_MODEL` (`gpt-6-luna`). It does not choose a different model.

`store: false` is sent on each Responses request. That setting does not mean OpenAI, Neon, the browser, the sales inbox, or the host logs keep nothing.

## Architecture

1. The browser sends one visitor message to `POST /api/chat`. With `stream: true` the route returns server-sent events (`start`, `status`, `delta`, `done`, `error`, `cancelled`). Without it, the route still returns the JSON contract. The browser does not send the system prompt, and it cannot submit a system role. The OpenAI key stays on the server.
2. The server checks origin, body size (8 KB), message length (500 characters), and the session cookie `vw_cid`.
3. Rate limits run per session and per client address. See [Rate limiting](#rate-limiting).
4. A deterministic classifier labels a primary intent and the separate topics in the message. Injection, unsafe requests, confidential requests, greetings, thanks, and clearly unrelated requests are answered locally and do not call the model. A prohibited request does not discard a separate business question in the same message: the prohibited part is refused, and the business part can still reach the model.
5. Retrieval selects up to four published records across the topics in the message. The full knowledge set is not sent. Each record is clipped before it is placed in the prompt. A request to summarize the visitor's project uses the session requirements and earlier visitor messages, not an unrelated office page.
6. Business questions go to `POST /v1/responses`. A streaming request sets `stream: true` and reads `response.output_text.delta` until `response.completed`. Reasoning events are ignored. The model receives the instructions, the last eight visitor and assistant turns, and a short structured memory of the current enquiry. It does not receive the visitor's email address or the whole stored transcript. Visitor-stated quantities are requirements, not confirmed capacity.
7. The reply is checked for secrets, scripts, unsupported prices or commitments, non-VezeWire links, and incomplete output before any customer-visible text is released. That includes pricing, regulatory, technical, and contractual answers. The widget then reveals the approved text in chunks. This is buffered progressive rendering, not token streaming of unvalidated model output. Markdown is flattened. The widget renders paragraphs, lists, and allowlisted links as text. It does not execute model HTML or scripts. An incomplete or cancelled upstream response is not stored as a successful assistant message.
8. If the model is unavailable, busy, or returns an incomplete reply, a local reply answers the topics it can support and does not claim to be the model. Set `CHAT_DIAGNOSTICS=1` outside production to include intent, topics, sources, path, and token usage in the JSON response. Those fields are not returned to public visitors.
9. Two emails stay separate. `POST /api/chat/lead` sends one onboarding notice to `SALES_EMAIL` after a valid name, email, and an explicit consent checkbox. A qualified project enquiry is still sent only after the visitor agrees in the conversation. The visitor is told a message was sent only after the mailer succeeds. Neither email includes the full transcript, an IP address, or diagnostics. The recipient cannot be changed by the visitor or the model.
10. Onboarding status is stored on the session. Until `CHAT_RETENTION_DAYS` is set, the stored email, phone, and surname are removed after the request. The visitor's given name is kept so later replies in that conversation can address them. It is not written to `localStorage`. If Neon is unavailable, duplicate protection for the onboarding email falls back to this server process and can miss a duplicate after a restart. An ambiguous provider failure is not retried automatically. There is no approved public privacy notice yet; publishing one is a production release requirement.

Conversation state is stored with the chat session. Sessions are not shared. On Vercel without `DATABASE_URL`, the file store is temporary. With `DATABASE_URL` or `NEON_DATABASE_URL`, sessions are also stored in Neon.

Structured memory kept for the current session: intent, product, application, quantity, timeline, country, company name, consent, and lead status. Phone and email are used only for a consented enquiry while that request is being handled. Until `CHAT_RETENTION_DAYS` is set, they are removed from the stored session. They are not repeated back into the model prompt.

## Knowledge levels

| Level | Meaning |
| --- | --- |
| 1 | `approvalStatus` is exactly `"approved"` in `knowledge/vezewire/supplements.json`. None are shipped. |
| 2 | Published website text from this repository or from `knowledge/vezewire/synced-pages.json`. Approval is empty. |
| 3 | A public document record. Approval is empty. |

Empty approval does not mean the page is unpublished. It means nobody has marked that sentence as an internally verified fact. Claims about capacity, lead time, pass rate, price, regulatory approval, or a specific project stay marked `confirmRequired`. The assistant must qualify them. Conflicting records with the same title and different text are reported as a conflict instead of being merged.

India (`vezewire.com`) and the United States site (`vezewire.us`) stay separate. A United States address, capacity, or lead time is used only when that statement is in a retrieved US record.

## Refresh official websites

```bash
npm run chat:sync
```

The command reads `https://vezewire.com/sitemap.xml` and `https://vezewire.us/sitemap.xml`. It follows redirects only when they stay on those hosts, uses HTTPS on port 443, and refuses IP addresses and credentials in URLs. It fetches at most 20 pages per host. Visitor messages cannot supply a URL, and the live reply path does not crawl.

Pages already represented by this repository are not copied again. Navigation and form chrome is stripped. The result is `knowledge/vezewire/synced-pages.json`.

- If a host's sitemap cannot be read, or every page fetch fails, the previous records for that region are kept and the command reports `keptPrevious: true`.
- If the host responds and its pages are already in the repository index, the command reports success with `indexed: 0` and does not keep a stale duplicate.
- Newly synced sentences are level 2. They are not marked approved.

The latest successful run fetched both hosts. `vezewire.com` added no extra records because those pages are already in the repository. `vezewire.us` added 20 records, including Folsom representation, the published US contact address, and commercial claims that remain unapproved.

`knowledge/vezewire/synced-pages.json` and the clients-brochure record are imported by the chatbot server code, so a checkout that contains those files ships the India and US records in the bundle. Visitor requests do not crawl the websites. Commit the JSON after a reviewed sync. The chat route also traces `knowledge/vezewire/**`.

## PDF and brochure ingestion

The clients page links `public/docs/wire-harnessing-manufacturer-veze-wire.pdf` (14 pages). Inspection found font and image streams and no readable company sentences. The indexed record says the text was not extracted. Do not quote specifications, certifications, or contacts from that file.

```bash
npm run chat:ingest-pdf
npm run chat:ingest-pdf -- public/docs/another-public.pdf another-brochure https://vezewire.com/docs/another-public.pdf
```

Rules for a future file:

1. Put only an approved public PDF in `public/docs`.
2. Link it from a public page and add it to `knowledge/vezewire/source-registry.json`.
3. Run the ingest command. The file must stay inside `public/docs`, and the source URL must be `https://vezewire.com/...` or `https://vezewire.us/...`.
4. The command writes `knowledge/vezewire/documents/<slug>.json`. Every JSON file in that directory is loaded.
5. Readable text is indexed only when the extracted words include VezeWire, ordinary English, and harness or cable language, with a high letter ratio. Image-only pages are not OCR'd and are not guessed.
6. This extractor does not recover a page number. Leave `page` empty rather than inventing one.
7. Do not ingest confidential drawings, customer files, or unapproved documents.

## Approved sources

Approved web hosts are `vezewire.com`, `www.vezewire.com`, `vezewire.us`, and `www.vezewire.us`. The registry is `knowledge/vezewire/source-registry.json`. Changing the registry does not by itself approve a new commercial claim.

### Add a product or capability

Add or rename the item in `lib/pages.ts` (`productsPage.products` or the relevant capability page). Restart the server. The catalog reads that module. Do not add a synonym that treats a different product as the same part. Wiring harness, wiring loom, and cable harness map to harness records. A coaxial or other cable assembly stays a separate product.

### Update contact details

Update `lib/site.ts`. The footer, contact page, and chatbot read those values. Do not add a personal mobile number or a home address. There is no separate published mailbox for quality, suppliers, partnerships, or careers. Every consented chat enquiry is emailed to `SALES_EMAIL` (`sales@vezewire.com`). Do not invent a department address.

### Add an internally checked fact

Use `knowledge/vezewire/supplements.json` only for a fact that should be available before it is on a page. Each item needs `id`, `category`, `title`, `content`, `sourceUrl`, and `keywords`. `sourceUrl` must start with `https://vezewire.com` or `https://vezewire.us`. Set `"approvalStatus": "approved"` only after a person has actually approved it. Do not invent `lastVerified`.

## Unanswered questions

The assistant searches, in order: approved supplements, indexed website records (repository plus synced pages), then document records. Retrieval is one search across those records, scored together. It then:

1. Gives any partial answer that appears in the retrieved records.
2. Says which part is missing or marked for confirmation.
3. Asks one clarifying question when that would help.
4. Offers `sales@vezewire.com` or the contact page when a person needs to confirm it.

It must not say a source was searched when retrieval did not run. It must not invent the missing fact. A gap is stored on the session as a short topic in `assistantState.failedTopics`. Logs record the intent, source ids, and whether retrieval found nothing. Logs do not include the API key, the full prompt, an email address, or a phone number.

## Retention

`CHAT_RETENTION_DAYS` is unset. Until it is set to a company-approved number of days, saved sessions omit visitor name, email, and phone, and those values are removed from stored visitor messages. `npm run chat:prune` deletes nothing. The draft in `docs/chatbot-privacy-draft.md` is not shown to visitors and is not a privacy policy. After the company approves a number of days, set that variable and run:

```bash
npm run chat:prune
```

The command removes older sessions from `data/chats.json` and, when a database URL is set, from Neon. Schedule it in production only after that decision. Do not run it against production data before the period is approved.

The draft notice is `docs/chatbot-privacy-draft.md`. It is not a privacy policy. The chat shows a short notice before it asks to email contact details to sales.

## Rate limiting

| Control | Limit | Where |
| --- | --- | --- |
| Session messages | 10 per 15 minutes | Neon `chat_rate_limits` when `DATABASE_URL` or `NEON_DATABASE_URL` is set |
| Client address | 40 per 15 minutes | Same table |
| Consented lead emails | 3 per session per 24 hours | Same table |
| Concurrent model calls | 3 | This server process only |
| Request body | 8 KB | Route |
| One message | 500 characters | Route |
| Stored transcript | 40 messages | Session store |
| Model history | Last 6 turns | Responses request |
| Output tokens | 80–520 by intent | Responses request |
| Provider retry | One retry, 429 and 5xx only, after 800 ms | This process |
| Auth failure | 10-minute circuit | This process |

The client address is taken only from `x-vercel-forwarded-for`. Other forwarded-IP headers are ignored. Without that header the address bucket is `unverified-client`, which is shared by every request the platform does not identify. A shared office network therefore shares one address bucket, while each browser still has its own session limit.

If the database URL is missing, or Neon rejects the write, the same limits fall back to memory on that process and `shared` is false. Concurrent model calls and the auth circuit are per process even when Neon is available. A visitor can also rotate the session cookie. Those are the remaining distributed-limit gaps.

## Lead delivery

Contact details are validated as an email address or a phone number. Consent has to match an explicit agreement for this chat, not a generic yes buried in another question. The same phone or email is not emailed twice after a successful send. Neon `chat_lead_receipts` records the claim when a database URL is set; a failed send releases the claim so a later retry can proceed. A duplicate claim is treated as already sent.

The visitor can keep asking questions without giving contact details. Passwords, card numbers, and government ID numbers are refused.

The chat offers a consent email only when `leadDeliveryAvailable()` is true: `SALES_EMAIL`, a from address, and Resend or SMTP. Outside production, the local outbox also counts. Without that configuration the chat does not ask for a submission. It gives the published business emails and phone numbers.

Categories that can be emailed when delivery is configured: sales, quotation, bulk order, custom manufacturing, customer support, quality complaint, partnership, supplier enquiry, and human assistance. The subject is `Chat <category> lead`. The recipient is only `SALES_EMAIL`. Do not send a real test enquiry.

## Testing

```bash
npm test
npx tsc --noEmit
npm run lint
npm run build
```

`npm test` runs `tests/chatbot/*.test.ts` with mocked model calls. Do not point those tests at the live API.

## Production checklist

- `OPENAI_API_KEY` and `OPENAI_MODEL=gpt-6-luna` are set. Leave `OPENAI_BASE_URL` unset unless a proxy is intentional.
- `SALES_EMAIL`, `MAIL_FROM`, and either `RESEND_API_KEY` or SMTP are set before the chat offers to email an enquiry. Without them, the chat gives the published contact channels.
- `DATABASE_URL` or `NEON_DATABASE_URL` is set if sessions, shared rate limits, and lead receipts should survive a restart.
- `npm run chat:sync` has been reviewed, and `knowledge/vezewire/synced-pages.json` is included in the deployment.
- `CHAT_RETENTION_DAYS` is still unset until the company approves a period. Then schedule `npm run chat:prune`.
- Do not deploy this file as a privacy policy. See `docs/chatbot-privacy-draft.md`.
- Confirm a spend limit in the OpenAI project. This application does not set one.

## Known limitations

- The clients brochure has no extractable text. Its pictures and tables are not read.
- No supplement is internally approved. US capacity, pass rate, lead time, quote timing, FDA, IEC 60601, and biocompatibility wording are published marketing text, not approved facts.
- Rate limits and the model circuit are not fully shared across instances unless Neon is reachable, and the model concurrency cap is always per process.
- `store: false` is not zero retention.
- Deterministic guards do not guarantee that a model answer is factually correct.
- There is no published careers page, price list, MOQ, or India capacity figure in this repository. The assistant must not invent them.
