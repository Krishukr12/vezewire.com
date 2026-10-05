import Image from "next/image";
import Link from "next/link";

type Props = {
  title: string;
  image: string;
  alt: string;
  href?: string;
  index?: number;
  featured?: boolean;
  variant?: "default" | "specimen";
  className?: string;
};

function CornerMarks() {
  return (
    <>
      <span aria-hidden="true" className="absolute left-2 top-2 z-10 h-3 w-3 border-l border-t border-vw-red" />
      <span aria-hidden="true" className="absolute right-2 top-2 z-10 h-3 w-3 border-r border-t border-vw-red" />
      <span aria-hidden="true" className="absolute bottom-2 left-2 z-10 h-3 w-3 border-b border-l border-vw-red" />
      <span aria-hidden="true" className="absolute bottom-2 right-2 z-10 h-3 w-3 border-b border-r border-vw-red" />
    </>
  );
}

export function ProductCard({
  title,
  image,
  alt,
  href,
  index,
  featured = false,
  variant = "default",
  className = "",
}: Props) {
  const specimen = variant === "specimen";
  const inner = specimen ? (
    <>
      <div
        className={`relative overflow-hidden bg-[#ececec] ${
          featured ? "min-h-[260px] flex-1 sm:min-h-[320px] lg:min-h-0" : "aspect-[4/3]"
        }`}
      >
        <Image
          src={image}
          alt={alt}
          fill
          className={`img-zoom ${featured ? "object-contain p-6" : "object-cover"}`}
          sizes={
            featured
              ? "(max-width: 1024px) 100vw, 50vw"
              : "(max-width: 640px) 50vw, (max-width: 1024px) 50vw, 25vw"
          }
        />
        <CornerMarks />
      </div>
      <div className="flex shrink-0 items-start gap-3 border-t border-white/10 px-4 py-4">
        {typeof index === "number" ? (
          <span aria-hidden="true" className="mt-1 font-mono text-[10px] uppercase tracking-[0.18em] text-vw-red">
            {String(index + 1).padStart(2, "0")}
          </span>
        ) : null}
        <h3
          className={`font-display font-semibold leading-snug text-white ${
            featured ? "text-xl line-clamp-3 sm:text-2xl" : "text-[15px] line-clamp-2 sm:text-base"
          }`}
        >
          {title}
        </h3>
      </div>
    </>
  ) : (
    <>
      <div className="relative aspect-[4/3] overflow-hidden bg-vw-paper">
        <Image src={image} alt={alt} fill className="img-zoom object-contain p-4" sizes="(max-width:768px) 100vw, 25vw" />
      </div>
      <div className="border-t border-vw-line px-4 py-4">
        <h3 className="font-display text-lg font-semibold leading-snug text-vw-ink">{title}</h3>
      </div>
    </>
  );

  const classNames = specimen
    ? `group flex h-full flex-col overflow-hidden border border-white/10 bg-vw-black transition duration-300 hover:border-vw-red/55 ${className}`
    : `group block overflow-hidden border border-vw-line bg-white shadow-sm transition duration-300 hover:-translate-y-1 hover:border-vw-red/40 hover:shadow-card ${className}`;

  if (href) {
    return (
      <Link href={href} className={classNames}>
        {inner}
      </Link>
    );
  }

  return <article className={classNames}>{inner}</article>;
}
