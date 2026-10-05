import type { Metadata } from "next";
import Image from "next/image";
import { CTASection } from "@/components/CTASection";
import { PageHero } from "@/components/PageHero";
import { home } from "@/lib/content";
import { crimpingPage } from "@/lib/pages";

export const metadata: Metadata = {
  title: "Crimping Wire Harness Assemblies | VezeWire India",
  description: crimpingPage.description,
  alternates: { canonical: "/crimping-assembly" },
};

export default function CrimpingPage() {
  return (
    <>
      <PageHero heading={crimpingPage.heading} />
      <section className="py-20">
        <div className="mx-auto grid max-w-site gap-5 px-6 sm:grid-cols-2 lg:grid-cols-3">
          {crimpingPage.images.map((image) => (
            <figure key={image.src} className="group overflow-hidden border border-vw-line bg-white">
              <div className="relative aspect-square">
                <Image src={image.src} alt={image.alt} fill className="img-zoom object-contain p-4" sizes="(max-width:768px) 100vw, 33vw" />
              </div>
              <figcaption className="border-t border-vw-line px-4 py-3 text-sm text-vw-muted">{image.alt}</figcaption>
            </figure>
          ))}
        </div>
      </section>
      <CTASection heading={home.midCta.heading} cta={home.midCta.cta} />
    </>
  );
}
