import type { Metadata } from "next";
import Image from "next/image";
import Link from "next/link";
import { PageHero } from "@/components/PageHero";
import { blogPosts } from "@/lib/blogs";
import { blogsIndex } from "@/lib/pages";

export const metadata: Metadata = {
  title: "Wire Harness Blogs | Cable Assembly Insights – VezeWire",
  description: blogsIndex.description,
  alternates: { canonical: "/blogs-1" },
};

export default function BlogsPage() {
  return (
    <>
      <PageHero heading={blogsIndex.heading}>
        <p>{blogsIndex.supporting}</p>
      </PageHero>
      <section className="py-20">
        <div className="mx-auto max-w-site px-6">
          <div className="mb-10 flex flex-wrap gap-2">
            {blogsIndex.categories.map((category) => (
              <span key={category} className="border border-vw-line px-3 py-1 text-xs uppercase tracking-wide text-vw-muted">
                {category}
              </span>
            ))}
          </div>
          <div className="grid gap-8 lg:grid-cols-3">
            {blogPosts.map((post) => (
              <Link
                key={post.slug}
                href={`/blogs-1/f/${post.slug}`}
                className="group overflow-hidden border border-vw-line bg-white hover:border-vw-red/40 hover:shadow-card"
              >
                <div className="relative aspect-[16/10] overflow-hidden bg-vw-paper">
                  <Image src={post.image} alt={post.imageAlt} fill className="img-zoom object-cover" sizes="(max-width:1024px) 100vw, 33vw" />
                </div>
                <div className="p-6">
                  <p className="font-mono text-[11px] uppercase tracking-[0.2em] text-vw-red">{post.category}</p>
                  <h2 className="mt-3 font-display text-2xl font-semibold leading-snug">{post.title}</h2>
                  <p className="mt-3 text-sm leading-6 text-vw-muted">{post.summary}</p>
                  <p className="mt-4 text-xs text-vw-muted">
                    {new Date(post.date).toLocaleDateString("en-GB", { day: "2-digit", month: "short", year: "numeric" })}
                  </p>
                </div>
              </Link>
            ))}
          </div>
          <form action="mailto:sales@vezewire.com" className="mt-16 border border-vw-line bg-vw-paper p-8">
            <h2 className="font-display text-2xl font-semibold">{blogsIndex.signupHeading}</h2>
            <p className="mt-2 text-vw-muted">{blogsIndex.signupBody}</p>
            <div className="mt-5 flex flex-col gap-3 sm:flex-row">
              <input
                type="email"
                required
                name="email"
                placeholder="Email"
                className="flex-1 border border-vw-line bg-white px-4 py-3"
              />
              <button type="submit" className="rounded-full bg-vw-red px-6 py-3 text-sm font-semibold text-white">
                {blogsIndex.signupCta}
              </button>
            </div>
          </form>
        </div>
      </section>
    </>
  );
}
