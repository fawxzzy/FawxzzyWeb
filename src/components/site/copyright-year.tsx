"use client";

import { useSyncExternalStore } from "react";

// Build-time year for the prerendered HTML (no-JS fallback); the browser replaces it with the
// visitor's current year right after hydration, so a build made in an old year cannot go stale.
const BUILD_YEAR = String(new Date().getFullYear());
const subscribe = () => () => {};
const clientYear = () => String(new Date().getFullYear());
const serverYear = () => BUILD_YEAR;

export function CopyrightYear() {
  return <>{useSyncExternalStore(subscribe, clientYear, serverYear)}</>;
}
