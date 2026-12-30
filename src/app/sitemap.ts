import type { MetadataRoute } from "next";
import { productIdentity } from "@/config/product";
import { apps } from "@/data/apps";
import { absolutePublicUrl } from "@/lib/seo";
import { legalCenter } from "@/config/legal";

export const dynamic = "force-static";

export default function sitemap(): MetadataRoute.Sitemap {
  return [
    {
      url: absolutePublicUrl("/"),
      changeFrequency: "monthly",
      priority: 1,
    },
    {
      url: absolutePublicUrl(productIdentity.appsPath),
      changeFrequency: "weekly",
      priority: 0.9,
      images: apps.flatMap((app) =>
        app.display.poster ? [absolutePublicUrl(app.display.poster.src)] : [],
      ),
    },
    {
      url: absolutePublicUrl("/about"),
      changeFrequency: "monthly",
      priority: 0.7,
    },
    ...Object.values(legalCenter.documents).map((document) => ({
      url: absolutePublicUrl(document.path),
      changeFrequency: "monthly" as const,
      priority: 0.5,
    })),
  ];
}
