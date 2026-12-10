'use client';

import { useEffect } from 'react';

// /operations only forwards to /projects. With JavaScript off the effect never runs, so the
// noscript refresh does the same move (a different path, so it cannot reload itself).
export function OperationsRedirect() {
  useEffect(() => { window.location.replace('/projects'); }, []);
  return (
    <main id="main-content">
      <noscript>
        <meta content="0;url=/projects" httpEquiv="refresh" />
      </noscript>
      <p>Opening…</p>
    </main>
  );
}
