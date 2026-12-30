import type { Metadata } from "next";
import { productIdentity } from "@/config/product";
import { assertSiteRootPath } from "@/lib/site-path";
import { isLiveApp, type CatalogApp } from "@/data/apps";

const defaultSocialImage = productIdentity.linkPreview;

export const publicIndexableRoutes = [
  "/",
  productIdentity.appsPath,
  "/about",
  "/privacy",
  "/terms",
  "/legal/mazer/privacy",
  "/legal/mazer/terms",
] as const;

/** The public-origin URL of a fixed site path (see `assertSiteRootPath`: no "//host" path). */
export function absolutePublicUrl(path: string) {
  assertSiteRootPath(path);
  return new URL(path, productIdentity.canonicalOrigin).href;
}

type PublicPageMetadataInput = {
  description: string;
  image?: {
    alt: string;
    url: string;
  };
  path: string;
  title: string;
};

export function publicPageMetadata({
  description,
  image,
  path,
  title,
}: PublicPageMetadataInput): Metadata {
  const socialTitle =
    title === productIdentity.publicName
      ? productIdentity.publicName
      : `${title} | ${productIdentity.publicName}`;
  const socialImage = image ?? defaultSocialImage;

  return {
    title,
    description,
    alternates: { canonical: path },
    openGraph: {
      title: socialTitle,
      description,
      images: [socialImage],
      siteName: productIdentity.publicName,
      type: "website",
      url: path,
    },
    twitter: {
      card: "summary_large_image",
      title: socialTitle,
      description,
      images: [socialImage.url],
    },
  };
}

export function siteStructuredData() {
  const organizationId = `${productIdentity.canonicalOrigin}/#organization`;

  return {
    "@context": "https://schema.org",
    "@graph": [
      {
        "@id": organizationId,
        "@type": "Organization",
        description: productIdentity.description,
        image: absolutePublicUrl(defaultSocialImage.url),
        logo: absolutePublicUrl("/app/icon-512.png"),
        name: productIdentity.publicName,
        url: productIdentity.canonicalOrigin,
      },
      {
        "@id": `${productIdentity.canonicalOrigin}/#website`,
        "@type": "WebSite",
        description: productIdentity.description,
        inLanguage: "en",
        name: productIdentity.publicName,
        publisher: { "@id": organizationId },
        url: productIdentity.canonicalOrigin,
      },
    ],
  };
}

type PersonStructuredDataInput = {
  description: string;
  jobTitle: string;
  name: string;
  sameAs: readonly string[];
};

// Person markup for the home page. Facts come only from `src/data/portfolio.ts`. It carries no
// email address: none is published on the public pages (owner decision 2026-12-29).
export function personStructuredData({
  description,
  jobTitle,
  name,
  sameAs,
}: PersonStructuredDataInput) {
  const homeUrl = absolutePublicUrl("/");

  return {
    "@context": "https://schema.org",
    "@graph": [
      {
        "@id": `${productIdentity.canonicalOrigin}/#person`,
        "@type": "Person",
        description,
        jobTitle,
        name,
        sameAs: [...sameAs],
        url: homeUrl,
      },
      {
        "@id": `${homeUrl}#profile`,
        "@type": "ProfilePage",
        mainEntity: { "@id": `${productIdentity.canonicalOrigin}/#person` },
        name: `${name}, ${jobTitle}`,
        url: homeUrl,
      },
    ],
  };
}

// Only live apps are described as software applications; a coming-soon app is not advertised to
// search engines until it is deployed.
export function catalogAppsStructuredData(allApps: CatalogApp[]) {
  const catalog = allApps.filter(isLiveApp);
  const catalogUrl = absolutePublicUrl(productIdentity.appsPath);

  return {
    "@context": "https://schema.org",
    "@graph": [
      {
        "@id": `${catalogUrl}#app-list`,
        "@type": "ItemList",
        itemListElement: catalog.map((app, index) => ({
            "@type": "ListItem",
            item: app.origin.current,
            name: app.name,
            position: index + 1,
        })),
      },
      ...catalog.map((app) => ({
        "@id": `${app.origin.current}/#application`,
        "@type": "SoftwareApplication",
        applicationCategory: app.category,
        description: app.description,
        featureList: app.detail.stories.map(({ title }) => title),
        image: absolutePublicUrl(app.display.icon.src),
        mainEntityOfPage: catalogUrl,
        name: app.name,
        operatingSystem: "Web browser",
        publisher: { "@id": `${productIdentity.canonicalOrigin}/#organization` },
        sameAs: app.origin.current,
        url: app.origin.current,
      })),
    ],
  };
}
