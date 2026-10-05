import Link from "next/link";

export default function NotFound() {
  return (
    <section className="flex min-h-[70vh] items-center justify-center px-6 pt-32 text-center">
      <div>
        <p className="font-mono text-[11px] uppercase tracking-[0.28em] text-vw-red">404</p>
        <h1 className="mt-4 font-display text-5xl font-semibold">Page not found</h1>
        <p className="mt-4 text-vw-muted">The page you are looking for is not available.</p>
        <Link href="/" className="mt-8 inline-flex rounded-full bg-vw-red px-6 py-3 text-sm font-semibold text-white">
          Home
        </Link>
      </div>
    </section>
  );
}
