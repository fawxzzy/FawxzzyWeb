"use client";

import { useEffect, useMemo, useSyncExternalStore } from "react";
import { accountHostRedirectUrl } from "@/config/account";

const emptySubscribe = () => () => undefined;

/**
 * On the public hub an account-only page leaves for the same address on the account origin
 * (see `accountHostRedirectUrl`) instead of rendering a sign-in that cannot work there. Returns
 * the destination while leaving (callers render nothing and start no Auth work, so a link token
 * in the address is carried over untouched), or null on every other origin. Decided after
 * hydration, like every other origin check in the portal: the static HTML is the same everywhere.
 */
export function useAccountHostRedirect(): string | null {
  const hydrated = useSyncExternalStore(emptySubscribe, () => true, () => false);
  const target = useMemo(
    () => (hydrated ? accountHostRedirectUrl(window.location.href) : null),
    [hydrated],
  );
  useEffect(() => {
    if (target) window.location.replace(target);
  }, [target]);
  return target;
}
