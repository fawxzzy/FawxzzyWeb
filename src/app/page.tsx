import type { Metadata } from "next";
import { Home } from "@/components/carbon/home";
import { carbonViewport } from "@/components/carbon/viewport";
import { StructuredData } from "@/components/seo/structured-data";
import {
  portfolioContact,
  portfolioDescription,
  portfolioPerson,
} from "@/data/portfolio";
import { personStructuredData, publicPageMetadata, siteStructuredData } from "@/lib/seo";

const metadataBase = publicPageMetadata({
  title: `${portfolioPerson.name}, ${portfolioPerson.title}`,
  description: portfolioDescription,
  path: "/",
});

export const metadata: Metadata = {
  ...metadataBase,
  // The site home is the owner's own page: keep the owner's name as the full document title.
  title: { absolute: `${portfolioPerson.name} | ${portfolioPerson.title}` },
};

export const viewport = carbonViewport;

export default function HomePage() {
  return (
    <>
      <StructuredData data={siteStructuredData()} id="fawxzzy-site-structured-data" />
      <StructuredData
        data={personStructuredData({
          description: portfolioDescription,
          jobTitle: portfolioPerson.title,
          name: portfolioPerson.name,
          sameAs: [portfolioContact.linkedin.href, portfolioContact.github.href],
        })}
        id="fawxzzy-person-structured-data"
      />
      <Home />
    </>
  );
}
