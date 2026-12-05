import type { Metadata, Viewport } from "next";
import { Caveat, Fraunces, Geist, Geist_Mono } from "next/font/google";
import "./globals.css";
import { Providers } from "./providers";

const fraunces = Fraunces({
  subsets: ["latin"],
  variable: "--font-fraunces",
  axes: ["SOFT", "WONK", "opsz"],
  style: ["normal", "italic"],
  display: "swap",
});
// Écriture à la main du collage à imprimer.
const caveat = Caveat({ subsets: ["latin"], variable: "--font-hand", weight: ["500", "700"], display: "swap" });
const geist = Geist({ subsets: ["latin"], variable: "--font-geist", display: "swap" });
const geistMono = Geist_Mono({ subsets: ["latin"], variable: "--font-geist-mono", display: "swap" });

export const metadata: Metadata = {
  title: { default: "Sous le sapin — listes de Noël en famille", template: "%s · Sous le sapin" },
  description:
    "Chacun écrit ses envies, les autres s'organisent en secret pour les offrir. Seul ou à plusieurs, sans doublons et sans tableur.",
  applicationName: "Sous le sapin",
  openGraph: {
    title: "Sous le sapin",
    description: "Les listes de Noël de la famille, sans doublons ni surprises gâchées.",
    locale: "fr_FR",
    type: "website",
  },
};

export const viewport: Viewport = {
  themeColor: "#0f2a20",
  width: "device-width",
  initialScale: 1,
  viewportFit: "cover",
};

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="fr" className={`${fraunces.variable} ${caveat.variable} ${geist.variable} ${geistMono.variable}`}>
      <body>
        <a
          href="#contenu"
          className="sr-only focus:not-sr-only focus:fixed focus:left-4 focus:top-4 focus:z-50 btn btn-ink"
        >
          Aller au contenu
        </a>
        <Providers>{children}</Providers>
      </body>
    </html>
  );
}
