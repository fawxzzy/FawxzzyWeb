import Image from "next/image";
import { OwnerProjectsLink } from "@/components/site/owner-projects-link";
import { PresenceCounter } from "@/components/site/presence-counter";
import { SiteHomeLink } from "@/components/site/site-home-link";
import { StaticLink } from "@/components/site/static-link";
import { accountUrls } from "@/config/account";
import { productIdentity } from "@/config/product";

type SiteNavProps = {
  // "about" marks no item: the About page is reached from the footer, not the primary nav.
  current: "about" | "account" | "apps" | "home" | "projects";
};

export function SiteNav({ current }: SiteNavProps) {
  return (
    <nav aria-label="Primary" className="site-nav surface-panel">
      <div className="site-nav__lead">
        <SiteHomeLink
          aria-label={`${productIdentity.publicName} home`}
          className="site-nav__brand"
        >
          <Image
            alt=""
            aria-hidden="true"
            className="site-nav__mark"
            height={800}
            src="/brand/fawxzzy-wolf.png"
            unoptimized
            width={800}
          />
          <span className="sr-only">{productIdentity.publicName}</span>
        </SiteHomeLink>
        <PresenceCounter />
      </div>
      <div className="site-nav__links">
        <SiteHomeLink aria-current={current === "home" ? "page" : undefined}>Home</SiteHomeLink>
        <StaticLink
          aria-current={current === "apps" ? "page" : undefined}
          href={productIdentity.appsPath}
        >
          Apps
        </StaticLink>
        <OwnerProjectsLink current={current === "projects"} />
        <StaticLink href={accountUrls.account}>Account</StaticLink>
      </div>
    </nav>
  );
}
