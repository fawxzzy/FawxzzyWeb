import { CopyrightYear } from "@/components/site/copyright-year";
import { StaticLink } from "@/components/site/static-link";
import { accountUrls } from "@/config/account";
import { productIdentity } from "@/config/product";

export function SiteFooter() {
  return (
    <footer className="site-footer">
      <nav aria-label="Footer" className="site-footer__nav">
        <StaticLink href={productIdentity.appsPath}>Apps</StaticLink>
        {/* Accent on every page so the resume stays easy to find (owner pick 2026-12-29). */}
        <StaticLink className="site-footer__accent" href="/about">
          About me
        </StaticLink>
        <StaticLink href={accountUrls.account}>Manage account</StaticLink>
      </nav>

      <div className="site-footer__closing">
        <p>&copy; <CopyrightYear /> {productIdentity.publicName}</p>
        <StaticLink href="#main-content">Back to top</StaticLink>
      </div>
    </footer>
  );
}
