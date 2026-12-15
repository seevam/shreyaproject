import type { Metadata } from "next";
import { Fredoka, Nunito } from "next/font/google";
import { site } from "@content/site";
import { SiteHeader } from "@/components/SiteHeader";
import { SiteFooter } from "@/components/SiteFooter";
import { Providers } from "@/components/Providers";
import { liveNav } from "@/lib/visibility";
import { HideOnEmbed } from "@/components/HideOnEmbed";
import "./globals.css";

/**
 * PRD §7: two typefaces maximum, one for headings and one for body.
 * Fredoka (rounded, friendly) for display; Nunito (rounded, very readable)
 * for body. Both self-hosted at build time via next/font.
 */
const display = Fredoka({
  subsets: ["latin"],
  variable: "--font-display",
  display: "swap",
});

const body = Nunito({
  subsets: ["latin"],
  variable: "--font-body",
  display: "swap",
});

export const metadata: Metadata = {
  metadataBase: new URL(site.url),
  title: {
    default: site.name,
    template: `%s · ${site.name}`,
  },
  description: site.description,
  openGraph: {
    type: "website",
    siteName: site.name,
    title: site.name,
    description: site.description,
    url: site.url,
  },
  twitter: {
    card: "summary_large_image",
    title: site.name,
    description: site.description,
  },
};

export default function RootLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return (
    <html lang="en" className={`${display.variable} ${body.variable}`}>
      <body className="font-sans">
        <a
          href="#main"
          className="sr-only focus:not-sr-only focus:absolute focus:left-4 focus:top-4 focus:z-[100] focus:rounded-full focus:bg-ink focus:px-5 focus:py-3 focus:text-base focus:font-semibold focus:text-paper"
        >
          Skip to content
        </a>
        <Providers>
          <SiteHeader items={[...liveNav()]} />
          <main id="main">{children}</main>
          <HideOnEmbed>
            <SiteFooter />
          </HideOnEmbed>
        </Providers>
      </body>
    </html>
  );
}
