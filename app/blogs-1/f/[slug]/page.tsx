import type { Metadata } from "next";
import Image from "next/image";
import Link from "next/link";
import { notFound } from "next/navigation";
import { blogPosts, getBlog } from "@/lib/blogs";
import { blogsIndex } from "@/lib/pages";

type Props = { params: Promise<{ slug: string }> };

export function generateStaticParams() {
  return blogPosts.map((post) => ({ slug: post.slug }));
}

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const { slug } = await params;
  const post = getBlog(slug);
  if (!post) return {};
  return {
    title: post.title,
    description: post.summary,
    alternates: { canonical: `/blogs-1/f/${post.slug}` },
  };
}

export default async function BlogPostPage({ params }: Props) {
  const { slug } = await params;
  const post = getBlog(slug);
  if (!post) notFound();

  return (
    <article className="bg-white pt-36">
      <div className="mx-auto max-w-3xl px-6 pb-20">
        <p className="font-mono text-[11px] uppercase tracking-[0.22em] text-vw-red">{post.category}</p>
        <h1 className="mt-4 font-display text-4xl font-semibold leading-tight sm:text-5xl">{post.title}</h1>
        <p className="mt-4 text-sm text-vw-muted">
          {new Date(post.date).toLocaleDateString("en-GB", { day: "2-digit", month: "short", year: "numeric" })} | {post.category}
        </p>
        <div className="relative my-10 aspect-[16/9] overflow-hidden bg-vw-paper">
          <Image src={post.image} alt={post.imageAlt} fill className="object-cover" sizes="768px" />
        </div>
        {post.sections.map((section, index) => (
          <section key={`${post.slug}-${index}`} className="mt-8">
            {section.heading ? <h2 className="font-display text-2xl font-semibold">{section.heading}</h2> : null}
            {section.paragraphs?.map((p) => (
              <p key={p.slice(0, 48)} className="mt-4 leading-8 text-vw-muted">
                {p}
              </p>
            ))}
            {section.bullets ? (
              <ul className="mt-4 space-y-2 text-vw-muted">
                {section.bullets.map((item) => (
                  <li key={item}>— {item}</li>
                ))}
              </ul>
            ) : null}
          </section>
        ))}
        <p className="mt-12 text-sm text-vw-muted">Share this post:</p>
        <div className="mt-16 border-t border-vw-line pt-10">
          <h2 className="font-display text-2xl font-semibold">Recent Posts</h2>
          <ul className="mt-4 space-y-3">
            {blogPosts.slice(0, 3).map((item) => (
              <li key={item.slug}>
                <Link href={`/blogs-1/f/${item.slug}`} className="text-vw-red hover:underline">
                  {item.title}
                </Link>
              </li>
            ))}
          </ul>
          <h2 className="mt-10 font-display text-2xl font-semibold">Categories</h2>
          <p className="mt-3 text-sm text-vw-muted">{blogsIndex.categories.join(" · ")}</p>
        </div>
      </div>
    </article>
  );
}
