import type { Metadata } from "next";
import { AboutExperience } from "@/components/portfolio/about-experience";
import { StructuredData } from "@/components/seo/structured-data";
import { portfolioPerson } from "@/data/portfolio";
import { publicPageMetadata, siteStructuredData } from "@/lib/seo";

export const metadata: Metadata = publicPageMetadata({
  title: `About ${portfolioPerson.name}`,
  description: `${portfolioPerson.name}, ${portfolioPerson.title}: experience, education and skills.`,
  path: "/about",
});

export default function AboutPage() {
  return (
    <>
      <StructuredData data={siteStructuredData()} id="fawxzzy-site-structured-data" />
      <AboutExperience />
    </>
  );
}
