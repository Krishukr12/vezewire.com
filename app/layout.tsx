import type { Metadata } from "next";
import { Barlow_Condensed } from "next/font/google";
import { IBM_Plex_Mono } from "next/font/google";
import { Source_Sans_3 } from "next/font/google";
import { Analytics } from "@/components/Analytics";
import { ChatWidget } from "@/components/ChatWidget";
import { CookieBanner } from "@/components/CookieBanner";
import { Footer } from "@/components/Footer";
import { JsonLd } from "@/components/JsonLd";
import { Navbar } from "@/components/Navbar";
import { site } from "@/lib/site";
import "./globals.css";

const display = Barlow_Condensed({
  subsets: ["latin"],
  weight: ["500", "600", "700"],
  variable: "--font-display",
});

const sans = Source_Sans_3({
  subsets: ["latin"],
  weight: ["400", "500", "600", "700"],
  variable: "--font-sans",
});

const mono = IBM_Plex_Mono({
  subsets: ["latin"],
  weight: ["400", "500"],
  variable: "--font-mono",
});

export const metadata: Metadata = {
  metadataBase: new URL(site.url),
  title: "Custom Wire & Cable Harness Manufacturer in India | VezeWire",
  description: site.description,
  authors: [{ name: "VezeWire - Wire Harness Manufacturer | Custom Cable Assembly Solutions In Bengaluru" }],
  openGraph: {
    type: "website",
    siteName: site.name,
    url: site.url,
    title: "Custom Wire & Cable Harness Manufacturer in India | VezeWire",
    description: site.description,
    images: [{ url: "/images/hero-poster.jpg" }],
  },
  icons: {
    icon: "/favicon.png",
    apple: "/favicon.png",
  },
};

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en-IN" className={`${display.variable} ${sans.variable} ${mono.variable}`}>
      <body>
        <JsonLd />
        <Navbar />
        <main>{children}</main>
        <Footer />
        <CookieBanner />
        <ChatWidget />
        <Analytics />
      </body>
    </html>
  );
}
