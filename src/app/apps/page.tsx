import type { Metadata } from "next";
import { Apps } from "@/components/carbon/apps";
import { carbonViewport } from "@/components/carbon/viewport";
import { StructuredData } from "@/components/seo/structured-data";
import { RenderFaultProbe } from "@/components/system/render-fault-probe";
import { productIdentity } from "@/config/product";
import { apps } from "@/data/apps";
import { catalogAppsStructuredData, publicPageMetadata, siteStructuredData } from "@/lib/seo";

export const metadata: Metadata = publicPageMetadata({
  title: "Apps",
  description:
    "Install or open Fawxzzy Fitness, Mazer, and Fawxzzy Finance from one simple Fawxzzy apps page.",
  path: productIdentity.appsPath,
});

export const viewport = carbonViewport;

export default function AppsPage() {
  return (
    <>
      <StructuredData data={siteStructuredData()} id="fawxzzy-site-structured-data" />
      <StructuredData
        data={catalogAppsStructuredData(apps)}
        id="fawxzzy-app-catalog-structured-data"
      />
      <Apps />
      <RenderFaultProbe kind="route" />
    </>
  );
}
