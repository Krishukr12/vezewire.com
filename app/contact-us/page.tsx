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
      />
      <section className="py-20">
        <div className="mx-auto grid max-w-site gap-10 px-6 lg:grid-cols-12">
          <div className="lg:col-span-7">
            <ContactForm />
          </div>
          <aside className="space-y-8 lg:col-span-5">
            <div className="border border-vw-line p-8">
              <h4 className="font-display text-2xl font-semibold">{contactPage.partnerHeading}</h4>
              <p className="mt-4 leading-8 text-vw-muted">{contactPage.partnerBody}</p>
            </div>
            <div className="bg-vw-black p-8 text-white">
              <h4 className="font-display text-2xl font-semibold">{site.tagline}</h4>
              <p className="mt-4 text-white/75">{addresses.headquarters.lines[0]}</p>
              <p className="mt-4 text-sm text-white/75">
                Email us at: {emails.map((e) => e.label).join(", ")}
                <br />
                Phone: {phones.map((p) => p.label).join(", ")}
              </p>
              <a href="mailto:sales@vezewire.com" className="mt-6 inline-flex text-vw-red-soft">
                Email us
              </a>
            </div>
            <div className="border border-vw-line p-8">
              <h4 className="font-display text-2xl font-semibold">{contactPage.hoursHeading}</h4>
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
