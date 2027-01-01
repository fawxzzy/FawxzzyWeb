import { CopyrightYear } from "@/components/site/copyright-year";
import "./carbon.css";
import type { CSSProperties, ReactNode } from "react";
import Image from "next/image";
import { OwnerProjectsLink } from "@/components/site/owner-projects-link";
import { PresenceCounter } from "@/components/site/presence-counter";
import { SiteHomeLink } from "@/components/site/site-home-link";
import { StaticLink } from "@/components/site/static-link";
import { accountUrls } from "@/config/account";
import { productIdentity } from "@/config/product";

// Shared "carbon" chrome: a thin etched top rail (primary nav), the machined footer slab, the
// lozenge LED (the fox's forehead diamond reused as the one indicator shape) and the rim-lit fox
// emblem. Same links, labels and order as today's SiteNav / SiteFooter; new markup and classes.
// Weave, crop marks, rules and reticles are CSS backgrounds, never extra text.

export { fontClassName as cbFontClass } from "./fonts";

type Current = "about" | "apps" | "home";

// One lozenge indicator. `lit` false draws an unlit, etched outline.
export function CbLed({ lit = true, step = 0 }: { lit?: boolean; step?: number }) {
  const style = { "--cb-step": step } as CSSProperties;
  return <span aria-hidden="true" className="cb-led" data-lit={lit ? "on" : "off"} style={style} />;
}

// The fox as a big matte badge sitting in a laser-etched reticle, rim-lit lime from behind. On
// Home the face is the real brand <Image> (passed as children); elsewhere it is a CSS background,
// so /about stays free of extra nodes with text. Purely decorative.
export function CbFox({ children, className = "" }: { children?: ReactNode; className?: string }) {
  return (
    <div aria-hidden="true" className={`cb-fox ${className}`.trim()}>
      <span className="cb-fox__reticle" />
      <span className="cb-fox__rim" />
      {children ?? <span className="cb-fox__face" />}
      <span className="cb-fox__scan" />
    </div>
  );
}

export function CbNav({ current }: { current: Current }) {
  return (
    <div className="cb-top">
      <nav aria-label="Primary" className="cb-nav">
        <div className="cb-nav__lead">
          <SiteHomeLink
            aria-label={`${productIdentity.publicName} home`}
            className="cb-nav__brand"
          >
            <span className="cb-nav__pocket">
              <Image
                alt=""
                aria-hidden="true"
                className="cb-nav__mark"
                height={800}
                src="/brand/fawxzzy-fox.png"
                unoptimized
                width={800}
              />
            </span>
            <span className="cb-nav__name">{productIdentity.publicName}</span>
          </SiteHomeLink>
          <span className="cb-nav__presence">
            <PresenceCounter />
          </span>
        </div>
        <div className="cb-nav__links">
          <SiteHomeLink aria-current={current === "home" ? "page" : undefined}>Home</SiteHomeLink>
          <StaticLink
            aria-current={current === "apps" ? "page" : undefined}
            href={productIdentity.appsPath}
          >
            Apps
          </StaticLink>
          <OwnerProjectsLink current={false} />
        </div>
      </nav>
    </div>
  );
}

export function CbFooter() {
  return (
    <footer className="cb-foot">
      <div className="cb-wrap">
        <div className="cb-slab cb-foot__slab">
          <div className="cb-slab__body cb-foot__body">
            <span aria-hidden="true" className="cb-foot__mark" />
            <nav aria-label="Footer" className="cb-foot__nav">
              <StaticLink className="cb-key" href={productIdentity.appsPath}>
                <span>Apps</span>
                <span aria-hidden="true" className="cb-arrow">
                  →
                </span>
              </StaticLink>
              <StaticLink className="cb-key" href="/about">
                <span>About me</span>
                <span aria-hidden="true" className="cb-arrow">
                  →
                </span>
              </StaticLink>
              <StaticLink className="cb-key cb-key--quiet" href={accountUrls.account}>
                <span>Manage account</span>
                <span aria-hidden="true" className="cb-arrow">
                  →
                </span>
              </StaticLink>
            </nav>
            <div className="cb-foot__base">
              <p className="cb-foot__copy">&copy; <CopyrightYear /> {productIdentity.publicName}</p>
              <StaticLink className="cb-key cb-key--quiet" href="#main-content">
                Back to top
                <span aria-hidden="true" className="cb-arrow">
                  ↑
                </span>
              </StaticLink>
            </div>
          </div>
        </div>
      </div>
    </footer>
  );
}
