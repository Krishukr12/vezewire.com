import type { Metadata } from "next";
import Image from "next/image";
import Link from "next/link";
import { CTASection } from "@/components/CTASection";
import { Hero } from "@/components/Hero";
import { IndustryCard } from "@/components/IndustryCard";
import { ProductCard } from "@/components/ProductCard";
import { SectionHeader } from "@/components/SectionHeader";
import { home, homepageIndustries, recentProducts } from "@/lib/content";
import { productsPage } from "@/lib/pages";

export const metadata: Metadata = {
  title: home.title,
  description: home.description,
  alternates: { canonical: "/" },
};

export default function HomePage() {
  return (
    <>
      <Hero />

      <section className="technical-grid border-b border-vw-line bg-white py-20">
        <div className="mx-auto max-w-site px-6">
          <SectionHeader eyebrow="Industries" heading={home.industriesHeading} align="center" />
          <div className="mt-12 grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-12">
            {homepageIndustries.map((item, index) => (
              <IndustryCard
                key={item.href}
                {...item}
                index={index}
                className={index < 4 ? "lg:col-span-3 min-h-[300px]" : "lg:col-span-4 min-h-[320px]"}
              />
            ))}
          </div>
        </div>
      </section>

      <section className="bg-vw-paper py-24">
        <div className="mx-auto grid max-w-site items-center gap-10 px-6 lg:grid-cols-12 lg:gap-14">
          <div className="relative pb-3 pr-3 lg:col-span-6">
            <div className="relative">
              <span
                aria-hidden="true"
                className="absolute -bottom-3 -right-3 hidden h-full w-full border border-vw-red/35 lg:block"
              />
              <div className="relative aspect-[16/9] overflow-hidden bg-white">
                <Image
                  src="/images/who-we-are-vezewire.png"
                  alt="Custom wire harness manufacturing at VezeWire for drone, aerospace and industrial cable assembly solutions"
                  fill
                  className="object-contain object-center"
                  sizes="(max-width:1024px) 100vw, 50vw"
                />
                <span aria-hidden="true" className="absolute left-3 top-3 z-10 h-4 w-4 border-l-2 border-t-2 border-vw-red" />
                <span aria-hidden="true" className="absolute right-3 top-3 z-10 h-4 w-4 border-r-2 border-t-2 border-vw-red" />
                <span aria-hidden="true" className="absolute bottom-3 left-3 z-10 h-4 w-4 border-b-2 border-l-2 border-vw-red" />
                <span aria-hidden="true" className="absolute bottom-3 right-3 z-10 h-4 w-4 border-b-2 border-r-2 border-vw-red" />
              </div>
            </div>
          </div>

          <div className="flex flex-col justify-center lg:col-span-6">
            <SectionHeader eyebrow={home.whoWeAre.eyebrow} heading={home.whoWeAre.heading} />
            <p className="mt-6 max-w-2xl text-base leading-8 text-vw-muted">
              Looking for a reliable{" "}
              <Link
                href="/"
                className="font-semibold text-vw-ink underline decoration-vw-red decoration-2 underline-offset-[5px] transition hover:text-vw-red"
              >
                cable harness manufacturer
              </Link>{" "}
              or custom wire harness assembly solutions in Bengaluru? At VezeWire, we are dedicated to providing innovative electrical solutions to meet the demands of the modern world. As a leading supplier to major OEMs globally, our extensive inventory incorporates the latest technologies in the electrical supply industry. Contact us today to learn more about our{" "}
              <Link
                href="/wire-harness-assembly"
                className="font-semibold text-vw-ink underline decoration-vw-red decoration-2 underline-offset-[5px] transition hover:text-vw-red"
              >
                wire harness manufacturers
              </Link>{" "}
              services.
            </p>
            <Link
              href={home.whoWeAre.cta.href}
              className="mt-8 inline-flex w-fit items-center gap-3 bg-vw-red px-5 py-3 font-display text-[13px] font-semibold uppercase tracking-[0.16em] text-white transition hover:bg-vw-red-dark"
            >
              {home.whoWeAre.cta.label}
              <svg aria-hidden="true" viewBox="0 0 12 12" className="h-3 w-3" fill="none">
                <path d="M2 6h8M7 3l3 3-3 3" stroke="currentColor" strokeWidth="1.4" />
              </svg>
            </Link>
          </div>
        </div>
      </section>

      <section className="relative overflow-hidden bg-vw-black py-24 text-white">
        <div className="technical-grid-dark pointer-events-none absolute inset-0 opacity-20" />
        <div className="relative mx-auto grid max-w-site items-stretch gap-px px-6 lg:grid-cols-2">
          <article className="relative flex flex-col overflow-hidden border border-white/10 bg-white/[0.03] p-8 lg:p-12">
            <span aria-hidden="true" className="pointer-events-none absolute -right-2 -top-6 font-display text-[7rem] font-semibold leading-none text-white/[0.06] lg:text-[9rem]">
              01
            </span>
            <span aria-hidden="true" className="mb-8 block h-px w-12 bg-vw-red" />
            <h4 className="relative font-display text-3xl font-semibold tracking-tight lg:text-4xl">{home.vision.heading}</h4>
            {home.vision.paragraphs.map((paragraph, index) => (
              <p
                key={paragraph.slice(0, 40)}
                className={`relative mt-5 leading-8 ${index === 0 ? "text-lg text-white/85" : "text-base text-white/65"}`}
              >
                {paragraph}
              </p>
            ))}
          </article>
          <article className="relative flex flex-col overflow-hidden border border-white/10 border-l-vw-red/70 bg-white/[0.03] p-8 lg:p-12">
            <span aria-hidden="true" className="pointer-events-none absolute -right-2 -top-6 font-display text-[7rem] font-semibold leading-none text-white/[0.06] lg:text-[9rem]">
              02
            </span>
            <span aria-hidden="true" className="mb-8 block h-px w-12 bg-vw-red" />
            <h4 className="relative font-display text-3xl font-semibold tracking-tight lg:text-4xl">{home.mission.heading}</h4>
            {home.mission.paragraphs.map((paragraph) => (
              <p key={paragraph.slice(0, 40)} className="relative mt-5 flex-1 text-base leading-8 text-white/75">
                {paragraph}
              </p>
            ))}
          </article>
        </div>
      </section>

      <section className="py-24">
        <div className="mx-auto max-w-site px-6">
          <SectionHeader heading={home.whyUs.heading} />
          <ol className="mt-12 divide-y divide-vw-line border-y border-vw-line">
            {home.whyUs.items.map((item, index) => (
              <li
                key={item.title}
                className="group grid gap-4 py-10 sm:gap-8 lg:grid-cols-[7.5rem_1fr] lg:items-start lg:gap-12 lg:py-12"
              >
                <span
                  aria-hidden="true"
                  className="font-display text-5xl font-semibold leading-none tracking-tight text-vw-red sm:text-6xl"
                >
                  {String(index + 1).padStart(2, "0")}
                </span>
                <div className="relative lg:border-l lg:border-vw-line lg:pl-10 lg:transition-colors lg:group-hover:border-vw-red">
                  <h4 className="font-display text-2xl font-semibold tracking-tight sm:text-3xl">{item.title}</h4>
                  <p className="mt-4 max-w-3xl text-base leading-8 text-vw-muted">{item.body}</p>
                </div>
              </li>
            ))}
          </ol>
        </div>
      </section>

      <section className="overflow-hidden bg-vw-paper py-24">
        <div className="mx-auto grid max-w-site items-center gap-12 px-6 lg:grid-cols-2">
          <div>
            <SectionHeader
              eyebrow="Manufacturing"
              heading="ISO Certified Manufacturer of Custom Wire & Cable Harnesses"
            />
            <p className="mt-6 text-base leading-8 text-vw-muted">{productsPage.seoLead}</p>
            <div className="mt-8 grid grid-cols-2 gap-4">
              <div className="flex items-center justify-center bg-vw-black p-4">
                <Image
                  src="/images/logo.png"
                  alt="An ISO 13485:2016 Certified Company"
                  width={280}
                  height={120}
                  className="h-16 w-auto object-contain"
                />
              </div>
              <div className="flex items-center justify-center bg-white p-4">
                <Image
                  src="/images/iso-9001-2015-certified-company-vezewire.jpg"
                  alt="ISO 9001 2015 certified company vezewire"
                  width={280}
                  height={120}
                  className="h-16 w-auto object-contain"
                />
              </div>
            </div>
          </div>
          <div className="relative min-h-[380px]">
            <Image
              src="/images/wire-harness-crimping-machine-vezewire.png"
              alt="Wire harness crimping machine at VezeWire"
              fill
              className="object-cover"
              sizes="(max-width:1024px) 100vw, 50vw"
            />
          </div>
        </div>
      </section>

      <section className="relative overflow-hidden bg-vw-black py-24 text-white">
        <div className="technical-grid-dark pointer-events-none absolute inset-0 opacity-25" />
        <div className="relative mx-auto max-w-site px-6">
          <SectionHeader heading={home.productsHeading} light />
          <div className="mt-12 grid grid-cols-2 gap-3 sm:gap-4 lg:grid-cols-12 lg:grid-rows-3">
            {recentProducts.map((product, index) => (
              <ProductCard
                key={product.image}
                title={product.title}
                image={product.image}
                alt={product.alt}
                href="/wire-harness-assembly"
                index={index}
                featured={index === 0}
                variant="specimen"
                className={index === 0 ? "col-span-2 lg:col-span-6 lg:row-span-3" : "lg:col-span-3"}
              />
            ))}
          </div>
        </div>
      </section>

      <CTASection heading={home.midCta.heading} cta={home.midCta.cta} />
    </>
  );
}
