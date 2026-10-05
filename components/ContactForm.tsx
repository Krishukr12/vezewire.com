"use client";

import { FormEvent, useState } from "react";
import { contactPage } from "@/lib/content";
import { site } from "@/lib/site";

export function ContactForm() {
  const [status, setStatus] = useState<"idle" | "sent">("idle");

  function onSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const data = new FormData(event.currentTarget);
    const name = String(data.get("name") || "");
    const email = String(data.get("email") || "");
    const message = String(data.get("message") || "");
    const subject = encodeURIComponent(`VezeWire enquiry from ${name || email}`);
    const body = encodeURIComponent(`Name: ${name}\nEmail: ${email}\n\n${message}`);
    window.location.href = `mailto:sales@vezewire.com?subject=${subject}&body=${body}`;
    setStatus("sent");
  }

  return (
    <form onSubmit={onSubmit} className="space-y-5 border border-vw-line bg-white p-6 shadow-card sm:p-8">
      <h4 className="font-display text-2xl font-semibold">{contactPage.formHeading}</h4>
      <label className="block">
        <span className="mb-2 block text-sm text-vw-muted">Name</span>
        <input name="name" className="w-full border border-vw-line bg-vw-paper px-4 py-3 outline-none focus:border-vw-red" />
      </label>
      <label className="block">
        <span className="mb-2 block text-sm text-vw-muted">Email*</span>
        <input
          name="email"
          type="email"
          required
          className="w-full border border-vw-line bg-vw-paper px-4 py-3 outline-none focus:border-vw-red"
        />
      </label>
      <label className="block">
        <span className="mb-2 block text-sm text-vw-muted">Message</span>
        <textarea
          name="message"
          placeholder="Message"
          rows={6}
          className="w-full border border-vw-line bg-vw-paper px-4 py-3 outline-none focus:border-vw-red"
        />
      </label>
      <label className="block">
        <span className="mb-2 block text-sm text-vw-muted">Attach Files</span>
        <input name="files" type="file" multiple className="text-sm" />
      </label>
      <button
        type="submit"
        className="rounded-full bg-vw-red px-8 py-3 text-sm font-semibold text-white hover:bg-vw-red-dark"
      >
        Send
      </button>
      {status === "sent" ? (
        <p className="text-sm text-vw-muted">Your email client will open so the enquiry can be sent to sales@vezewire.com.</p>
      ) : null}
      <p className="text-xs text-vw-muted">
        This site is protected by reCAPTCHA and the Google{" "}
        <a className="underline" href="https://policies.google.com/privacy">
          Privacy Policy
        </a>{" "}
        and{" "}
        <a className="underline" href="https://policies.google.com/terms">
          Terms of Service
        </a>{" "}
        apply.
      </p>
      <a href={site.social.whatsapp} className="inline-flex text-sm font-semibold text-vw-red">
        {contactPage.whatsapp}
      </a>
    </form>
  );
}
