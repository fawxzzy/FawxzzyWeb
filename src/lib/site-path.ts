/**
 * Guard for helpers that turn a fixed site path into an absolute URL on a known origin. `new URL`
 * resolves "//host/x" (and, in a browser, "/\host") against the base as ANOTHER host, so anything
 * that is not a single-slash root path throws instead of quietly naming a different origin. The
 * callers pass constants (page metadata, sitemap), so a bad path fails the build.
 */
export function assertSiteRootPath(path: string) {
  if (!path.startsWith("/") || path.startsWith("//") || path.includes("\\")) {
    throw new Error(`Expected a root-relative site path, got ${JSON.stringify(path)}.`);
  }
}
