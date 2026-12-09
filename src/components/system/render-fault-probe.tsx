"use client";

import { isLocalAuthTestOrigin } from "@/config/account";

/**
 * Test-only render fault for the crash screens (src/app/error.tsx and src/app/global-error.tsx).
 *
 * It renders nothing, except on a local test origin with `?render_fault=<kind>` in the URL, where it
 * throws during render so the matching error boundary shows. The fault stays armed until the test
 * writes "off" to sessionStorage, so a Try again tap can be proven to re-render the page.
 * Production origins never throw: the origin check is the same one that gates the `auth_test` fixtures.
 *
 * kind "root" is mounted in the root layout (caught by global-error); kind "route" is mounted in a page
 * (caught by the root error.tsx).
 */
export const RENDER_FAULT_QUERY = "render_fault";
export const RENDER_FAULT_DISARM_KEY = "fawxzzy.render-fault";

export function RenderFaultProbe({ kind }: { kind: "root" | "route" }) {
  if (typeof window === "undefined") return null;
  if (!isLocalAuthTestOrigin(window.location.origin)) return null;
  if (new URLSearchParams(window.location.search).get(RENDER_FAULT_QUERY) !== kind) return null;

  let disarmed = false;
  try {
    disarmed = window.sessionStorage.getItem(RENDER_FAULT_DISARM_KEY) === "off";
  } catch {
    disarmed = false;
  }
  if (disarmed) return null;

  throw new Error(`Test render fault (${kind}).`);
}
