import type { MetadataRoute } from "next";
import { blogPosts } from "@/lib/blogs";
import { site } from "@/lib/site";

export default function sitemap(): MetadataRoute.Sitemap {
  const pages = [
    "",
    "/about-us",
    "/why-vezewire",
    "/contact-us",
    "/clients",
    "/industries-we-serve",
    "/wire-harness-assembly",
    "/crimping-assembly",
    "/drone-wiring-harness",
    "/aerospace-industry",
    "/defence-wiring-harness",
    "/medical-wiring-harness",
    "/power-panel-harness",
    "/solar-panel-wire-harness",
    "/agriculture-wire-harness",
    "/blogs-1",
  ];

  return [
    ...pages.map((path) => ({
      url: `${site.url}${path || "/"}`,
      changeFrequency: "weekly" as const,
      priority: path === "" ? 1 : 0.8,
    })),
    ...blogPosts.map((post) => ({
      url: `${site.url}/blogs-1/f/${post.slug}`,
      changeFrequency: "monthly" as const,
      priority: 0.6,
    })),
  ];
}
