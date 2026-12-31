import type { Viewport } from "next";

// Browser chrome colour for the carbon pages (Home, Apps, About). Each of those pages re-exports it as
// its `viewport`; every other route keeps the layout default. Matches --cb-k1 in carbon.css.
export const carbonViewport: Viewport = {
  themeColor: "#0B0C0D",
  colorScheme: "dark",
};
