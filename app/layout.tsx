import "./season.css";
import {Tour} from "@/components/Tour";
import type { Metadata, Viewport } from "next";
import localFont from "next/font/local";
import "./globals.css";
import "./garage.css";
import "./pit.css";
import "./atelier.css";
import "./race.css";

// Barlow Condensed — the broadcast grotesque: display, buttons, card names.
const barlowc = localFont({
  src: [
    { path: "./fonts/BarlowCondensed-SemiBold.ttf", weight: "600", style: "normal" },
    { path: "./fonts/BarlowCondensed-SemiBoldItalic.ttf", weight: "600", style: "italic" },
    { path: "./fonts/BarlowCondensed-Bold.ttf", weight: "700", style: "normal" },
    { path: "./fonts/BarlowCondensed-ExtraBold.ttf", weight: "800", style: "normal" },
  ],
  variable: "--font-barlowc",
  display: "swap",
});

// Barlow — the readable body voice from the same superfamily.
const barlow = localFont({
  src: [
    { path: "./fonts/Barlow-Regular.ttf", weight: "400", style: "normal" },
    { path: "./fonts/Barlow-Medium.ttf", weight: "500", style: "normal" },
    { path: "./fonts/Barlow-SemiBold.ttf", weight: "600", style: "normal" },
  ],
  variable: "--font-barlow",
  display: "swap",
});

// JetBrains Mono — timing-screen numerals.
const jbmono = localFont({
  src: [
    { path: "./fonts/JetBrainsMono-Regular.ttf", weight: "400", style: "normal" },
    { path: "./fonts/JetBrainsMono-Medium.ttf", weight: "500", style: "normal" },
    { path: "./fonts/JetBrainsMono-Bold.ttf", weight: "700", style: "normal" },
    { path: "./fonts/JetBrainsMono-ExtraBold.ttf", weight: "800", style: "normal" },
  ],
  variable: "--font-jbmono",
  display: "swap",
});

// DINPro Condensed — the football-card face (the FUT number/name type), ported
// from gitfut: medium for the rating, bold for the name and stat values.
const dinCond = localFont({ src: "./fonts/DINPro-Cond.otf", variable: "--font-din-cond", display: "swap" });
const dinBold = localFont({ src: "./fonts/DINPro-CondBold.otf", variable: "--font-din-bold", display: "swap" });
const dinMedium = localFont({ src: "./fonts/DINPro-CondMedium.otf", variable: "--font-din-medium", display: "swap" });

// Archivo (variable, wdth 62–125) — the F1 broadcast grotesque. Set at the
// Expanded cut (font-stretch:125%) it is the wide, technical headline voice
// formula1.com uses; a refined grotesque, not a squared techno face.
const archivo = localFont({ src: "./fonts/Archivo-var.ttf", variable: "--font-archivo", weight: "100 900", display: "swap" });
const archivoItalic = localFont({ src: "./fonts/Archivo-Italic-var.ttf", variable: "--font-archivo-it", weight: "100 900", style: "italic", display: "swap" });

export const metadata: Metadata = {
  metadataBase: new URL(process.env.NEXT_PUBLIC_SITE_URL ?? "https://gitone.langersword.in"),
  title: {
    default: "GitOne · Race your GitHub",
    template: "%s · gitone",
  },
  description:
    "Turn any GitHub profile into an F1 26 driver card. EXP, RAC, AWA and PAC scored live from real commits, PRs and reviews, then raced head-to-head.",
  openGraph: {
    title: "GitOne · Race your GitHub",
    description:
      "Get your driver card, race a rival across six sectors and enter the weekly GitHub championship.",
    type: "website",
    // A static file, not the dynamic /opengraph-image route. Link previews are
    // fetched by crawlers (X, Slack, Telegram) that retry rarely and cache
    // aggressively, so the image must never depend on a Worker render: that
    // route composites a real card with Satori (~2s of CPU) and on a cold
    // cache the crawler can lose the race and cache a text-only card instead —
    // which X renders as a plain white panel.
    images: [
      {
        url: "/og-root-v6.png",
        width: 1200,
        height: 630,
        alt: "GitOne · Race your GitHub",
      },
    ],
  },
  twitter: {
    card: "summary_large_image",
    title: "GitOne · Race your GitHub",
    description:
      "Get your driver card, race a rival across six sectors and enter the weekly GitHub championship.",
    images: ["/og-root-v6.png"],
  },
  robots: { index: true, follow: true },
};

export const viewport: Viewport = {
  width: "device-width",
  initialScale: 1,
  themeColor: "#15151e",
  colorScheme: "dark",
};

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en" className={`${barlowc.variable} ${barlow.variable} ${jbmono.variable} ${dinCond.variable} ${dinBold.variable} ${dinMedium.variable} ${archivo.variable} ${archivoItalic.variable}`}>
      <head>
        <link rel="preconnect" href="https://avatars.githubusercontent.com" />
        <link rel="preconnect" href="https://flagcdn.com" />
        <link rel="dns-prefetch" href="https://api.github.com" />
        <link rel="preload" as="image" href="/drivers/torvalds.webp" fetchPriority="high" />
      </head>
      <body><Tour />{children}</body>
    </html>
  );
}
