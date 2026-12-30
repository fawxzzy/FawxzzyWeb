import { AmbientBrandBackground } from "@/components/ambient/ambient-brand-background";
import { AppCatalogEntry } from "@/components/catalog/app-catalog-entry";
import { SiteFooter } from "@/components/site/site-footer";
import { SiteNav } from "@/components/site/site-nav";
import { apps } from "@/data/apps";

// `/apps` is the three apps and nothing else: no install-steps panel, no itch.io games row and no
// developer-tool card (owner 2026-12-30). The card look is chosen by `data-card-design` on the launcher.
export function CatalogExperience({ cardDesign = "a" }: { cardDesign?: "a" | "b" | "c" }) {
  return (
    <main
      className="catalog-page app-theme-fawxzzy"
      id="main-content"
    >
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
        <SiteNav current="apps" />

        <header className="catalog-storehead">
          <p className="eyebrow">Fawxzzy</p>
          <h1 id="apps-title">Apps</h1>
          <p>
            Focused software for training, play, and everyday money. Open an app in your
            browser, then add it to your home screen.
          </p>
        </header>

        <section
          aria-labelledby="apps-title"
          className="catalog-launcher"
          data-card-design={cardDesign}
          id="catalog"
        >
          {apps.map((app) => (
            <AppCatalogEntry
              accent={app.accent}
              availability={app.availability}
              category={app.category}
              description={app.description}
              iconSrc={app.display.icon.src}
              key={app.slug}
              name={app.name}
              origin={app.origin.current}
              slug={app.slug}
              status={app.status}
              tagline={app.tagline}
            />
          ))}
        </section>

        <SiteFooter />
      </div>
    </main>
  );
}
