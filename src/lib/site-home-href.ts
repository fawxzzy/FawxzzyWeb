import { classifyRuntimeOrigin } from "@/config/account";
import { productIdentity } from "@/config/product";

/**
 * Where the nav's Home link and wolf mark go for the page's origin.
 *
 * The static HTML always says "/". That is right on the main site, but the account host
 * (account.fawxzzy.com) has no home page of its own: `vercel.json` sends its root to /apps. A
 * relative "/" on that host therefore lands back on Apps, which is where every signed-in person
 * who opened Account or Projects was stuck. Only the real account origin points at the main
 * site; local, preview and every other origin keep "/".
 */
export function siteHomeHref(origin: string): string {
  return classifyRuntimeOrigin(origin) === "account" ? `${productIdentity.canonicalOrigin}/` : "/";
}
