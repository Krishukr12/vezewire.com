import type { Metadata } from "next";
import { IndustryPage } from "@/components/IndustryPage";
import { industryPages } from "@/lib/pages";

export const metadata: Metadata = {
  title: industryPages.medical.title,
  description: industryPages.medical.description,
  alternates: { canonical: "/medical-wiring-harness" },
};

export default function Page() {
  return <IndustryPage pageKey="medical" />;
}
