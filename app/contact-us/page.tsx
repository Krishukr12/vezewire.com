import type { Metadata } from "next";
import { ContactForm } from "@/components/ContactForm";
import { PageHero } from "@/components/PageHero";
import { contactPage } from "@/lib/content";
import { addresses, emails, hours, phones, site } from "@/lib/site";

export const metadata: Metadata = {
  title: "Contact VezeWire | Wire Harness Manufacturer India",
  description: contactPage.description,
  alternates: { canonical: "/contact-us" },
};

export default function ContactPage() {
  return (
    <>
      <PageHero
        eyebrow="Contact"
        heading={contactPage.heading}
        image="/images/contact-us-website.png"
        alt="Contact VezeWire"
      >
        {contactPage.intro}
      </PageHero>
      <section className="technical-grid bg-vw-paper py-16 lg:py-20">
        <div className="mx-auto grid max-w-site gap-8 px-6 lg:grid-cols-12 lg:gap-10">
          <div className="lg:col-span-8">
            <ContactForm />
          </div>
          <aside className="space-y-6 lg:col-span-4">
            <div className="border border-vw-line bg-white p-7">
              <p className="font-mono text-[11px] uppercase tracking-[0.28em] text-vw-red">Direct</p>
              <h2 className="mt-3 font-display text-2xl font-semibold">{contactPage.partnerHeading}</h2>
              <p className="mt-4 leading-7 text-vw-muted">{contactPage.partnerBody}</p>
            </div>
            <div className="bg-vw-black p-7 text-white">
              <p className="font-mono text-[11px] uppercase tracking-[0.28em] text-vw-red">{site.tagline}</p>
              <p className="mt-4 leading-7 text-white/75">{addresses.headquarters.lines[0]}</p>
              <div className="mt-5 space-y-2 text-sm">
                {emails.map((email) => (
                  <a key={email.href} href={email.href} className="block text-white/80 transition hover:text-white">
                    {email.label}
                  </a>
                ))}
              </div>
              <div className="mt-4 space-y-2 border-t border-white/10 pt-4 font-mono text-[13px] tracking-wide">
                {phones.map((phone) => (
                  <a key={phone.href} href={phone.href} className="block text-white/80 transition hover:text-white">
                    {phone.label}
                  </a>
                ))}
              </div>
              <a
                href={site.social.whatsapp}
                className="mt-6 inline-flex text-sm font-semibold text-vw-red-soft transition hover:text-white"
              >
                {contactPage.whatsapp}
              </a>
            </div>
            <div className="border border-vw-line bg-white p-7">
              <p className="font-mono text-[11px] uppercase tracking-[0.28em] text-vw-red">{contactPage.hoursHeading}</p>
              <p className="mt-3 text-vw-muted">{contactPage.openToday}</p>
              <p className="mt-2 font-display text-3xl">{hours.openToday}</p>
              <p className="mt-3 text-vw-muted">
                {hours.weekly}
                <br />
                {hours.note}
              </p>
            </div>
          </aside>
        </div>
      </section>
    </>
  );
}
