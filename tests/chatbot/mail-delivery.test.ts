import assert from "node:assert/strict";
import { test } from "node:test";
import { buildOnboardingNotice } from "@/lib/chatbot/onboarding";
import { isRetryableMailError } from "@/lib/mail";

test("mail retries a dropped connection and stops on a rejected login", () => {
  assert.equal(isRetryableMailError({ code: "ETIMEDOUT" }), true);
  assert.equal(isRetryableMailError({ code: "ECONNECTION" }), true);
  assert.equal(isRetryableMailError({ responseCode: 451 }), true);
  assert.equal(isRetryableMailError({ code: "EAUTH", responseCode: 535 }), false);
  assert.equal(isRetryableMailError({ responseCode: 550 }), false);
  assert.equal(isRetryableMailError({ retryable: false, code: "ETIMEDOUT" }), false);
});

test("chat notice names the visitor and their email", () => {
  const mail = buildOnboardingNotice({
    name: "Ada Lovelace",
    email: "ada@example.com",
    domain: "vezewire.com",
    submittedAt: "2026-12-15T00:00:00.000Z",
    reference: "VW-CHECK00001",
  });
  assert.match(mail.subject, /VezeWire website chat from Ada Lovelace/);
  assert.match(mail.text, /Full Name: Ada Lovelace/);
  assert.match(mail.text, /Email Address: ada@example.com/);
  assert.match(mail.html, /cid:vezewire-logo/);
  assert.match(mail.text, /do not reply/i);
});
