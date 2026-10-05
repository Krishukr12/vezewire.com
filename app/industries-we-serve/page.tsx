import type { Metadata } from "next";
import Image from "next/image";
import Link from "next/link";
import { CTASection } from "@/components/CTASection";
import { PageHero } from "@/components/PageHero";
import { home, industriesOverview } from "@/lib/content";

export const metadata: Metadata = {
  title: "Wire Harness Solutions for Aerospace, Medical, EV & Defense | VezeWire",
  description: industriesOverview.description,
  alternates: { canonical: "/industries-we-serve" },
};

export default function IndustriesPage() {
  return (
    <>
      <PageHero heading={industriesOverview.heading}>
        {industriesOverview.intro.map((p) => (
          <p key={p.slice(0, 40)} className="mt-4">
            {p}
          </p>
        ))}
      </PageHero>
      <section className="py-20">
        <div className="mx-auto max-w-site px-6">
          <h2 className="font-display text-3xl font-semibold">{industriesOverview.sectionHeading}</h2>
          <div className="mt-10 grid gap-8">
            {industriesOverview.items.map((item, index) => (
              <article
                key={item.title}
                className="grid overflow-hidden border border-vw-line lg:grid-cols-2"
              >
                <div className={`relative min-h-[280px] ${index % 2 ? "lg:order-2" : ""}`}>
                  <Image src={item.image} alt={item.title} fill className="object-cover" sizes="(max-width:1024px) 100vw, 50vw" />
                </div>
                <div className="p-8 lg:p-12">
                  <h3 className="font-display text-3xl font-semibold">{item.title}</h3>
                  <p className="mt-4 leading-8 text-vw-muted">{item.intro}</p>
                  <div className="mt-8 grid gap-6 sm:grid-cols-2">
                    <div>
                      <p className="font-mono text-[11px] uppercase tracking-[0.22em] text-vw-red">
                        {item.applicationsTitle}
                      </p>
                      <ul className="mt-3 space-y-2 text-sm text-vw-muted">
                        {item.applications.map((app) => (
                          <li key={app}>— {app}</li>
                        ))}
                      </ul>
                    </div>
                    <div>
                      <p className="font-mono text-[11px] uppercase tracking-[0.22em] text-vw-red">
                        {item.capabilitiesTitle}
                      </p>
                      <ul className="mt-3 space-y-2 text-sm text-vw-muted">
                        {item.capabilities.map((cap) => (
                          <li key={cap}>— {cap}</li>
                        ))}
                      </ul>
                    </div>
                  </div>
                  <Link href={item.href} className="mt-8 inline-flex text-sm font-semibold uppercase tracking-[0.16em] text-vw-red">
                    Learn more
                  </Link>
                </div>
              </article>
            ))}
          </div>
        </div>
      </section>
      <CTASection heading={home.midCta.heading} cta={home.midCta.cta} />
    </>
  );
}
