import type { Metadata } from "next";
import { CTASection } from "@/components/CTASection";
import { PageHero } from "@/components/PageHero";
import { home, whyPage } from "@/lib/content";

export const metadata: Metadata = {
  title: "Why VezeWire | Custom Wire Harness Experts in India",
  description: whyPage.description,
  alternates: { canonical: "/why-vezewire" },
};

export default function WhyPage() {
  return (
    <>
      <PageHero eyebrow="Why VEZEWIRE" heading={whyPage.heading} />
      <section className="py-20">
        <div className="mx-auto grid max-w-site gap-6 px-6 lg:grid-cols-2">
          {whyPage.items.map((item, index) => (
            <article key={item.title} className="border border-vw-line p-8 hover:border-vw-red/40 hover:shadow-card">
              <p className="font-mono text-[11px] uppercase tracking-[0.28em] text-vw-red">0{index + 1}</p>
              <h2 className="mt-4 font-display text-2xl font-semibold">{item.title}</h2>
              <p className="mt-4 leading-8 text-vw-muted">{item.body}</p>
            </article>
          ))}
        </div>
      </section>
      <section className="bg-vw-paper py-20">
        <div className="mx-auto grid max-w-site gap-6 px-6 lg:grid-cols-3">
          {home.whyUs.items.map((item) => (
            <article key={item.title} className="bg-white p-8">
              <h3 className="font-display text-2xl font-semibold">{item.title}</h3>
              <p className="mt-4 leading-8 text-vw-muted">{item.body}</p>
            </article>
          ))}
        </div>
      </section>
      <CTASection heading={home.midCta.heading} cta={home.midCta.cta} />
    </>
  );
}
