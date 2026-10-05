import type { Metadata } from "next";
import { IndustryPage } from "@/components/IndustryPage";
import { industryPages } from "@/lib/pages";

export const metadata: Metadata = {
  title: industryPages.agriculture.title,
  description: industryPages.agriculture.description,
  alternates: { canonical: "/agriculture-wire-harness" },
};

export default function Page() {
  return <IndustryPage pageKey="agriculture" />;
}
