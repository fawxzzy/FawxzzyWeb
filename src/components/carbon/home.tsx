import Image from "next/image";
import { StaticLink } from "@/components/site/static-link";
import { productIdentity } from "@/config/product";
import { portfolioBio, portfolioContact } from "@/data/portfolio";
import { cbFontClass, CbFooter, CbFox, CbLed, CbNav } from "./chrome";

// "carbon" Home: one long machined slab. The fox is a big matte badge in a laser-etched reticle,
// rim-lit lime from behind; the bio is etched into the same slab beside it. The one lime underline
// on the site sits under "apps and games" (matched by word: a copy edit that drops them only drops
// the underline). Copy from portfolioBio.
export function Home() {
  const words = portfolioBio.headline.split(" ");
  const litFrom = words.findIndex((word) => word.replace(/\W/g, "").toLowerCase() === "apps");
  const lead = litFrom > 0 ? words.slice(0, litFrom) : words;
  const lit = litFrom > 0 ? words.slice(litFrom) : [];

  return (
    <main className={`cb-page cb-page--home ${cbFontClass}`} id="main-content">
      <CbNav current="home" />

      <section aria-labelledby="bio-home-title" className="cb-wrap cb-hero">
        <div className="cb-slab cb-slab--hero">
          <div className="cb-slab__body cb-hero__body">
            <div className="cb-hero__stage">
              <CbFox className="cb-hero__fox">
                <Image
                  alt=""
                  aria-hidden="true"
                  className="cb-fox__img"
                  fetchPriority="high"
                  height={1000}
                  loading="eager"
                  src="/brand/fawxzzy-fox.png"
                  unoptimized
                  width={1000}
                />
              </CbFox>
              <p aria-hidden="true" className="cb-serial cb-hero__serial">
                <span>FX-CB / 01</span>
                <span>SN 0421-F</span>
              </p>
            </div>

            <div className="cb-hero__face">
              <p className="cb-hero__byline">
                <CbLed />
                <span>{portfolioBio.byline}</span>
              </p>

              <h1 className="cb-hero__title" id="bio-home-title">
                {lead.join(" ")}{" "}
                {lit.length ? <span className="cb-hero__lit">{lit.join(" ")}</span> : null}
              </h1>

              <div className="cb-hero__copy">
                {portfolioBio.lines.map((line) => (
                  <p key={line}>{line}</p>
                ))}
              </div>

              <div className="cb-hero__actions">
                <StaticLink className="cb-bar cb-bar--hero" href={productIdentity.appsPath}>
                  <span className="cb-bar__label">See my apps</span>
                  <span aria-hidden="true" className="cb-arrow">
                    →
                  </span>
                </StaticLink>
                <ul aria-label="Profiles" className="cb-hero__profiles">
                  <li>
                    <StaticLink className="cb-key" href={portfolioContact.linkedin.href}>
                      {portfolioContact.linkedin.label}
                      <span aria-hidden="true" className="cb-arrow">
                        {" "}↗
                      </span>
                    </StaticLink>
                  </li>
                  <li>
                    <StaticLink className="cb-key" href={portfolioContact.github.href}>
                      {portfolioContact.github.label}
                      <span aria-hidden="true" className="cb-arrow">
                        {" "}↗
                      </span>
                    </StaticLink>
                  </li>
                </ul>
              </div>
            </div>
          </div>
        </div>
      </section>

      <CbFooter />
    </main>
  );
}
