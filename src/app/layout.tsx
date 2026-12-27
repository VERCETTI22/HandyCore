import type { Metadata } from "next";
import { Archivo, Manrope } from "next/font/google";
import { Providers } from "@/components/providers";
import "./globals.css";

const manrope = Manrope({
  variable: "--font-manrope",
  subsets: ["latin"],
  weight: ["400", "500", "600", "700", "800"],
  display: "swap",
});

// variable font: the width axis is what the headings use (font-stretch)
const archivo = Archivo({
  variable: "--font-archivo",
  subsets: ["latin"],
  axes: ["wdth"],
  display: "swap",
});

const siteUrl = "https://www.handycore.co";

export const metadata: Metadata = {
  metadataBase: new URL(siteUrl),
  title: {
    default: "HandyCore — Professional Handyman Services in Ottawa",
    template: "%s · HandyCore",
  },
  description:
    "Reliable handyman services for homeowners in Ottawa. Furniture assembly, painting, door repair, TV mounting and general repairs. Fast response, honest pricing, professional results.",
  keywords: [
    "handyman Ottawa",
    "furniture assembly Ottawa",
    "TV mounting Ottawa",
    "painting Ottawa",
    "door repair",
    "home repairs Ottawa",
  ],
  openGraph: {
    title: "HandyCore — Professional Handyman Services in Ottawa",
    description:
      "Reliable handyman services for homeowners in Ottawa. Fast response, honest pricing, professional results.",
    url: siteUrl,
    siteName: "HandyCore",
    locale: "en_CA",
    type: "website",
  },
  // the apex domain 308s to www, but an explicit canonical leaves Google no
  // room to treat the two hosts as competing duplicates
  alternates: { canonical: "/" },
  robots: { index: true, follow: true },
  verification: {
    google: "nVUFm_IE28iQ0vRHXcex2HU7IAIQ9JeGmoREnpCnmVI",
  },
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html
      lang="en"
      className={`${manrope.variable} ${archivo.variable}`}
    >
      <body className="antialiased">
        <Providers>{children}</Providers>
      </body>
    </html>
  );
}
