import Link from "next/link";
import { Logo } from "@/components/Logo";
import { addresses, emails, hours, industriesNav, phones, productsNav, site } from "@/lib/site";
import { home } from "@/lib/content";

const linkClass = "text-white/70 transition hover:text-white";

function SocialIcon({ name }: { name: "facebook" | "instagram" | "linkedin" | "x" }) {
  const className = "h-3.5 w-3.5 shrink-0";
  if (name === "facebook") {
    return (
      <svg aria-hidden="true" viewBox="0 0 24 24" className={className} fill="currentColor">
        <path d="M14 9h3V6h-3c-2.2 0-4 1.8-4 4v2H8v3h2v7h3v-7h3l1-3h-4v-2c0-.6.4-1 1-1Z" />
      </svg>
    );
  }
  if (name === "instagram") {
    return (
      <svg aria-hidden="true" viewBox="0 0 24 24" className={className} fill="none" stroke="currentColor" strokeWidth="1.7">
        <rect x="4" y="4" width="16" height="16" rx="4" />
        <circle cx="12" cy="12" r="3.5" />
        <circle cx="17.2" cy="6.8" r="0.8" fill="currentColor" stroke="none" />
      </svg>
    );
  }
  if (name === "linkedin") {
    return (
      <svg aria-hidden="true" viewBox="0 0 24 24" className={className} fill="currentColor">
        <path d="M6.5 9H4v11h2.5V9ZM5.3 4C4.5 4 4 4.5 4 5.3S4.5 6.6 5.3 6.6 6.5 6.1 6.5 5.3 6 4 5.3 4ZM20 13.2c0-2.6-1.4-3.8-3.2-3.8-1.5 0-2.2.8-2.6 1.4V9H12v11h2.5v-6.1c0-1.6.3-3.1 2.3-3.1s2 1.8 2 3.2V20H20v-6.8Z" />
      </svg>
    );
  }
  return (
    <svg aria-hidden="true" viewBox="0 0 24 24" className={className} fill="currentColor">
      <path d="M17.5 4h3.1l-6.8 7.8L21.6 20h-5.3l-4.2-5.5L7.3 20H4.2l7.3-8.3L3.6 4h5.4l3.8 5 4.7-5Z" />
    </svg>
  );
}

export function Footer() {
  return (
    <footer className="bg-vw-black text-white">
      <div className="hairline h-px w-full" />
      <div className="mx-auto max-w-site px-6 py-16">
        <div className="flex flex-col gap-8 border-b border-white/10 pb-10 lg:flex-row lg:items-start lg:gap-16">
          <Logo className="h-14 w-auto" />
          <div className="max-w-2xl">
            <span aria-hidden="true" className="mb-4 block h-px w-12 bg-vw-red" />
            <h3 className="font-display text-xl font-semibold leading-snug tracking-tight sm:text-2xl">
              {home.footerHeading}
            </h3>
            <p className="mt-4 text-sm text-white/70">{site.legalName}</p>
            <p className="mt-2 text-sm leading-6 text-white/55">{addresses.headquarters.lines[0]}</p>
          </div>
        </div>

        <div className="mt-10 grid gap-10 sm:grid-cols-2 lg:grid-cols-4">
          <div>
            <p className="font-mono text-[11px] uppercase tracking-[0.24em] text-vw-red">Navigate</p>
            <ul className="mt-4 space-y-2.5 text-sm">
              <li>
                <Link href="/" className={linkClass}>
                  Home
                </Link>
              </li>
              <li>
                <Link href="/about-us" className={linkClass}>
                  About Us
                </Link>
              </li>
              <li>
                <Link href="/why-vezewire" className={linkClass}>
                  Why VEZEWIRE
                </Link>
              </li>
              <li>
                <Link href="/industries-we-serve" className={linkClass}>
                  industries we serve
                </Link>
              </li>
              <li>
                <Link href="/clients" className={linkClass}>
                  Clients
                </Link>
              </li>
              <li>
                <Link href="/blogs-1" className={linkClass}>
                  Blogs
                </Link>
              </li>
              <li>
                <Link href="/contact-us" className={linkClass}>
                  Contact Us
                </Link>
              </li>
            </ul>
          </div>

          <div>
            <p className="font-mono text-[11px] uppercase tracking-[0.24em] text-vw-red">Products</p>
            <ul className="mt-4 space-y-2.5 text-sm">
              {productsNav.map((item) => (
                <li key={item.href}>
                  <Link href={item.href} className={linkClass}>
                    {item.label}
                  </Link>
                </li>
              ))}
            </ul>
          </div>

          <div>
            <p className="font-mono text-[11px] uppercase tracking-[0.24em] text-vw-red">Industries</p>
            <ul className="mt-4 space-y-2.5 text-sm">
              {industriesNav.map((item) => (
                <li key={item.href}>
                  <Link href={item.href} className={linkClass}>
                    {item.label}
                  </Link>
                </li>
              ))}
            </ul>
          </div>

          <div>
            <p className="font-mono text-[11px] uppercase tracking-[0.24em] text-vw-red">Contact</p>
            <div className="mt-4 space-y-4 text-sm">
              <div className="space-y-2">
                {phones.map((phone) => (
                  <a key={phone.href} href={phone.href} className={`block font-mono text-[13px] tracking-wide ${linkClass}`}>
                    {phone.label}
                  </a>
                ))}
              </div>
              <div className="space-y-2 border-t border-white/10 pt-4">
                {emails.map((email) => (
                  <a key={email.href} href={email.href} className={`block ${linkClass}`}>
                    {email.label}
                  </a>
                ))}
              </div>
              <p className="border-t border-white/10 pt-4 leading-6 text-white/55">
                {addresses.development.label} - {addresses.development.lines[0]}
              </p>
              <p className="border-t border-white/10 pt-4 text-white/70">
                {hours.weekly}
                <br />
                {hours.note}
              </p>
            </div>
          </div>
        </div>
      </div>

      <div className="border-t border-white/10">
        <div className="mx-auto flex max-w-site flex-col gap-4 px-6 py-5 sm:flex-row sm:items-center sm:justify-between">
          <div className="flex flex-wrap items-center gap-x-5 gap-y-2 text-xs text-white/60">
            <a href={site.social.facebook} target="_blank" rel="noopener noreferrer" aria-label="Facebook Social Link" className="inline-flex items-center gap-2 transition hover:text-white">
              <SocialIcon name="facebook" />
              Facebook
            </a>
            <a href={site.social.instagram} target="_blank" rel="noopener noreferrer" aria-label="Instagram Social Link" className="inline-flex items-center gap-2 transition hover:text-white">
              <SocialIcon name="instagram" />
              Instagram
            </a>
            <a href={site.social.linkedin} target="_blank" rel="noopener noreferrer" aria-label="LinkedIn Social Link" className="inline-flex items-center gap-2 transition hover:text-white">
              <SocialIcon name="linkedin" />
              LinkedIn
            </a>
            <a href={site.social.x} target="_blank" rel="noopener noreferrer" aria-label="X" className="inline-flex items-center gap-2 transition hover:text-white">
              <SocialIcon name="x" />
              X
            </a>
          </div>
          <p className="text-xs text-white/45">© {new Date().getFullYear()} VezeWire. All rights reserved.</p>
        </div>
      </div>
    </footer>
  );
}
