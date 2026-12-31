import type { CSSProperties } from "react";
import Image from "next/image";
import { StaticLink } from "@/components/site/static-link";
import { productIdentity } from "@/config/product";
import { apps, type CatalogApp } from "@/data/apps";
import { cbFontClass, CbFooter, CbFox, CbLed, CbNav } from "./chrome";

// "carbon" Apps: each app is a flat, thick machined slab with chamfered corners (same data, facts
// and Open contract as AppCatalogEntry). Slab anatomy: an etched serial and the category on a
// hairline, the icon in a milled square pocket, the name etched wide, the copy, the real facts as
// one etched line (a lozenge LED for live), and "Open" as a flat etched bar whose edge lights lime.
function CbAppSlab({ app, index }: { app: CatalogApp; index: number }) {
  const live = app.availability === "live";
  const style = { "--cb-i": index } as CSSProperties;
  const serial = `CB-${String(index + 1).padStart(2, "0")}`;

  return (
    <article className="cb-app" data-app-launcher={app.slug} id={app.slug} style={style}>
      <div className="cb-slab cb-app__slab">
        <div className="cb-slab__body cb-app__body">
          <div className="cb-app__rail">
            <span aria-hidden="true" className="cb-serial">
              {serial} / {app.slug.slice(0, 3).toUpperCase()}-{String(421 + index * 37)}
            </span>
            <p className="cb-app__category">{app.category}</p>
          </div>

          <div className="cb-app__head">
            <span className="cb-pocket">
              <Image
                alt=""
                aria-hidden="true"
                height={160}
                src={app.display.icon.src}
                unoptimized
                width={160}
              />
            </span>
            <h2 className="cb-app__name">{app.name}</h2>
          </div>

          <div className="cb-app__copy">
            <p className="cb-app__tagline">{app.tagline}</p>
            <p className="cb-app__description">{app.description}</p>
          </div>

          <ul aria-label={`${app.name} details`} className="cb-facts">
            <li className="cb-facts__status" data-live={live ? "on" : undefined}>
              <CbLed lit={live} step={index} />
              <span>{app.status}</span>
            </li>
            <li>Web app</li>
            {live ? <li>Add to home screen</li> : null}
          </ul>

          {live ? (
            <StaticLink
              aria-label={`Open ${app.name} app`}
              className="cb-bar cb-app__open"
              data-analytics-app={app.slug}
              data-analytics-event="app_launch"
              href={app.origin.current}
              rel="noreferrer"
              target="_blank"
            >
              <span className="cb-bar__label">Open</span>
              <span aria-hidden="true" className="cb-arrow">
                ↗
              </span>
            </StaticLink>
          ) : (
            <StaticLink
              aria-label={`${app.name} site, coming soon`}
              className="cb-bar cb-app__open"
              data-lit="off"
              href={app.origin.current}
              rel="noreferrer"
              target="_blank"
            >
              <span className="cb-bar__label">{new URL(app.origin.current).host}</span>
              <span aria-hidden="true" className="cb-arrow">
                ↗
              </span>
            </StaticLink>
          )}
        </div>
      </div>
    </article>
  );
}

export function Apps() {
  return (
    <main className={`cb-page cb-page--apps ${cbFontClass}`} id="main-content">
      <CbNav current="apps" />

      <header className="cb-wrap cb-head">
        <div className="cb-slab cb-slab--head">
          <div className="cb-slab__body cb-head__body">
            <CbFox className="cb-head__fox" />
            <div className="cb-head__text">
              <p className="cb-head__eyebrow">{productIdentity.publicName}</p>
              <h1 className="cb-head__title" id="apps-title">
                Apps
              </h1>
              <p className="cb-head__lede">
                Focused software for training, play, and everyday money. Open an app in your
                browser, then add it to your home screen.
              </p>
            </div>
            <p aria-hidden="true" className="cb-serial cb-head__serial">
              <span>{String(apps.length).padStart(2, "0")} UNITS</span>
              <span>LOT 2026</span>
            </p>
          </div>
        </div>
      </header>

      <section aria-labelledby="apps-title" className="cb-wrap cb-grid" id="catalog">
        {apps.map((app, index) => (
          <CbAppSlab app={app} index={index} key={app.slug} />
        ))}
      </section>

      <CbFooter />
    </main>
  );
}
