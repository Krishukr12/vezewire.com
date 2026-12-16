# DRAFT — chatbot privacy notice

This is not a legally approved privacy policy. VezeWire has not approved the retention period, the lawful basis, or the wording below. Do not publish this file as the company privacy policy.

## What the chat collects

- The messages a visitor types.
- A random session cookie named `vw_cid`.
- Business details the visitor chooses to give: name, company, email, phone, country, product, application, quantity, and timeline.
- The page path where the chat was opened.

The assistant asks before emailing those contact details to `sales@vezewire.com` only when mail delivery is configured. Until a retention period is configured, the server copy of a chat does not keep the visitor's name, email, or phone.

## Where it is stored

- The browser keeps a copy of the visible thread in local storage.
- The server keeps the session in `data/chats.json` during local development.
- On Vercel, that file is temporary unless `DATABASE_URL` or `NEON_DATABASE_URL` is set. Those variables point at Neon.
- A consented enquiry is emailed to the sales inbox. Local development without a mail provider writes a copy under `data/outbox`.
- Application logs are written to the server console. They are redacted for API keys, email addresses, and phone numbers. They are not a complete copy of the chat.
- OpenAI receives the recent turns and the retrieved public records. The request sets `store: false`. That setting does not mean OpenAI, Neon, the inbox, or the browser keep nothing.

## Retention

No retention period is active. `npm run chat:prune` deletes nothing until `CHAT_RETENTION_DAYS` is set to a whole number of days that the company has approved. The command then removes older sessions from the local file and, when a database URL is configured, from Neon.

## Decisions that need company approval

- How long chat transcripts may be kept.
- Whether the sales inbox keeps enquiries under a different schedule.
- The public privacy notice wording.
- Whether named mailboxes published on the website should remain in chatbot answers.
- Whether any `vezewire.us` statement may be treated as approved.
