import type { Metadata } from "next";
import Image from "next/image";
import { PageHero } from "@/components/PageHero";
import { clientsPage } from "@/lib/content";

export const metadata: Metadata = {
  title: "Trusted by Industry Leaders | VezeWire Clients",
  description: clientsPage.description,
  alternates: { canonical: "/clients" },
};

export default function ClientsPage() {
  return (
    <>
      <PageHero heading={clientsPage.heading} />
      <section className="py-20">
        <div className="mx-auto max-w-site px-6">
          <div className="grid items-center gap-8 border border-vw-line bg-vw-paper p-8 sm:grid-cols-2 lg:grid-cols-4">
            {clientsPage.logos.map((logo) => (
              <div key={logo.src} className="flex items-center justify-center bg-white p-6">
                <Image src={logo.src} alt={logo.alt} width={220} height={80} className="h-16 w-auto object-contain" />
              </div>
            ))}
          </div>
          <a
            href={clientsPage.pdfHref}
            className="mt-8 inline-flex rounded-full border border-vw-ink px-6 py-3 text-sm font-semibold"
          >
            {clientsPage.pdfLabel} Download
          </a>
          <div className="mt-16 max-w-4xl">
            <h2 className="font-display text-3xl font-semibold">{clientsPage.aboutHeading}</h2>
            {clientsPage.about.map((p) => (
              <p key={p.slice(0, 40)} className="mt-5 leading-8 text-vw-muted">
                {p}
              </p>
            ))}
          </div>
        </div>
      </section>
    </>
  );
}
