import type { Metadata } from "next";
import Image from "next/image";
import { CTASection } from "@/components/CTASection";
import { PageHero } from "@/components/PageHero";
import { ProductCard } from "@/components/ProductCard";
import { productsPage } from "@/lib/pages";

export const metadata: Metadata = {
  title: "Custom Wire Harness Assembly Manufacturer | ISO Certified – VezeWire",
  description: productsPage.description,
  alternates: { canonical: "/wire-harness-assembly" },
};

export default function ProductsPage() {
  return (
    <>
      <PageHero heading={productsPage.heading} image={productsPage.heroImage} alt={productsPage.heroAlt}>
        <p>{productsPage.seoLead}</p>
      </PageHero>
      <section className="border-b border-vw-line bg-vw-paper py-16">
        <div className="mx-auto max-w-site px-6">
          <h2 className="font-display text-3xl font-semibold">{productsPage.subheading}</h2>
          <ul className="mt-6 grid gap-3 sm:grid-cols-2 lg:grid-cols-5">
            {productsPage.types.map((type) => (
              <li key={type} className="border border-vw-line bg-white px-4 py-3 text-sm">
                {type}
              </li>
            ))}
          </ul>
        </div>
      </section>
      <section className="py-20">
        <div className="mx-auto max-w-site px-6">
          <h2 className="font-display text-3xl font-semibold">{productsPage.productsHeading}</h2>
          <div className="mt-10 grid gap-5 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4">
            {productsPage.products.map((product) => (
              <ProductCard key={product.title} {...product} />
            ))}
          </div>
        </div>
      </section>
      <section className="bg-vw-paper py-20">
        <div className="mx-auto max-w-3xl space-y-4 px-6">
          {productsPage.articles.map((article) => (
            <details key={article.heading} className="border border-vw-line bg-white p-6 open:shadow-card" open>
              <summary className="cursor-pointer font-display text-2xl font-semibold">{article.heading}</summary>
              {article.paragraphs.map((p) => (
                <p key={p.slice(0, 40)} className="mt-4 leading-8 text-vw-muted">
                  {p}
                </p>
              ))}
            </details>
          ))}
        </div>
      </section>
      <section className="py-20">
        <div className="mx-auto max-w-site px-6">
          <h2 className="font-display text-3xl font-semibold">{productsPage.specializedHeading}</h2>
          <p className="mt-4 max-w-3xl leading-8 text-vw-muted">{productsPage.specializedIntro}</p>
          <div className="mt-10 grid gap-6 lg:grid-cols-3">
            {productsPage.specialized.map((item) => (
              <article key={item.title} className="border border-vw-line p-8">
                <h3 className="font-display text-2xl font-semibold">{item.title}</h3>
                <p className="mt-4 leading-8 text-vw-muted">{item.body}</p>
              </article>
            ))}
          </div>
        </div>
      </section>
      <section className="bg-vw-black py-20 text-white">
        <div className="mx-auto max-w-site px-6">
          <h2 className="font-display text-3xl font-semibold">{productsPage.whyHeading}</h2>
          <p className="mt-4 max-w-3xl text-white/75">{productsPage.whyIntro}</p>
          <div className="mt-10 grid gap-6 lg:grid-cols-2">
            {productsPage.whyItems.map((item) => (
              <article key={item.title} className="border border-white/10 p-6">
                <h3 className="font-display text-xl font-semibold">{item.title}</h3>
                <p className="mt-3 text-white/75">{item.body}</p>
              </article>
            ))}
          </div>
        </div>
      </section>
      <section className="relative min-h-[320px]">
        <Image src={productsPage.heroImage} alt={productsPage.heroAlt} fill className="object-cover" />
        <div className="absolute inset-0 bg-black/60" />
        <div className="relative mx-auto max-w-site px-6 py-20 text-white">
          <h2 className="font-display text-4xl font-semibold">{productsPage.close.heading}</h2>
          <p className="mt-4 max-w-2xl text-white/80">{productsPage.close.body}</p>
          <h3 className="mt-8 font-display text-2xl">{productsPage.close.ctaHeading}</h3>
        </div>
      </section>
      <CTASection heading={productsPage.close.ctaHeading} cta={{ href: "/contact-us", label: "Contact Us" }} />
    </>
  );
}
