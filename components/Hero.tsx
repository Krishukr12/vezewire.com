import { phones } from "@/lib/site";
import { home } from "@/lib/content";
import { ButtonLink } from "./ButtonLink";
import { HeroSpecimen } from "./HeroSpecimen";

const location = "Based in Bangalore";

export function Hero() {
  return (
    <section className="relative isolate overflow-hidden bg-vw-black text-white lg:min-h-[100svh]">
      <div className="technical-grid-dark pointer-events-none absolute inset-0 opacity-35" />
      <div className="pointer-events-none absolute inset-0 bg-[radial-gradient(ellipse_at_78%_38%,rgba(247,35,51,0.16),transparent_44%)]" />

      <p
        aria-hidden="true"
        className="hero-watermark pointer-events-none absolute -left-6 top-[28%] hidden font-display font-semibold uppercase text-white/[0.035] lg:block"
      >
        VEZEWIRE
      </p>

      <svg
        aria-hidden="true"
        className="pointer-events-none absolute inset-0 hidden h-full w-full lg:block"
        viewBox="0 0 1440 900"
        fill="none"
      >
        <path
          d="M-40 210 C 220 210, 280 430, 520 430 S 760 250, 980 310"
          stroke="rgba(247,35,51,0.22)"
          strokeWidth="1.25"
        />
        <path
          d="M-20 268 C 250 268, 310 488, 560 500 S 820 360, 1100 400"
          stroke="rgba(255,255,255,0.1)"
          strokeWidth="1"
        />
      </svg>

      <div className="relative flex flex-col lg:min-h-[100svh]">
        <div className="mx-auto grid w-full max-w-[96rem] flex-1 items-center gap-10 px-5 pb-8 pt-32 sm:px-8 lg:grid-cols-2 lg:gap-12 lg:px-16 lg:pb-6 lg:pt-28 xl:px-20">
          <div className="relative z-10">
            <h1 className="font-display text-[clamp(2.5rem,5.4vw,5.2rem)] font-semibold leading-[0.9] tracking-[-0.035em]">
              <span className="block whitespace-nowrap">Custom Cable Assembly</span>
              <span className="mt-[0.04em] block whitespace-nowrap">& Wire Harness</span>
              <span className="mt-[0.04em] block whitespace-nowrap">Solutions</span>
              <span className="mt-6 block font-mono text-[11px] font-medium uppercase tracking-[0.34em] text-vw-red sm:text-xs">
                {location}
              </span>
            </h1>
            <span className="mt-6 block h-px w-20 bg-vw-red" />
          </div>

          <div className="relative z-20 w-full">
            <HeroSpecimen />
          </div>
        </div>

        <div className="relative z-10 border-t border-white/10 bg-black/75 backdrop-blur-sm">
          <div className="mx-auto flex w-full max-w-[96rem] flex-col gap-5 px-5 py-5 sm:px-8 lg:flex-row lg:items-center lg:justify-between lg:gap-10 lg:px-16 lg:py-4 xl:px-20">
            <p className="max-w-xl border-l-2 border-vw-red pl-4 text-base leading-7 text-white/80 sm:text-lg">
              {home.hero.supporting}
            </p>
            <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:gap-8">
              <p className="flex flex-wrap items-center font-mono text-[10px] uppercase tracking-[0.18em] text-white/45">
                {phones.map((phone, index) => (
                  <span key={phone.href} className="flex items-center">
                    {index > 0 ? <span className="mx-3 h-3 w-px bg-white/15" aria-hidden="true" /> : null}
                    <a href={phone.href} className="transition hover:text-white">
                      {phone.label}
                    </a>
                  </span>
                ))}
              </p>
              <div className="flex flex-wrap gap-3">
                <ButtonLink
                  href={home.hero.primaryCta.href}
                  variant="primary"
                  className="!rounded-none px-5 py-2.5 font-display text-[13px] font-semibold uppercase tracking-[0.16em]"
                >
                  {home.hero.primaryCta.label}
                </ButtonLink>
                <ButtonLink
                  href={home.hero.secondaryCta.href}
                  variant="secondary"
                  className="!rounded-none px-5 py-2.5 font-display text-[13px] font-semibold uppercase tracking-[0.16em]"
                >
                  {home.hero.secondaryCta.label}
                </ButtonLink>
              </div>
            </div>
          </div>
        </div>
      </div>
    </section>
  );
}
