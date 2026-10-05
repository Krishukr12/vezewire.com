import Image from "next/image";

type Props = {
  eyebrow?: string;
  heading: string;
  image?: string;
  alt?: string;
  children?: React.ReactNode;
};

export function PageHero({ eyebrow, heading, image, alt, children }: Props) {
  return (
    <section className="relative isolate overflow-hidden bg-vw-black pt-36 text-white">
      {image ? (
        <Image src={image} alt={alt || ""} fill className="object-cover opacity-35" sizes="100vw" priority />
      ) : null}
      <div className="absolute inset-0 bg-gradient-to-b from-black/70 via-black/60 to-vw-black" />
      <div className="relative mx-auto max-w-site px-6 pb-16 pt-10">
        {eyebrow ? (
          <p className="font-mono text-[11px] uppercase tracking-[0.28em] text-vw-red-soft">{eyebrow}</p>
        ) : null}
        <h1 className="mt-4 max-w-4xl font-display text-4xl font-semibold leading-tight tracking-tight sm:text-6xl">
          {heading}
        </h1>
        {children ? <div className="mt-6 max-w-3xl text-lg text-white/80">{children}</div> : null}
      </div>
    </section>
  );
}
