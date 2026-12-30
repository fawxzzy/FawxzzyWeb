import Image from "next/image";
import { AmbientBrandBackground } from "@/components/ambient/ambient-brand-background";
import { SiteFooter } from "@/components/site/site-footer";
import { SiteNav } from "@/components/site/site-nav";
import { StaticLink } from "@/components/site/static-link";
import { productIdentity } from "@/config/product";
import { portfolioBio, portfolioContact } from "@/data/portfolio";

// The site home (`/`): the owner's "Bio home" pick (2026-12-29). A short hello, the way to the
// apps, and two profile links. The resume lives on `/about`, the apps and games on `/apps`.
export function BioHome() {
  return (
    <main className="portfolio-page app-theme-fawxzzy" id="main-content">
      <AmbientBrandBackground
        intensity="soft"
        particleCount={8}
        palette={{
          base: "#070C0A",
          glow: "#7F977C",
          glowStrong: "#A4B5A3",
          wisp: "#5C725D",
          particle: "#CFD8D0",
          warm: "#1C2420",
        }}
      />

      <div className="shell-container">
        <SiteNav current="home" />

        <section aria-labelledby="bio-home-title" className="bio-home">
          <div className="bio-home__wolf">
            <Image
              alt=""
              aria-hidden="true"
              fetchPriority="high"
              height={800}
              loading="eager"
              src="/brand/fawxzzy-wolf.png"
              unoptimized
              width={800}
            />
          </div>

          <div className="bio-home__copy">
            <h1 id="bio-home-title">{portfolioBio.headline}</h1>
            <p className="bio-home__byline">{portfolioBio.byline}</p>
            {portfolioBio.lines.map((line) => (
              <p className="bio-home__text" key={line}>
                {line}
              </p>
            ))}

            <div className="bio-home__actions">
              <StaticLink
                className="catalog-button catalog-button--primary"
                href={productIdentity.appsPath}
              >
                See my apps
              </StaticLink>
              <ul aria-label="Profiles" className="bio-home__links">
                <li>
                  <StaticLink href={portfolioContact.linkedin.href}>
                    {portfolioContact.linkedin.label}
                    <span aria-hidden="true"> ↗</span>
                  </StaticLink>
                </li>
                <li>
                  <StaticLink href={portfolioContact.github.href}>
                    {portfolioContact.github.label}
                    <span aria-hidden="true"> ↗</span>
                  </StaticLink>
                </li>
              </ul>
            </div>
          </div>
        </section>

        <SiteFooter />
      </div>
    </main>
  );
}
