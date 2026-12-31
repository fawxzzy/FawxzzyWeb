import { Fragment_Mono, Manrope, Syncopate } from "next/font/google";

// "carbon" type: Syncopate (static 400 + 700; a very wide, small-caps-like face, set with open
// letter-spacing like lettering laser-etched into a matte case) for names and headings; Manrope (a
// restrained clean sans that reads well at its default 400 instance) for body copy; Fragment Mono
// (static, single weight) for etched serials, categories and dates. Syncopate and Fragment Mono
// ship as static files, so WebKit on Windows draws the real display weights.
const display = Syncopate({
  subsets: ["latin"],
  variable: "--font-cb-display",
  display: "swap",
  weight: ["400", "700"],
});

const sans = Manrope({
  subsets: ["latin"],
  variable: "--font-cb-sans",
  display: "swap",
  weight: ["400", "500", "600"],
});

const mono = Fragment_Mono({
  subsets: ["latin"],
  variable: "--font-cb-mono",
  display: "swap",
  weight: "400",
});

export const fontClassName = `${display.variable} ${sans.variable} ${mono.variable}`;
