import Link from "next/link";

type Props = {
  heading: string;
  cta: { href: string; label: string };
  children?: React.ReactNode;
};

export function CTASection({ heading, cta, children }: Props) {
  return (
    <section className="relative overflow-hidden border-t border-white/10 bg-vw-black text-white">
      <span aria-hidden="true" className="absolute inset-x-0 top-0 h-px bg-vw-red" />
      <div className="technical-grid-dark pointer-events-none absolute inset-0 opacity-20" />
      <div className="relative mx-auto flex max-w-site flex-col items-start justify-between gap-10 px-6 py-16 lg:flex-row lg:items-center lg:gap-16 lg:py-20">
        <div className="max-w-3xl">
          <p className="font-mono text-[11px] uppercase tracking-[0.28em] text-vw-red">Enquire</p>
          <h2 className="mt-4 font-display text-3xl font-semibold leading-tight tracking-tight sm:text-5xl">
            {heading}
          </h2>
          {children}
        </div>
        <Link
          href={cta.href}
          className="inline-flex shrink-0 items-center gap-3 bg-vw-red px-8 py-4 font-display text-[15px] font-semibold uppercase tracking-[0.16em] text-white transition hover:bg-vw-red-dark"
        >
          {cta.label}
          <svg aria-hidden="true" viewBox="0 0 12 12" className="h-3.5 w-3.5" fill="none">
            <path d="M2 6h8M7 3l3 3-3 3" stroke="currentColor" strokeWidth="1.4" />
          </svg>
        </Link>
      </div>
    </section>
  );
}
