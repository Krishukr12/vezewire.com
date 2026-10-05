import Image from "next/image";
import Link from "next/link";

type Props = {
  href: string;
  title: string;
  image: string;
  alt: string;
  index?: number;
  className?: string;
};

export function IndustryCard({ href, title, image, alt, index, className = "" }: Props) {
  return (
    <Link
      href={href}
      className={`group relative block min-h-[280px] overflow-hidden bg-vw-black lg:min-h-[300px] ${className}`}
    >
      <Image
        src={image}
        alt={alt}
        fill
        className="img-zoom object-cover"
        sizes="(max-width: 768px) 100vw, (max-width: 1024px) 50vw, 33vw"
      />
      <div className="absolute inset-0 bg-gradient-to-t from-black/90 via-black/35 to-black/10 transition group-hover:from-black/95" />

      <span aria-hidden="true" className="absolute left-3 top-3 z-10 h-3 w-3 border-l border-t border-vw-red" />
      <span aria-hidden="true" className="absolute right-3 top-3 z-10 h-3 w-3 border-r border-t border-vw-red" />
      <span aria-hidden="true" className="absolute bottom-3 left-3 z-10 h-3 w-3 border-b border-l border-vw-red" />
      <span aria-hidden="true" className="absolute bottom-3 right-3 z-10 h-3 w-3 border-b border-r border-vw-red" />

      <div className="absolute inset-x-0 bottom-0 z-10 p-5 sm:p-6">
        {typeof index === "number" ? (
          <span aria-hidden="true" className="mb-3 block font-mono text-[10px] uppercase tracking-[0.22em] text-vw-red">
            {String(index + 1).padStart(2, "0")}
          </span>
        ) : null}
        <span className="mb-3 block h-px w-10 bg-vw-red transition-all duration-300 group-hover:w-16" />
        <h3 className="font-display text-2xl font-semibold tracking-wide text-white">{title}</h3>
        <p className="mt-2 text-sm text-white/75">View solutions</p>
      </div>
    </Link>
  );
}
