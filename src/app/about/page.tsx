import type { Metadata } from "next";
import { About } from "@/components/carbon/about";
import { carbonViewport } from "@/components/carbon/viewport";
import { StructuredData } from "@/components/seo/structured-data";
import { portfolioPerson } from "@/data/portfolio";
import { publicPageMetadata, siteStructuredData } from "@/lib/seo";

export const metadata: Metadata = publicPageMetadata({
  title: `About ${portfolioPerson.name}`,
  description: `${portfolioPerson.name}, ${portfolioPerson.title}: experience, education and skills.`,
  path: "/about",
});

export const viewport = carbonViewport;

export default function AboutPage() {
  return (
    <>
      <StructuredData data={siteStructuredData()} id="fawxzzy-site-structured-data" />
      <About />
    </>
  );
}
