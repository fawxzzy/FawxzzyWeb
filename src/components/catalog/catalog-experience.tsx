import type { CSSProperties } from "react";
import { AmbientBrandBackground } from "@/components/ambient/ambient-brand-background";
import { AppCatalogEntry } from "@/components/catalog/app-catalog-entry";
import { SiteFooter } from "@/components/site/site-footer";
import { SiteNav } from "@/components/site/site-nav";
import { StaticLink } from "@/components/site/static-link";
import { apps, developerTool, games } from "@/data/apps";

export function CatalogExperience() {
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

        <section aria-labelledby="apps-title" className="catalog-launcher" id="catalog">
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

        <section
          aria-labelledby="install-apps-title"
          className="catalog-install surface-panel"
        >
          <div className="catalog-install__intro">
            <h2 id="install-apps-title">Add them to your home screen</h2>
            <p>
              Open Fitness, Mazer, or Finance first, then add it from your browser for quick
              access from your device.
            </p>
          </div>

          <ol className="catalog-install__steps">
            <li>
              <strong>iPhone or iPad</strong>
              <span>Tap Share, then Add to Home Screen.</span>
            </li>
            <li>
              <strong>Android</strong>
              <span>Open the browser menu, then tap Install app.</span>
            </li>
            <li>
              <strong>Windows or Mac</strong>
              <span>Use the install icon in the address bar or browser menu.</span>
            </li>
          </ol>
        </section>

        <section aria-labelledby="games-title" className="catalog-games" id="games">
          <div className="catalog-games__head">
            <h2 id="games-title">Games</h2>
            <p>Older games on itch.io</p>
          </div>
          <ul className="catalog-games__grid">
            {games.map((game) => (
              <li
                aria-labelledby={`game-${game.slug}`}
                className="catalog-game"
                data-catalog-game={game.slug}
                key={game.slug}
                style={
                  {
                    "--game-from": game.cover.from,
                    "--game-text": game.cover.text,
                    "--game-to": game.cover.to,
                  } as CSSProperties
                }
              >
                <div aria-hidden="true" className="catalog-game__cover">
                  {game.name}
                </div>
                <div className="catalog-game__body">
                  <h3 id={`game-${game.slug}`}>{game.name}</h3>
                  <p className="catalog-game__meta">{game.summary}</p>
                  <p>{game.description}</p>
                  <StaticLink className="catalog-game__link" href={game.href}>
                    Play on itch.io
                    <span aria-hidden="true"> ↗</span>
                    <span className="sr-only">: {game.name}</span>
                  </StaticLink>
                </div>
              </li>
            ))}
          </ul>
        </section>

        <section
          aria-labelledby="developer-tool-title"
          className="catalog-dev"
          data-catalog-developer-tool={developerTool.name.toLowerCase()}
        >
          <div className="catalog-dev__copy">
            <p className="catalog-dev__label">{developerTool.label}</p>
            <h2 id="developer-tool-title">{developerTool.name}</h2>
            <p>{developerTool.description}</p>
          </div>
          <StaticLink
            className="catalog-button catalog-button--secondary"
            href={developerTool.href}
          >
            {developerTool.linkLabel}
            <span aria-hidden="true"> ↗</span>
          </StaticLink>
        </section>

        <SiteFooter />
      </div>
    </main>
  );
}
