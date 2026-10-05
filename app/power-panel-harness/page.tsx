import type { Metadata } from "next";
import { IndustryPage } from "@/components/IndustryPage";
import { industryPages } from "@/lib/pages";

export const metadata: Metadata = {
  title: industryPages.power.title,
  description: industryPages.power.description,
  alternates: { canonical: "/power-panel-harness" },
};

export default function Page() {
  return <IndustryPage pageKey="power" />;
}
