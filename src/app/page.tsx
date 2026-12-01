import type { Metadata } from "next";
import { PortfolioExperience } from "@/components/portfolio/portfolio-experience";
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
  // The portfolio is the site home: keep the owner's name as the full document title.
  title: { absolute: `${portfolioPerson.name} | ${portfolioPerson.title}` },
};

export default function HomePage() {
  return (
    <>
      <StructuredData data={siteStructuredData()} id="fawxzzy-site-structured-data" />
      <StructuredData
        data={personStructuredData({
          description: portfolioDescription,
          email: portfolioContact.email,
          jobTitle: portfolioPerson.title,
          name: portfolioPerson.name,
          sameAs: [portfolioContact.linkedin.href, portfolioContact.github.href],
        })}
        id="fawxzzy-person-structured-data"
      />
      <PortfolioExperience />
    </>
  );
}
