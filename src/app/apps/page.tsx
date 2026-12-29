import type { Metadata } from "next";
import { CatalogExperience } from "@/components/catalog/catalog-experience";
import { StructuredData } from "@/components/seo/structured-data";
import { RenderFaultProbe } from "@/components/system/render-fault-probe";
import { productIdentity } from "@/config/product";
import { apps } from "@/data/apps";
import { catalogAppsStructuredData, publicPageMetadata, siteStructuredData } from "@/lib/seo";

export const metadata: Metadata = publicPageMetadata({
  title: "Apps",
  description:
    "Install or open Fitness and Mazer from one simple Fawxzzy apps page. Fawxzzy Finance is coming soon.",
  path: productIdentity.appsPath,
});

export default function AppsPage() {
  return (
    <>
      <StructuredData data={siteStructuredData()} id="fawxzzy-site-structured-data" />
      <StructuredData
        data={catalogAppsStructuredData(apps)}
        id="fawxzzy-app-catalog-structured-data"
      />
      <CatalogExperience />
      <RenderFaultProbe kind="route" />
    </>
  );
}
