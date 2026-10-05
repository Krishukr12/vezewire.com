import type { Metadata } from "next";
import { IndustryPage } from "@/components/IndustryPage";
import { industryPages } from "@/lib/pages";

export const metadata: Metadata = {
  title: industryPages.drone.title,
  description: industryPages.drone.description,
  alternates: { canonical: "/drone-wiring-harness" },
};

export default function Page() {
  return <IndustryPage pageKey="drone" />;
}
