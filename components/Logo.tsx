import Image from "next/image";
import Link from "next/link";
import { site } from "@/lib/site";

type Props = {
  className?: string;
  priority?: boolean;
};

export function Logo({ className = "h-12 w-auto sm:h-[3.35rem]", priority = false }: Props) {
  return (
    <Link href="/" className="relative z-10 inline-flex shrink-0 items-center" aria-label="Veze Wire">
      <Image
        src={site.logo}
        alt="Veze Wire"
        width={400}
        height={148}
        priority={priority}
        className={`object-contain object-left ${className}`}
      />
    </Link>
  );
}
