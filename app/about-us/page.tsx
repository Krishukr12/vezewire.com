import type { Metadata } from "next";
import Image from "next/image";
import { PageHero } from "@/components/PageHero";
import { CTASection } from "@/components/CTASection";
import { aboutPage, home } from "@/lib/content";

export const metadata: Metadata = {
  title: "About VezeWire | Custom Wire Harness Experts India",
  description: aboutPage.description,
  alternates: { canonical: "/about-us" },
};

export default function AboutPage() {
  return (
    <>
      <PageHero eyebrow="About Us" heading={aboutPage.heading} image="/images/who-we-are-vezewire.png" />
      <section className="py-20">
        <div className="mx-auto max-w-site space-y-20 px-6">
          {aboutPage.sections.map((section, index) => (
            <article
              key={section.title}
              className={`grid items-center gap-10 lg:grid-cols-2 ${index % 2 ? "lg:[&>div:first-child]:order-2" : ""}`}
            >
              <div className="relative min-h-[320px] overflow-hidden">
                <Image src={section.image} alt={section.alt} fill className="object-cover" sizes="(max-width:1024px) 100vw, 50vw" />
              </div>
              <div>
                <p className="font-mono text-[11px] uppercase tracking-[0.28em] text-vw-red">0{index + 1}</p>
                <h2 className="mt-3 font-display text-3xl font-semibold">{section.title}</h2>
                <p className="mt-5 text-base leading-8 text-vw-muted">{section.body}</p>
              </div>
            </article>
          ))}
        </div>
      </section>
      <section className="bg-vw-paper py-20">
        <div className="mx-auto grid max-w-site gap-6 px-6 lg:grid-cols-2">
          <article className="border border-vw-line bg-white p-8">
            <h2 className="font-display text-3xl font-semibold">{home.vision.heading}</h2>
            {home.vision.paragraphs.map((p) => (
              <p key={p.slice(0, 32)} className="mt-4 leading-8 text-vw-muted">
                {p}
              </p>
            ))}
          </article>
          <article className="border border-vw-red/30 bg-white p-8">
            <h2 className="font-display text-3xl font-semibold">{home.mission.heading}</h2>
            {home.mission.paragraphs.map((p) => (
              <p key={p.slice(0, 32)} className="mt-4 leading-8 text-vw-muted">
                {p}
              </p>
            ))}
          </article>
        </div>
      </section>
      <CTASection heading={home.midCta.heading} cta={home.midCta.cta} />
    </>
  );
}
