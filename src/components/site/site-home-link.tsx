"use client";

import { useEffect, useState } from "react";
import type { AnchorHTMLAttributes } from "react";
import { siteHomeHref } from "@/lib/site-home-href";

// The nav's Home link and wolf mark. The static HTML carries "/" (so signed-out visitors, crawlers
// and the main site need no script); on the account host it switches to the main site's home,
// because that host's root only redirects to Apps. See `siteHomeHref`.
export function SiteHomeLink({
  children,
  ...props
}: Omit<AnchorHTMLAttributes<HTMLAnchorElement>, "href">) {
  const [href, setHref] = useState("/");
  useEffect(() => {
    const target = siteHomeHref(window.location.origin);
    if (target !== "/") queueMicrotask(() => setHref(target));
  }, []);
  return (
    <a href={href} {...props}>
      {children}
    </a>
  );
}
