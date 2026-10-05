import Image from "next/image";
import { CTASection } from "@/components/CTASection";
import { PageHero } from "@/components/PageHero";
import { home } from "@/lib/content";
import { industryPages } from "@/lib/pages";

type IndustryKey = keyof typeof industryPages;

export function IndustryPage({ pageKey }: { pageKey: IndustryKey }) {
  const page = industryPages[pageKey];

  return (
    <>
      <PageHero heading={page.heading} image={page.image} alt={page.alt} />
      <section className="py-20">
        <div className="mx-auto grid max-w-site items-start gap-12 px-6 lg:grid-cols-12">
          <div className="relative min-h-[360px] overflow-hidden lg:col-span-5">
            <Image src={page.image} alt={page.alt} fill className="object-cover" sizes="(max-width:1024px) 100vw, 40vw" />
          </div>
          <div className="lg:col-span-7">
            {page.sections.map((raw) => {
              const section = raw as {
                heading?: string;
                paragraphs?: readonly string[];
                bullets?: readonly string[];
                featureHeading?: string;
                closing?: string;
              };
              return (
              <article key={section.heading || section.paragraphs?.[0]?.slice(0, 24)} className="mb-10">
                {section.heading ? (
                  <h2 className="font-display text-3xl font-semibold">{section.heading}</h2>
                ) : null}
                {section.paragraphs?.map((p) => (
                  <p key={p.slice(0, 40)} className="mt-5 leading-8 text-vw-muted">
                    {p}
                  </p>
                ))}
                {section.featureHeading ? (
                  <p className="mt-6 font-semibold">{section.featureHeading}</p>
                ) : null}
                {section.bullets ? (
                  <ul className="mt-4 space-y-2 text-vw-muted">
                    {section.bullets.map((item) => (
                      <li key={item} className="border-l-2 border-vw-red pl-4">
                        {item}
                      </li>
                    ))}
                  </ul>
                ) : null}
                {section.closing ? (
                  <p className="mt-5 leading-8 text-vw-muted">{section.closing}</p>
                ) : null}
              </article>
            );
            })}
          </div>
        </div>
      </section>
      <CTASection heading={home.midCta.heading} cta={home.midCta.cta} />
    </>
  );
}
