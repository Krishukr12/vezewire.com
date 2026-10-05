import Link from "next/link";

type Props = {
  href: string;
  children: React.ReactNode;
  variant?: "primary" | "secondary" | "ghost" | "light";
  className?: string;
};

export function ButtonLink({ href, children, variant = "primary", className = "" }: Props) {
  const styles = {
    primary:
      "bg-vw-red text-white hover:bg-vw-red-dark border border-vw-red",
    secondary:
      "bg-transparent text-white border border-white/80 hover:bg-white hover:text-vw-ink",
    ghost:
      "bg-transparent text-vw-ink border border-vw-ink hover:bg-vw-ink hover:text-white",
    light:
      "bg-white text-vw-ink border border-white hover:bg-vw-red hover:text-white hover:border-vw-red",
  }[variant];

  return (
    <Link
      href={href}
      className={`inline-flex items-center justify-center rounded-full px-7 py-3 text-sm font-semibold tracking-wide transition-colors duration-200 ${styles} ${className}`}
    >
      {children}
    </Link>
  );
}
