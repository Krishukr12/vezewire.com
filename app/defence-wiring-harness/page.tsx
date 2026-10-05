import type { Metadata } from "next";
import { IndustryPage } from "@/components/IndustryPage";
import { industryPages } from "@/lib/pages";

export const metadata: Metadata = {
  title: industryPages.defence.title,
  description: industryPages.defence.description,
  alternates: { canonical: "/defence-wiring-harness" },
};

export default function Page() {
  return <IndustryPage pageKey="defence" />;
}
