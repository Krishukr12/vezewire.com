import type { Metadata } from "next";
import { IndustryPage } from "@/components/IndustryPage";
import { industryPages } from "@/lib/pages";

export const metadata: Metadata = {
  title: industryPages.solar.title,
  description: industryPages.solar.description,
  alternates: { canonical: "/solar-panel-wire-harness" },
};

export default function Page() {
  return <IndustryPage pageKey="solar" />;
}
