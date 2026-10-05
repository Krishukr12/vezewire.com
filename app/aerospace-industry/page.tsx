import type { Metadata } from "next";
import { IndustryPage } from "@/components/IndustryPage";
import { industryPages } from "@/lib/pages";

export const metadata: Metadata = {
  title: industryPages.aerospace.title,
  description: industryPages.aerospace.description,
  alternates: { canonical: "/aerospace-industry" },
};

export default function Page() {
  return <IndustryPage pageKey="aerospace" />;
}
